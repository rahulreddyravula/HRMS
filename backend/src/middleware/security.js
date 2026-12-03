import crypto from 'node:crypto';
import env from '../config/environment.js';
import ApiError from '../utils/ApiError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const requestIdMiddleware = (req, res, next) => {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

export const noCacheHeaders = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
};

/**
 * Mitigates CSRF on cookie-authenticated state-changing requests by validating
 * Fetch Metadata headers and Origin/Referer against the configured allowlist.
 */
export const csrfOriginGuard = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }
  // External SAML 2.0 IdP POST assertions & Payment Webhooks originate cross-site and are verified cryptographically
  if (
    req.originalUrl?.startsWith('/api/v1/auth/sso/saml/acs') ||
    req.originalUrl?.startsWith('/api/v1/finance/webhooks/payment')
  ) {
    return next();
  }

  const secFetchSite = req.headers['sec-fetch-site'];
  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;

  if (secFetchSite === 'cross-site') {
    if (!originHeader || !env.allowedOrigins.includes(originHeader)) {
      return next(new ApiError(403, 'Cross-site state-changing requests are forbidden.'));
    }
  }

  if (originHeader) {
    if (!env.allowedOrigins.includes(originHeader)) {
      return next(new ApiError(403, 'Untrusted request origin.'));
    }
    return next();
  }

  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      if (!env.allowedOrigins.includes(refererOrigin)) {
        return next(new ApiError(403, 'Untrusted request referer.'));
      }
    } catch {
      return next(new ApiError(403, 'Malformed request referer.'));
    }
  }

  return next();
};

/**
 * Prevents HTTP Parameter Pollution (HPP) by rejecting duplicated query parameters.
 */
export const hppGuard = (req, res, next) => {
  if (req.query && typeof req.query === 'object') {
    for (const [key, value] of Object.entries(req.query)) {
      if (Array.isArray(value)) {
        return next(
          new ApiError(400, `Duplicate query parameter "${key}" is not allowed.`)
        );
      }
    }
  }
  return next();
};

/**
 * Enforces application/json Content-Type on state-changing requests with a body
 * to prevent form-based CSRF and content-type confusion attacks.
 */
export const enforceJsonContentType = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }
  if (req.originalUrl?.startsWith('/api/v1/auth/sso/saml/acs')) {
    return next();
  }

  const contentLength = Number.parseInt(req.headers['content-length'] || '0', 10);
  const hasTransferEncoding = Boolean(req.headers['transfer-encoding']);
  if (contentLength > 0 || hasTransferEncoding) {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return next(new ApiError(415, 'Content-Type must be application/json.'));
    }
  }

  return next();
};
