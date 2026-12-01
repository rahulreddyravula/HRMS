import ApiError from '../utils/ApiError.js';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_OBJECT_DEPTH = 10;

/**
 * Recursively strips MongoDB operator keys (starting with '$' or containing '.')
 * and prototype-pollution keys, while enforcing a maximum nesting depth.
 */
const sanitizeValue = (value, depth = 0) => {
  if (depth > MAX_OBJECT_DEPTH) {
    throw new ApiError(400, 'Request payload exceeds maximum allowed nesting depth.');
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }

  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned = Object.create(null);
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.') || DANGEROUS_KEYS.has(key)) {
        continue;
      }
      cleaned[key] = sanitizeValue(val, depth + 1);
    }
    return { ...cleaned };
  }

  return value;
};

export const sanitizeMongoQueries = (req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeValue(req.body);
    }
    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeValue(req.params);
    }
    if (req.query && typeof req.query === 'object') {
      const cleanedQuery = sanitizeValue(req.query);
      for (const key of Object.keys(req.query)) {
        delete req.query[key];
      }
      Object.assign(req.query, cleanedQuery);
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

export default sanitizeMongoQueries;
