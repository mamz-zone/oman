/** An error with a code the interface can translate. `detail` is the provider's own text. */
export class AppError extends Error {
  constructor(code, detail = "") {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
    this.detail = detail;
  }
}
