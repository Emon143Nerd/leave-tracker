// An error that carries the HTTP status it should become.
// Services throw these; only the error handler knows about HTTP.
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
