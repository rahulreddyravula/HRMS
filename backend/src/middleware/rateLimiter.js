import rateLimit from 'express-rate-limit';
import env from '../config/environment.js';
import redisManager from '../utils/redisClient.js';

const buildRateLimitHandler = (message) => (req, res) => {
  res.status(429).json({
    success: false,
    message,
    errors: [],
  });
};

const WINDOW_MS = 15 * 60 * 1000;

export const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: env.isProduction ? 250 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  store: env.redis.url
    ? redisManager.createRateLimitStore({ windowMs: WINDOW_MS, prefix: 'api:' })
    : undefined,
  handler: buildRateLimitHandler('Too many requests from this IP. Please try again later.'),
});

export const authLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: env.isProduction ? 10 : 50,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const clientIp = String(req.ip || 'unknown').replace(/^::ffff:/, '');
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${clientIp}:${email}`;
  },
  validate: false,
  standardHeaders: true,
  legacyHeaders: false,
  store: env.redis.url
    ? redisManager.createRateLimitStore({ windowMs: WINDOW_MS, prefix: 'auth:' })
    : undefined,
  handler: buildRateLimitHandler(
    'Too many failed authentication attempts. Please wait 15 minutes before trying again.'
  ),
});

export const passwordResetLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: env.isProduction ? 5 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  store: env.redis.url
    ? redisManager.createRateLimitStore({ windowMs: WINDOW_MS, prefix: 'pwreset:' })
    : undefined,
  handler: buildRateLimitHandler(
    'Too many password reset requests. Please try again later.'
  ),
});

export const sensitiveMutationLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: env.isProduction ? 30 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  store: env.redis.url
    ? redisManager.createRateLimitStore({ windowMs: WINDOW_MS, prefix: 'sensitive:' })
    : undefined,
  handler: buildRateLimitHandler(
    'Too many sensitive security operations. Please slow down.'
  ),
});
