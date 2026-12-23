// An error the client is allowed to see. Anything else becomes a plain 500.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = AppError;
