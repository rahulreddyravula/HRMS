import env from '../config/environment.js';
import ApiError from '../utils/ApiError.js';

const formatDuplicateKeyError = (error) => {
  const fields = error.keyValue ? Object.keys(error.keyValue) : [];
  if (fields.length === 0) {
    return new ApiError(409, 'A record with this unique value already exists.');
  }
  const readableFields = fields
    .map((f) => (f === 'normalizedName' ? 'name' : f))
    .join(', ');
  return new ApiError(
    409,
    `Duplicate value for ${readableFields}. Please use a unique value.`,
    fields.map((field) => ({
      field: field === 'normalizedName' ? 'name' : field,
      message: `${field === 'normalizedName' ? 'name' : field} already exists`,
    }))
  );
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let error = err;

  if (error.name === 'CastError') {
    error = new ApiError(400, `Invalid identifier format for ${error.path || 'parameter'}.`);
  } else if (error.code === 11000) {
    error = formatDuplicateKeyError(error);
  } else if (error.name === 'ValidationError') {
    const details = Object.values(error.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    error = new ApiError(400, 'Database validation failed', details);
  } else if (error.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Invalid authentication token.');
  } else if (error.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Authentication token has expired.');
  } else if (error.type === 'entity.parse.failed') {
    error = new ApiError(400, 'Malformed JSON request body.');
  } else if (error.type === 'entity.too.large') {
    error = new ApiError(413, 'Request payload exceeds maximum allowed size.');
  }

  const statusCode = error.statusCode || 500;
  const message =
    statusCode >= 500 && env.isProduction
      ? 'Internal server error'
      : error.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error(`[ServerError] [${req.requestId || 'no-request-id'}]`, err);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    errors: Array.isArray(error.errors) ? error.errors : [],
    ...(env.nodeEnv === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
};

export default errorHandler;
