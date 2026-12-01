import ApiError from '../utils/ApiError.js';

/**
 * Validates req.body, req.params, and req.query using Zod schemas.
 * Stores validated objects back onto req[target] (or req.validatedQuery for query).
 */
export const validate = (schemas) => (req, res, next) => {
  const errors = [];

  for (const target of ['params', 'query', 'body']) {
    const schema = schemas[target];
    if (!schema) continue;

    const result = schema.safeParse(req[target]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          location: target,
          field: issue.path.join('.') || target,
          message: issue.message,
        });
      }
    } else {
      if (target === 'query') {
        req.validatedQuery = result.data;
        try {
          req.query = result.data;
        } catch {
          // Express 5 defines req.query as a getter; validatedQuery remains authoritative.
        }
      } else {
        req[target] = result.data;
      }
    }
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Validation failed', errors));
  }

  return next();
};

export default validate;
