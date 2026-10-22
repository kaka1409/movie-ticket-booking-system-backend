/** Asked for a method this mode has no adapter (or credentials) for. */
export class GatewayNotConfiguredError extends Error {
  constructor(method: string) {
    super(`Payment method "${method}" is not configured`);
    this.name = GatewayNotConfiguredError.name;
  }
}
