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

const PAY_VERSION = '2.1.0';
const HASH_TYPE = 'HMACSHA512';
/** Fallback when the caller's IP is unknown — VNPay only needs *an* address. */
const FALLBACK_IP = '127.0.0.1';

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

/**
 * VNPay adapter — redirect-based, the opposite shape of MoMo.
 *
 * `createPayment` does not call an API: it builds the signed `vpcpay.html`
 * URL and the client is redirected to VNPay's hosted page. Money is only
 * recognised through the signed IPN, which VNPay delivers as a **GET** with
 * query-string parameters (see `PaymentsIpnController.handleIpnGet`).
 *
 * `queryStatus`/`refund` hit the merchant webapi (`querydr`/`refund`), but
 * both require `vnp_TransactionDate` — the original payment's
 * `vnp_CreateDate` — which our `orderId`-only contract cannot recover. They
 * therefore answer "no conclusive result" instead of guessing; see the
 * method comments.
 *
 * The adapter is available whenever credentials exist; whether the method may
 * be *sold* is a separate switch (`VNPAY_ENABLED`) owned by the registry.
 */
@Injectable()
export class VnpayGateway implements PaymentGateway {
  readonly provider = 'vnpay' as const;

  private readonly logger = new Logger(VnpayGateway.name);
  private readonly apiBaseUrl: string;
  private readonly tmnCode: string;
  private readonly hashSecret: string;
  private readonly timeoutMs: number;

  constructor(configService: ConfigService) {
    this.apiBaseUrl = (
      configService.get<string>('VNPAY_API_BASE_URL') ??
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
    ).replace(/\/+$/, '');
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
   * VNPay's `refund` command has the same wall as `querydr`: it requires
   * `vnp_TransactionDate` (the original `vnp_CreateDate`) alongside
   * `vnp_TransactionNo`. `GatewayRefundRequest` carries neither, so no
   * well-formed request can be built — report a business refusal rather than
   * send a call VNPay is guaranteed to reject (or retry forever).
   */
  refund(input: GatewayRefundRequest): Promise<GatewayRefund> {
    return Promise.resolve({
      succeeded: false,
      providerRefundId: null,
      failureReason: `VNPay refund for ${input.orderId} requires the original transaction date (vnp_TransactionDate), which the refund contract does not carry`,
    });
  }
}
