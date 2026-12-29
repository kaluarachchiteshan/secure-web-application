import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const handler = (_req, res, _next, options) =>
  res.status(options.statusCode).json({ success: false, message: options.message });

const limiter = (windowMs, limit, message, extra = {}) =>
  rateLimit({
    windowMs,
    limit,
    message,
    handler,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.isTest,
    ...extra,
  });

/** Applies to every /api request. */
export const apiLimiter = limiter(15 * 60 * 1000, 500, 'Too many requests, please try again later');

/** Login / register / password reset — slows down credential stuffing. */
export const authLimiter = limiter(15 * 60 * 1000, 20, 'Too many authentication attempts, please try again in 15 minutes');

/** Anonymous quick scans are expensive outbound operations. */
export const quickScanLimiter = limiter(60 * 60 * 1000, 10, 'Quick scan limit reached, please try again later');

/** Authenticated scans, keyed per user. */
export const scanLimiter = limiter(60 * 60 * 1000, 60, 'Scan limit reached, please try again later', {
  keyGenerator: (req) => String(req.user?._id || req.ip),
});
