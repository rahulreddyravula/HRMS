export class ApiResponse {
  /**
   * Standard API success envelope.
   * @param {string} message
   * @param {any} data
   */
  constructor(message = 'Operation completed successfully', data = {}) {
    this.success = true;
    this.message = message;
    this.data = data;
  }

  static send(res, statusCode, message, data = {}) {
    return res.status(statusCode).json(new ApiResponse(message, data));
  }
}

export default ApiResponse;
