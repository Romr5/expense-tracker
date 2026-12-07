const EXPENSE_CATEGORIES = ['Food', 'Travel', 'Bills', 'Shopping', 'Other'];

class HttpError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = {
  EXPENSE_CATEGORIES,
  HttpError,
};

