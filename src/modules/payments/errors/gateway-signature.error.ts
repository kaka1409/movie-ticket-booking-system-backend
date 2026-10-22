/** The payload is malformed or was not signed with our key — never settle on it. */
export class GatewaySignatureError extends Error {
  constructor(message = 'Payment webhook signature is invalid') {
    super(message);
    this.name = GatewaySignatureError.name;
  }
}
