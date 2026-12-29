import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const notFound = (req, _res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));

const normalise = (err) => {
  if (err instanceof ApiError) return err;

  if (err?.name === 'CastError') return ApiError.badRequest(`Invalid value for "${err.path}"`);

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return ApiError.badRequest('Validation failed', details);
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {}).join(', ') || 'field';
    return ApiError.conflict(`A record with this ${field} already exists`);
  }

  if (err?.type === 'entity.parse.failed') return ApiError.badRequest('Malformed JSON body');
  if (err?.type === 'entity.too.large') return new ApiError(413, 'Request body too large');

  return new ApiError(500, 'Internal server error');
};

export const errorHandler = (err, req, res, _next) => {
  const apiError = normalise(err);

  if (apiError.statusCode >= 500) {
    req.log?.error({ err }, 'Unhandled error');
  }

  res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    ...(apiError.details && { errors: apiError.details }),
    ...(!env.isProduction && apiError.statusCode >= 500 && { stack: err.stack }),
    requestId: req.id,
  });
};
