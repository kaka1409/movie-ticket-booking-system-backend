import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JsonRecord } from 'src/common/types/json-record.type';
import { GatewaySignatureError } from '../errors/gateway-signature.error';
import type { CreateGatewayPaymentInput } from '../interfaces/create-gateway-payment-input.interface';
import type { GatewayIpn } from '../interfaces/gateway-ipn.interface';
import type { GatewayRefund } from '../interfaces/gateway-refund.interface';
import type { GatewayRefundRequest } from '../interfaces/gateway-refund-request.interface';
import type { GatewayStatus } from '../interfaces/gateway-status.interface';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { GatewayPayment } from '../types/gateway-payment.type';
import {
  buildVnpaySignData,
  signVnpay,
  verifyVnpaySignature,
} from '../utils/vnpay-signature.util';
import {
  isVnpayReviewCode,
  resolveVnpayFailReason,
  resolveVnpayIpnOutcome,
} from '../utils/vnpay-result-code.util';
import {
  formatVnpayDateTime,
  parseVnpayDateTime,
} from '../utils/vnpay-time.util';
import {
  buildVnpayRefundRequestSignData,
  buildVnpayWebapiResponseSignData,
} from '../utils/vnpay-webapi.util';

const PAY_VERSION = '2.1.0';
const HASH_TYPE = 'HMACSHA512';
/** Fallback when the caller's IP is unknown — VNPay only needs *an* address. */
const FALLBACK_IP = '127.0.0.1';
/** `vnp_CreateBy` on a refund request: which merchant system initiated it. */
const REFUND_CREATE_BY = 'PrimeSeat';

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Never-empty string field. */
function readNonEmptyText(source: JsonRecord, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * `vnp_TxnRef` is documented alphanumeric-only (`[1,100]`), but our
 * transaction refs are `PS-XXXXXXXX` where the suffix is base64url — dashes
 * and underscores included. Hex encoding is pure `[0-9A-F]`, reversible, and
 * 22 chars for our 11-char refs, so the IPN echo maps back to the same
 * payment row without ambiguity.
 */
function encodeVnpayTxnRef(orderId: string): string {
  return Buffer.from(orderId, 'utf8').toString('hex').toUpperCase();
}

function decodeVnpayTxnRef(txnRef: string): string {
  if (!/^[0-9A-Fa-f]+$/.test(txnRef) || txnRef.length % 2 !== 0) {
    return txnRef;
  }
  const decoded = Buffer.from(txnRef, 'hex').toString('utf8');
  return decoded.startsWith('PS-') ? decoded : txnRef;
}

/**
 * `vnp_OrderInfo` must be short, unaccented text (max 255). Diacritics are
 * stripped, disallowed characters removed, whitespace collapsed.
 */
function sanitizeVnpayOrderInfo(description: string): string {
  const cleaned = description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ,.()_\-/:;]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 255);
  return cleaned.length > 0 ? cleaned : 'Payment';
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

/**
 * `vnp_RequestId` is Alphanumeric[1,32] and must not repeat within a day.
 * Our refund id is a UUID — stripping the dashes leaves 32 hex chars, stable
 * across retries (the provider collapses a repeated request into the same
 * refund) and unique per refund row.
 */
function toVnpayRequestId(requestId: string): string {
  const cleaned = requestId.replace(/[^A-Za-z0-9]/g, '');
  if (cleaned.length === 0) {
    throw new Error(
      `VNPay requestId has no alphanumeric characters: ${requestId}`,
    );
  }
  return cleaned.slice(0, 32);
}

/**
 * VNPay adapter — redirect-based, the opposite shape of MoMo.
 *
 * `createPayment` does not call an API: it builds the signed `vpcpay.html`
 * URL and the client is redirected to VNPay's hosted page. Money is only
 * recognised through the signed IPN, which VNPay delivers as a **GET** with
 * query-string parameters (see `PaymentsIpnController.handleIpnGet`).
 *
 * `queryStatus`/`refund` hit the merchant webapi (`querydr`/`refund`) — a
 * JSON POST to `…/merchant_webapi/api/transaction` with a pipe-joined
 * checksum (`vnpay-webapi.util.ts`), a different scheme from the pay URL.
 * `refund` needs the original transaction's `vnp_TransactionNo` +
 * `vnp_TransactionDate`, which the IPN supplies and the settle path persists
 * on the payment row (`vnp_transaction_no`/`vnp_transaction_date`); the
 * request carries them through `GatewayRefundRequest.providerRefs`.
 * `queryStatus` still answers "no conclusive result" — `querydr` would need
 * `vnp_TxnRef` + `vnp_TransactionDate` + `vnp_CreateDate`, and nothing calls
 * it for VNPay today (the IPN is the settlement path).
 *
 * The adapter is available whenever credentials exist; whether the method may
 * be *sold* is a separate switch (`VNPAY_ENABLED`) owned by the registry.
 */
@Injectable()
export class VnpayGateway implements PaymentGateway {
  readonly provider = 'vnpay' as const;

  private readonly logger = new Logger(VnpayGateway.name);
  private readonly apiBaseUrl: string;
  private readonly webapiUrl: string;
  private readonly tmnCode: string;
  private readonly hashSecret: string;
  private readonly timeoutMs: number;

  constructor(configService: ConfigService) {
    this.apiBaseUrl = (
      configService.get<string>('VNPAY_API_BASE_URL') ??
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
    ).replace(/\/+$/, '');
    // `merchant_webapi` is a sibling of the hosted pay page on the same VNPay
    // host (sandbox: sandbox.vnpayment.vn). VNPay allows querydr/refund on a
    // different host in production, but no dedicated env var exists yet —
    // deriving from the configured pay URL's origin keeps one source of
    // truth; a `VNPAY_WEBAPI_BASE_URL` override is a documented follow-up.
    try {
      this.webapiUrl = `${new URL(this.apiBaseUrl).origin}/merchant_webapi/api/transaction`;
    } catch {
      this.webapiUrl =
        'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction';
    }
    this.tmnCode = configService.get<string>('VNPAY_TMN_CODE') ?? '';
    this.hashSecret = configService.get<string>('VNPAY_HASH_SECRET') ?? '';
    this.timeoutMs =
      Number(configService.get<string>('VNPAY_HTTP_TIMEOUT_MS')) || 10_000;
  }

  /** Credentials present. Says nothing about whether the method may be sold. */
  get isConfigured(): boolean {
    return Boolean(this.tmnCode && this.hashSecret);
  }

  createPayment(input: CreateGatewayPaymentInput): Promise<GatewayPayment> {
    const amountX100 = Math.round(input.amount * 100);
    if (!Number.isSafeInteger(amountX100) || amountX100 <= 0) {
      return Promise.reject(
        new Error(
          `VNPay amount must be a positive VND value (got ${input.amount})`,
        ),
      );
    }

    const params: Record<string, string> = {
      vnp_Version: PAY_VERSION,
      vnp_Command: 'pay',
      vnp_TmnCode: this.tmnCode,
      vnp_Amount: String(amountX100),
      vnp_CurrCode: 'VND',
      vnp_TxnRef: encodeVnpayTxnRef(input.orderId),
      vnp_OrderInfo: sanitizeVnpayOrderInfo(input.description),
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      vnp_ReturnUrl: input.redirectUrl,
      vnp_IpnUrl: input.ipnUrl,
      vnp_IpAddr: FALLBACK_IP,
      vnp_CreateDate: formatVnpayDateTime(new Date()),
      vnp_ExpireDate: formatVnpayDateTime(input.expiresAt),
    };

    const signData = buildVnpaySignData(params);
    // vnp_SecureHashType travels in the URL but is never part of the checksum.
    const payUrl = `${this.apiBaseUrl}?${signData}&vnp_SecureHashType=${HASH_TYPE}&vnp_SecureHash=${signVnpay(
      signData,
      this.hashSecret,
    )}`;

    this.logger.log(
      `vnpay charge opened: order=${input.orderId} amount=${input.amount}`,
    );

    return Promise.resolve({
      kind: 'redirect',
      payUrl,
      expiresAt: input.expiresAt,
    });
  }

  /**
   * VNPay's IPN is a GET: `payload` is the raw query-param record (all
   * strings). The checksum is verified before anything else is trusted —
   * including `vnp_TmnCode`, which must name our merchant account.
   */
  verifyIpn(payload: unknown): GatewayIpn {
    if (!isRecord(payload)) {
      throw new GatewaySignatureError('Payment webhook payload is malformed');
    }

    const tmnCode = readNonEmptyText(payload, 'vnp_TmnCode');
    const txnRef = readNonEmptyText(payload, 'vnp_TxnRef');
    const amountText = readNonEmptyText(payload, 'vnp_Amount');
    const responseCode = readNonEmptyText(payload, 'vnp_ResponseCode');
    const secureHash = readNonEmptyText(payload, 'vnp_SecureHash');
    const hashType = readNonEmptyText(payload, 'vnp_SecureHashType');
    if (
      !tmnCode ||
      !txnRef ||
      !amountText ||
      !responseCode ||
      !secureHash ||
      hashType !== HASH_TYPE
    ) {
      throw new GatewaySignatureError('Payment webhook payload is malformed');
    }

    const signData = buildVnpaySignData(payload);
    if (!verifyVnpaySignature(signData, secureHash, this.hashSecret)) {
      throw new GatewaySignatureError(
        'Payment webhook signature does not verify',
      );
    }

    // A payload for another merchant is not ours, however well it is signed.
    if (tmnCode !== this.tmnCode) {
      throw new GatewaySignatureError(
        'Payment webhook belongs to another merchant',
      );
    }

    const amount = Number(amountText) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new GatewaySignatureError('Payment webhook amount is invalid');
    }

    const transactionStatus =
      readNonEmptyText(payload, 'vnp_TransactionStatus') ?? '';
    const orderId = decodeVnpayTxnRef(txnRef);
    const outcome = resolveVnpayIpnOutcome(responseCode, transactionStatus);
    if (outcome === 'pending' && !isVnpayReviewCode(responseCode)) {
      this.logger.error(
        `vnpay webhook with an unclassified code: code=${responseCode} order=${orderId}`,
      );
    }

    return {
      orderId,
      providerTransactionId:
        readNonEmptyText(payload, 'vnp_TransactionNo') ??
        readNonEmptyText(payload, 'vnp_BankTranNo') ??
        '',
      amount,
      outcome,
      failReason:
        outcome === 'failure' ? resolveVnpayFailReason(responseCode) : null,
      occurredAt: parseVnpayDateTime(readNonEmptyText(payload, 'vnp_PayDate')),
      // Refund handles, verbatim: the refund API wants the raw strings back.
      // `vnp_PayDate` is when the customer paid; `vnp_TransactionDate` is a
      // fallback some payloads carry. The settle path prefers the original
      // `vnp_CreateDate` recovered from the stored pay URL — see
      // `PaymentIpnService.vnpayCaptureFields`.
      refundHandles: {
        transactionNo: readNonEmptyText(payload, 'vnp_TransactionNo'),
        transactionDate:
          readNonEmptyText(payload, 'vnp_PayDate') ??
          readNonEmptyText(payload, 'vnp_TransactionDate'),
      },
      raw: { ...payload },
    };
  }

  /**
   * `querydr` needs `vnp_TxnRef` + `vnp_TransactionDate` + `vnp_CreateDate` —
   * the payment's original creation time in GMT+7, which the order id alone
   * cannot recover (it is not stored on our side and the gateway has no DB
   * access). Until the caller can supply it, the honest answer is "no
   * conclusive result" and the caller keeps the attempt as it is.
   */
  queryStatus(): Promise<GatewayStatus | null> {
    return Promise.resolve(null);
  }

  /**
   * Refund carried out by the provider (the refund outbox drains with this).
   * POSTs `vnp_Command=refund` to the merchant webapi as JSON, signs the
   * pipe-joined field list (`vnpay-webapi.util.ts` — NOT the sorted-param
   * scheme), and verifies the response checksum the same way before trusting
   * `vnp_ResponseCode`.
   *
   * `vnp_TransactionType`: `02` full refund, `03` partial — picked by
   * comparing the refund amount against the original charge amount carried
   * in `providerRefs.originalAmount`.
   *
   * Sync vs async: `vnp_ResponseCode === '00'` means VNPay ACCEPTED the
   * refund request — the money movement itself can still settle
   * asynchronously on their side (same trust level as MoMo's `resultCode 0`,
   * which we also treat as final). Code `94` ("a refund request for this
   * transaction is already being processed") is the one non-terminal
   * business answer: it THROWS so the outbox requeues with the same
   * `vnp_RequestId`, which VNPay collapses into the in-flight refund instead
   * of duplicating it. Every other non-'00' code is a terminal refusal.
   * Transport failures throw for the same retry reason.
   */
  async refund(input: GatewayRefundRequest): Promise<GatewayRefund> {
    const refs = input.providerRefs;
    const transactionNo = refs?.transactionNo;
    const transactionDate = refs?.transactionDate;
    if (!transactionNo || !transactionDate) {
      // Permanent: no retry can invent the stored handles. Charges settled
      // before handle capture (or without an IPN) land here and stay failed
      // for manual reconciliation.
      return {
        succeeded: false,
        providerRefundId: null,
        failureReason: `VNPay refund for ${input.orderId} is missing the stored transaction handles (vnp_transaction_no/vnp_transaction_date)`,
      };
    }

    const amountX100 = Math.round(input.amount * 100);
    if (!Number.isSafeInteger(amountX100) || amountX100 <= 0) {
      return {
        succeeded: false,
        providerRefundId: null,
        failureReason: `VNPay refund amount must be a positive VND value (got ${input.amount})`,
      };
    }

    const originalX100 =
      refs?.originalAmount != null
        ? Math.round(refs.originalAmount * 100)
        : null;
    const transactionType =
      originalX100 !== null && amountX100 !== originalX100 ? '03' : '02';

    const requestParams = {
      vnp_RequestId: toVnpayRequestId(input.requestId),
      vnp_Version: PAY_VERSION,
      vnp_Command: 'refund',
      vnp_TmnCode: this.tmnCode,
      vnp_TransactionType: transactionType,
      // The hex-encoded ref is what VNPay recorded at pay time.
      vnp_TxnRef: encodeVnpayTxnRef(input.orderId),
      vnp_Amount: String(amountX100),
      vnp_OrderInfo: sanitizeVnpayOrderInfo(input.description),
      vnp_TransactionNo: transactionNo,
      vnp_TransactionDate: transactionDate,
      vnp_CreateBy: REFUND_CREATE_BY,
      vnp_CreateDate: formatVnpayDateTime(new Date()),
      vnp_IpAddr: FALLBACK_IP,
    };
    const body = {
      ...requestParams,
      vnp_SecureHash: signVnpay(
        buildVnpayRefundRequestSignData(requestParams),
        this.hashSecret,
      ),
    };

    const response = await this.postWebapi(body);
    this.assertWebapiResponseSignature(response);

    const responseCode = readNonEmptyText(response, 'vnp_ResponseCode') ?? '';
    if (responseCode === '00') {
      // A signed answer can still be misrouted — assert the echo matches
      // what we sent before recording a success.
      const echoedRef = readNonEmptyText(response, 'vnp_TxnRef');
      const echoedAmount = readNonEmptyText(response, 'vnp_Amount');
      if (
        echoedRef !== encodeVnpayTxnRef(input.orderId) ||
        echoedAmount !== String(amountX100)
      ) {
        throw new GatewaySignatureError(
          `VNPay refund response echoes do not match the request (ref=${echoedRef ?? 'missing'} amount=${echoedAmount ?? 'missing'})`,
        );
      }
      return {
        succeeded: true,
        providerRefundId:
          readNonEmptyText(response, 'vnp_TransactionNo') ??
          readNonEmptyText(response, 'vnp_ResponseId') ??
          input.requestId,
        failureReason: null,
      };
    }

    if (responseCode === '94') {
      // A refund for this transaction is already in flight at VNPay —
      // inconclusive, not a refusal. Throw so the outbox requeues; the
      // repeated vnp_RequestId makes the retry hit the same refund.
      throw new Error(
        `VNPay refund for ${input.orderId} is already being processed (code 94)`,
      );
    }

    return {
      succeeded: false,
      providerRefundId: null,
      failureReason: `VNPay refund refused (code=${responseCode || 'missing'}): ${
        readNonEmptyText(response, 'vnp_Message') ?? 'no message'
      }`,
    };
  }

  /** JSON POST to the merchant webapi; throws on transport/HTTP/malformed. */
  private async postWebapi(body: Record<string, string>): Promise<JsonRecord> {
    let response: Response;
    try {
      response = await fetch(this.webapiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`VNPay refund is unreachable: ${describeError(error)}`);
    }

    if (!response.ok) {
      throw new Error(`VNPay refund answered HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    if (!isRecord(payload)) {
      throw new Error('VNPay refund returned an unexpected body');
    }
    return payload;
  }

  /**
   * The webapi answers with the same HMAC-SHA512 discipline as the IPN, but
   * over the pipe-joined response field list. An unverifiable answer is
   * inconclusive — throw so the refund requeues rather than recording a
   * refusal (or a success) VNPay never actually sent.
   */
  private assertWebapiResponseSignature(response: JsonRecord): void {
    const secureHash = readNonEmptyText(response, 'vnp_SecureHash');
    if (!secureHash) {
      throw new GatewaySignatureError('VNPay refund response is unsigned');
    }
    if (
      !verifyVnpaySignature(
        buildVnpayWebapiResponseSignData(response),
        secureHash,
        this.hashSecret,
      )
    ) {
      throw new GatewaySignatureError(
        'VNPay refund response signature does not verify',
      );
    }
    const tmnCode = readNonEmptyText(response, 'vnp_TmnCode');
    if (!tmnCode || tmnCode !== this.tmnCode) {
      throw new GatewaySignatureError(
        'VNPay refund response belongs to another merchant',
      );
    }
  }
}
