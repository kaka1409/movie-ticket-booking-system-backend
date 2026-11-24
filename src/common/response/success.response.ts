export class SuccessResponse<
  T,
  M extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly data: T;
  readonly meta?: M;

  constructor(data: T, meta?: M) {
    this.data = data;
    this.meta = meta;
  }
}
