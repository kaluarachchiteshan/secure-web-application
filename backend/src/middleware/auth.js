import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { findUserByApiKey, verifyAccessToken } from '../services/auth.service.js';

/**
 * Authenticates the request with either a Bearer JWT or an `X-API-Key` header.
 * Tokens are rejected when the user's tokenVersion changed (password change,
 * logout-everywhere) or the user no longer exists.
 */
export const authenticate = async (req, _res, next) => {
  try {
    const header = req.headers.authorization || '';
    const apiKey = req.headers['x-api-key'];

    if (header.startsWith('Bearer ')) {
      let payload;
      try {
        payload = verifyAccessToken(header.slice(7));
      } catch {
        throw ApiError.unauthorized('Session expired or invalid, please sign in again');
      }
      const user = await User.findById(payload.sub);
      if (!user || user.tokenVersion !== payload.tv) {
        throw ApiError.unauthorized('Session expired or invalid, please sign in again');
      }
      req.user = user;
      req.authMethod = 'jwt';
      return next();
    }

    if (typeof apiKey === 'string' && apiKey) {
      const user = await findUserByApiKey(apiKey);
      if (!user) throw ApiError.unauthorized('Invalid API key');
      req.user = user;
      req.authMethod = 'api-key';
      return next();
    }

    throw ApiError.unauthorized();
  } catch (err) {
    return next(err);
  }
};

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return next(ApiError.forbidden());
    return next();
  };

/** Builds a Mongo filter that restricts documents to the current user unless they are an admin. */
export const ownerFilter = (req, extra = {}) =>
  req.user.role === 'admin' ? { ...extra } : { ...extra, userId: req.user._id };
