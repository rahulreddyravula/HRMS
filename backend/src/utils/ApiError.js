export class ApiError extends Error {
  /**
   * Structured application error handled by the centralized errorHandler middleware.
   * @param {number} statusCode
   * @param {string} message
   * @param {Array} errors
   */
  constructor(statusCode, message = 'Something went wrong', errors = []) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.success = false;
    this.errors = Array.isArray(errors) ? errors : [errors];
    Error.captureStackTrace(this, this.constructor);
  }
}

export default ApiError;
