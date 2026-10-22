/** The payload is malformed or was not signed with our key — never settle on it. */
export class GatewaySignatureError extends Error {
  constructor(message = 'Payment webhook signature is invalid') {
    super(message);
    this.name = GatewaySignatureError.name;
  }
}

/** Asked for a method this mode has no adapter (or credentials) for. */
export class GatewayNotConfiguredError extends Error {
  constructor(method: string) {
    super(`Payment method "${method}" is not configured`);
    this.name = GatewayNotConfiguredError.name;
  }
}
