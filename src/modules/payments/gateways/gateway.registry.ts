import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaymentMethod } from 'src/generated/prisma/client';
import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import { MoMoGateway } from './momo.gateway';
import { VnpayGateway } from './vnpay.gateway';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { PaymentGatewayMode } from '../types/payment-gateway-mode.type';
import { SimulatedGateway } from './simulated.gateway';

/**
 * Single place that answers "which adapter serves this method right now".
 * Controllers never see a provider class directly, so adding a real gateway
 * never touches the payment flow.
 *
 * Two different questions are answered here, and conflating them loses money:
 * - **Can an adapter handle this method?** (`getGateway`, `getProvider`) —
 *   follows the credentials only. Webhooks and reconciliation must still reach
 *   an adapter for charges opened before the method was switched off.
 * - **May a new charge be opened?** (`isEnabled`, `forMethod`) — also honours
 *   the sales switch (`MOMO_ENABLED`) and the demo mode.
 *
 * Demo mode sells exactly one method: `simulated`. It never dresses a real
 * method in the demo adapter — a charge that never reached MoMo must not be
 * recorded as one.
 */
@Injectable()
export class PaymentGatewayRegistry {
  private readonly mode: PaymentGatewayMode;
  private readonly momoEnabled: boolean;
  private readonly vnpayEnabled: boolean;

  constructor(
    configService: ConfigService,
    private readonly simulatedGateway: SimulatedGateway,
    private readonly momoGateway: MoMoGateway,
    private readonly vnpayGateway: VnpayGateway,
  ) {
    this.mode =
      configService.get<PaymentGatewayMode>('PAYMENT_GATEWAY_MODE') ??
      'simulated';
    this.momoEnabled = configService.get<string>('MOMO_ENABLED') === 'true';
    this.vnpayEnabled = configService.get<string>('VNPAY_ENABLED') === 'true';
  }

  /** Demo mode: no provider credentials required and results are operator-driven. */
  get isSimulated(): boolean {
    return this.mode === 'simulated';
  }

  /** The adapter for a method, independent of whether it may be sold today. */
  getGateway(method: PaymentMethod): PaymentGateway | null {
    if (this.mode === 'simulated') {
      return method === 'simulated' ? this.simulatedGateway : null;
    }

    switch (method) {
      case 'momo':
        return this.momoGateway.isConfigured ? this.momoGateway : null;
      case 'vnpay':
        return this.vnpayGateway.isConfigured ? this.vnpayGateway : null;
      case 'simulated':
        // The demo adapter is never reachable outside demo mode.
        return null;
    }
  }

  /**
   * Adapter for opening a **new** charge. Throws when the method is unavailable
   * in this mode or switched off, which the caller maps to 503.
   */
  forMethod(method: PaymentMethod): PaymentGateway {
    const gateway = this.getGateway(method);
    if (!gateway || !this.isSalesSwitchOn(method)) {
      throw new GatewayNotConfiguredError(method);
    }
    return gateway;
  }

  /**
   * Reverse lookup for webhooks. A callback names the provider that sent it,
   * not the method the user picked, and demo mode has exactly one provider —
   * so a callback claiming somebody else is not ours to trust.
   */
  getProvider(providerId: string): PaymentGateway | null {
    if (this.mode === 'simulated') {
      return providerId === this.simulatedGateway.provider
        ? this.simulatedGateway
        : null;
    }

    switch (providerId) {
      case 'momo':
        return this.momoGateway.isConfigured ? this.momoGateway : null;
      case 'vnpay':
        return this.vnpayGateway.isConfigured ? this.vnpayGateway : null;
      default:
        return null;
    }
  }

  forProvider(providerId: string): PaymentGateway {
    const gateway = this.getProvider(providerId);
    if (!gateway) throw new GatewayNotConfiguredError(providerId);
    return gateway;
  }

  /** May a new charge be opened with this method right now? */
  isEnabled(method: PaymentMethod): boolean {
    if (!this.getGateway(method)) return false;
    return this.isSalesSwitchOn(method);
  }

  private isSalesSwitchOn(method: PaymentMethod): boolean {
    switch (method) {
      case 'simulated':
        // Demo mode is inherently "on": the operator drives the outcome.
        return this.mode === 'simulated';
      case 'momo':
        // A real MoMo charge is only sellable outside demo mode, and only when
        // the operator opens the sales switch.
        return !this.isSimulated && this.momoEnabled;
      case 'vnpay':
        // Same rule as MoMo: sellable only outside demo mode with the
        // operator's sales switch on.
        return !this.isSimulated && this.vnpayEnabled;
    }
  }
}
