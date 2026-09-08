export class SuccessResponse<T> {
  readonly data: T;
  readonly meta?: Record<string, any>;

  constructor(data: T, meta?: Record<string, any>) {
    this.data = data;
    this.meta = meta;
  }
}
