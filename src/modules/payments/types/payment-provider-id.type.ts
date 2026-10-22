/**
 * One adapter per provider. The registry maps a wire method (`momo`, `vnpay`)
 * onto a provider, because demo mode funnels every method through
 * `simulated` — a gateway is not the same thing as the method the user picks.
 */
export type PaymentProviderId = 'simulated' | 'momo' | 'vnpay';
