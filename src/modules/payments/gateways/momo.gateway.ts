import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaymentFailReason } from 'src/generated/prisma/client';
import { GatewaySignatureError } from './gateway.errors';
import {
  buildMomoRawSignature,
  signMomo,
  verifyMomoSignature,
} from './momo.signature';
import type {
  CreateGatewayPaymentInput,
  GatewayIpn,
  GatewayIpnOutcome,
  GatewayPayment,
  GatewayRefund,
  GatewayRefundRequest,
  GatewayStatus,
  PaymentGateway,
} from './payment-gateway.port';

/** AIOv2 surface we use. `confirm`/two-step capture is deliberately not wired. */
const ENDPOINTS = {
  create: '/v2/gateway/api/create',
  query: '/v2/gateway/api/query',
  refund: '/v2/gateway/api/refund',
} as const;

/** MoMo's accepted range for one payment, in VND. */
const MIN_AMOUNT = 1_000;
const MAX_AMOUNT = 20_000_000;

/**
 * Codes that mean "not decided yet": waiting for the user (`1000`), waiting to
 * be captured (`8000`) or authorised for a two-step capture (`9000`).
 */
const INTERMEDIATE_CODES = new Set([1000, 8000, 9000]);

/** Terminal refusals MoMo documents. Anything else is not a decline. */
const FAILURE_REASONS: Record<number, PaymentFailReason> = {
  1001: 'insufficient_funds',
  1002: 'payment_declined',
  1003: 'user_cancelled',
  1004: 'expired_card',
  1005: 'payment_declined',
  1006: 'payment_declined',
  1007: 'network_error',
  1017: 'user_cancelled',
};

export function resolveMomoFailReason(resultCode: number): PaymentFailReason {
  return FAILURE_REASONS[resultCode] ?? 'gateway_error';
}

export function isKnownMomoFailure(resultCode: number): boolean {
  return resultCode in FAILURE_REASONS;
}

/**
 * A webhook says "success", "refused", or nothing we can act on yet. Unknown
 * codes are treated as undecided on purpose: recording a decline for a charge
 * the provider may have captured would lose money silently.
 */
export function resolveMomoIpnOutcome(resultCode: number): GatewayIpnOutcome {
  if (resultCode === 0) return 'success';
  if (INTERMEDIATE_CODES.has(resultCode)) return 'pending';
  return isKnownMomoFailure(resultCode) ? 'failure' : 'pending';
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A string field, empty allowed (`extraData` is legitimately empty). */
function readText(source: JsonRecord, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' ? value : null;
}

/** Never-empty string field. */
function readNonEmptyText(source: JsonRecord, key: string): string | null {
  const value = readText(source, key);
  return value !== null && value.length > 0 ? value : null;
}

/** Numeric field in the exact textual form the signature was computed over. */
function readNumberText(source: JsonRecord, key: string): string | null {
  const value = source[key];
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  return null;
}

function readInteger(source: JsonRecord, key: string): number | null {
  const text = readNumberText(source, key);
  if (text === null) return null;
  const value = Number(text);
  return Number.isInteger(value) ? value : null;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

interface MomoIpnPayload {
  partnerCode: string;
  orderId: string;
  requestId: string;
  amountText: string;
  amount: number;
  transId: string;
  resultCode: number;
  responseTimeText: string;
  message: string;
  orderInfo: string;
  orderType: string;
  payType: string;
  extraData: string;
  signature: string;
}

/**
 * MoMo AIOv2 adapter.
 *
 * The app is the checkout: `createPayment` asks MoMo for a wallet charge and
 * returns the string the client renders as a QR — no redirect. Money is only
 * recognised through the signed webhook, and every call is signed with the
 * per-endpoint field order from `momo.signature.ts`.
 *
 * The adapter is available whenever credentials exist; whether the method may
 * be *sold* is a separate switch (`MOMO_ENABLED`) owned by the registry, so a
 * switched-off method still settles and reconciles charges opened earlier.
 */
@Injectable()
export class MoMoGateway implements PaymentGateway {
  readonly provider = 'momo' as const;

  private readonly logger = new Logger(MoMoGateway.name);
  private readonly apiBaseUrl: string;
  private readonly partnerCode: string;
  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly partnerName: string;
  private readonly storeId: string;
  private readonly requestType: string;
  private readonly timeoutMs: number;

  constructor(configService: ConfigService) {
    this.apiBaseUrl = (
      configService.get<string>('MOMO_API_BASE_URL') ??
      'https://test-payment.momo.vn'
    ).replace(/\/+$/, '');
    this.partnerCode = configService.get<string>('MOMO_PARTNER_CODE') ?? '';
    this.accessKey = configService.get<string>('MOMO_ACCESS_KEY') ?? '';
    this.secretKey = configService.get<string>('MOMO_SECRET_KEY') ?? '';
    this.partnerName =
      configService.get<string>('MOMO_PARTNER_NAME') ?? 'PrimeSeat';
    this.storeId =
      configService.get<string>('MOMO_STORE_ID') ?? 'PrimeSeatStore';
    this.requestType =
      configService.get<string>('MOMO_REQUEST_TYPE') ?? 'captureWallet';
    this.timeoutMs =
      Number(configService.get<string>('MOMO_HTTP_TIMEOUT_MS')) || 10_000;
  }

  /** Credentials present. Says nothing about whether the method may be sold. */
  get isConfigured(): boolean {
    return Boolean(this.partnerCode && this.accessKey && this.secretKey);
  }

  async createPayment(
    input: CreateGatewayPaymentInput,
  ): Promise<GatewayPayment> {
    const amount = Math.round(input.amount);
    if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
      throw new Error(
        `MoMo accepts ${MIN_AMOUNT}-${MAX_AMOUNT} VND per payment (got ${amount})`,
      );
    }

    const orderInfo = input.description;
    const requestType = this.requestType;
    // MoMo signs `extraData` even when empty, so the segment must always exist.
    const extraData = '';

    const signature = signMomo(
      buildMomoRawSignature('create', {
        accessKey: this.accessKey,
        amount,
        extraData,
        ipnUrl: input.ipnUrl,
        orderId: input.orderId,
        orderInfo,
        partnerCode: this.partnerCode,
        redirectUrl: input.redirectUrl,
        requestId: input.requestId,
        requestType,
      }),
      this.secretKey,
    );

    const response = await this.postJson(ENDPOINTS.create, {
      partnerCode: this.partnerCode,
      partnerName: this.partnerName,
      storeId: this.storeId,
      requestId: input.requestId,
      amount,
      orderId: input.orderId,
      orderInfo,
      redirectUrl: input.redirectUrl,
      ipnUrl: input.ipnUrl,
      lang: 'en',
      requestType,
      // One-step: the QR the user scans is captured immediately, so there is no
      // authorised-but-unsettled state to confirm later.
      autoCapture: true,
      extraData,
      signature,
    });

    const resultCode = readInteger(response, 'resultCode');
    if (resultCode !== 0) {
      throw new Error(
        `MoMo create refused: code=${String(resultCode ?? 'missing')} message=${
          readText(response, 'message') ?? 'unknown error'
        }`,
      );
    }

    const payUrl = readNonEmptyText(response, 'payUrl');
    this.assertCreateResponseSignature(response, payUrl);

    const qrCodeUrl = readNonEmptyText(response, 'qrCodeUrl');
    // `qrCodeUrl` is the documented "data to build a QR"; `payUrl` is the
    // fallback that still encodes into one (a scanned link opens MoMo).
    const handle = qrCodeUrl ?? payUrl;
    if (!handle || !payUrl) {
      throw new Error('MoMo create returned no payment handle');
    }

    this.logger.log(
      `momo charge opened: order=${input.orderId} amount=${amount} requestType=${requestType}`,
    );

    return {
      kind: 'qr',
      qrPayload: handle,
      deeplink: readNonEmptyText(response, 'deeplink'),
      payUrl,
      expiresAt: input.expiresAt,
    };
  }

  verifyIpn(payload: unknown): GatewayIpn {
    if (!isRecord(payload)) {
      throw new GatewaySignatureError('Payment webhook payload is malformed');
    }
    const parsed = this.parseIpn(payload);

    // A payload for another partner is not ours, however well it is signed.
    if (parsed.partnerCode !== this.partnerCode) {
      throw new GatewaySignatureError(
        'Payment webhook belongs to another partner',
      );
    }

    const raw = buildMomoRawSignature('ipn', {
      accessKey: this.accessKey,
      // Numeric fields keep the textual form MoMo hashed, not a re-formatted one.
      amount: parsed.amountText,
      extraData: parsed.extraData,
      message: parsed.message,
      orderId: parsed.orderId,
      orderInfo: parsed.orderInfo,
      orderType: parsed.orderType,
      partnerCode: parsed.partnerCode,
      payType: parsed.payType,
      requestId: parsed.requestId,
      responseTime: parsed.responseTimeText,
      resultCode: parsed.resultCode,
      transId: parsed.transId,
    });

    if (!verifyMomoSignature(raw, parsed.signature, this.secretKey)) {
      throw new GatewaySignatureError(
        'Payment webhook signature does not verify',
      );
    }

    const outcome = resolveMomoIpnOutcome(parsed.resultCode);
    if (outcome === 'pending' && !INTERMEDIATE_CODES.has(parsed.resultCode)) {
      this.logger.error(
        `momo webhook with an unclassified code: code=${parsed.resultCode} order=${parsed.orderId}`,
      );
    }

    return {
      orderId: parsed.orderId,
      providerTransactionId: parsed.transId,
      amount: parsed.amount,
      outcome,
      failReason:
        outcome === 'failure'
          ? resolveMomoFailReason(parsed.resultCode)
          : null,
      occurredAt: new Date(Number(parsed.responseTimeText)),
      raw: { ...payload },
    };
  }

  /**
   * Reconciliation only. `null` means "the provider has no conclusive answer"
   * (still processing, unknown code, or the API is down) — the caller keeps the
   * attempt as it is instead of recording a decline it cannot justify.
   */
  async queryStatus(orderId: string): Promise<GatewayStatus | null> {
    const requestId = orderId;
    const signature = signMomo(
      buildMomoRawSignature('query', {
        accessKey: this.accessKey,
        orderId,
        partnerCode: this.partnerCode,
        requestId,
      }),
      this.secretKey,
    );

    let response: JsonRecord;
    try {
      response = await this.postJson(ENDPOINTS.query, {
        partnerCode: this.partnerCode,
        requestId,
        orderId,
        lang: 'en',
        signature,
      });
    } catch (error) {
      this.logger.warn(
        `momo query failed: order=${orderId} error=${describeError(error)}`,
      );
      return null;
    }

    const resultCode = readInteger(response, 'resultCode');
    const amount = readInteger(response, 'amount');
    const providerTransactionId = readNumberText(response, 'transId');

    if (resultCode === 0) {
      return {
        orderId,
        providerTransactionId,
        amount,
        succeeded: true,
        failReason: null,
      };
    }

    if (resultCode === null || !isKnownMomoFailure(resultCode)) return null;

    return {
      orderId,
      providerTransactionId,
      amount,
      succeeded: false,
      failReason: resolveMomoFailReason(resultCode),
    };
  }

  /**
   * Refund carried out by the provider (P6 drains the refund outbox with this).
   * Transport failures throw so the worker can retry; a business refusal is a
   * value, because retrying it would never succeed.
   */
  async refund(input: GatewayRefundRequest): Promise<GatewayRefund> {
    const amount = Math.round(input.amount);
    const signature = signMomo(
      buildMomoRawSignature('refund', {
        accessKey: this.accessKey,
        amount,
        description: input.description,
        orderId: input.orderId,
        partnerCode: this.partnerCode,
        requestId: input.requestId,
        transId: input.providerTransactionId,
      }),
      this.secretKey,
    );

    const response = await this.postJson(ENDPOINTS.refund, {
      partnerCode: this.partnerCode,
      orderId: input.orderId,
      requestId: input.requestId,
      amount,
      transId: input.providerTransactionId,
      lang: 'en',
      description: input.description,
      signature,
    });

    const resultCode = readInteger(response, 'resultCode');
    if (resultCode === 0) {
      return {
        succeeded: true,
        providerRefundId:
          readNumberText(response, 'transId') ?? input.requestId,
        failureReason: null,
      };
    }

    return {
      succeeded: false,
      providerRefundId: null,
      failureReason:
        readText(response, 'message') ??
        `MoMo refund refused (code=${String(resultCode ?? 'missing')})`,
    };
  }

  private assertCreateResponseSignature(
    response: JsonRecord,
    payUrl: string | null,
  ): void {
    const signature = readNonEmptyText(response, 'signature');
    const amountText = readNumberText(response, 'amount');
    const responseTimeText = readNumberText(response, 'responseTime');
    const resultCodeText = readNumberText(response, 'resultCode');
    const message = readText(response, 'message');
    const orderId = readNonEmptyText(response, 'orderId');
    const partnerCode = readNonEmptyText(response, 'partnerCode');
    const requestId = readNonEmptyText(response, 'requestId');

    if (
      !signature ||
      !amountText ||
      !responseTimeText ||
      !resultCodeText ||
      message === null ||
      !orderId ||
      !partnerCode ||
      !requestId ||
      !payUrl
    ) {
      throw new GatewaySignatureError('MoMo create response is incomplete');
    }

    if (partnerCode !== this.partnerCode) {
      throw new GatewaySignatureError(
        'MoMo create response belongs to another partner',
      );
    }

    const raw = buildMomoRawSignature('createResponse', {
      accessKey: this.accessKey,
      amount: amountText,
      message,
      orderId,
      partnerCode,
      payUrl,
      requestId,
      responseTime: responseTimeText,
      resultCode: resultCodeText,
    });

    if (!verifyMomoSignature(raw, signature, this.secretKey)) {
      throw new GatewaySignatureError(
        'MoMo create response signature does not verify',
      );
    }
  }

  private parseIpn(payload: JsonRecord): MomoIpnPayload {
    const malformed = () =>
      new GatewaySignatureError('Payment webhook payload is malformed');

    const signature = readNonEmptyText(payload, 'signature');
    const partnerCode = readNonEmptyText(payload, 'partnerCode');
    const orderId = readNonEmptyText(payload, 'orderId');
    const requestId = readNonEmptyText(payload, 'requestId');
    const transId = readNumberText(payload, 'transId');
    const amountText = readNumberText(payload, 'amount');
    const resultCode = readInteger(payload, 'resultCode');
    const responseTimeText = readNumberText(payload, 'responseTime');
    const message = readText(payload, 'message');
    const orderInfo = readText(payload, 'orderInfo');
    const orderType = readText(payload, 'orderType');
    const payType = readText(payload, 'payType');
    const extraData = readText(payload, 'extraData');

    if (
      !signature ||
      !partnerCode ||
      !orderId ||
      !requestId ||
      !transId ||
      !amountText ||
      resultCode === null ||
      !responseTimeText ||
      message === null ||
      orderInfo === null ||
      orderType === null ||
      payType === null ||
      extraData === null
    ) {
      throw malformed();
    }

    const amount = Number(amountText);
    if (!Number.isInteger(amount) || amount <= 0) throw malformed();
    if (!Number.isFinite(Number(responseTimeText))) throw malformed();

    return {
      partnerCode,
      orderId,
      requestId,
      amountText,
      amount,
      transId,
      resultCode,
      responseTimeText,
      message,
      orderInfo,
      orderType,
      payType,
      extraData,
      signature,
    };
  }

  private async postJson(
    path: string,
    body: Record<string, unknown>,
  ): Promise<JsonRecord> {
    let response: Response;
    try {
      response = await fetch(`${this.apiBaseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`MoMo ${path} is unreachable: ${describeError(error)}`);
    }

    if (!response.ok) {
      throw new Error(`MoMo ${path} answered HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    if (!isRecord(payload)) {
      throw new Error(`MoMo ${path} returned an unexpected body`);
    }
    return payload;
  }
}
