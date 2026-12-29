import { ApiError } from '../utils/ApiError.js';

/**
 * Validates and coerces request input with zod schemas. Parsed values replace
 * the raw input, so unknown keys (e.g. `role` on register) are stripped.
 */
export const validate =
  ({ body, query, params } = {}) =>
  (req, _res, next) => {
    const errors = [];
    const run = (schema, key) => {
      if (!schema) return;
      let input = req[key];
      if (key === 'query') {
        // Treat empty query parameters (?category=) as absent.
        input = Object.fromEntries(Object.entries(input || {}).filter(([, v]) => v !== ''));
      }
      const result = schema.safeParse(input);
      if (result.success) {
        if (key === 'query') {
          // Express 4 exposes req.query via a getter on some setups; redefine safely.
          Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
        } else {
          req[key] = result.data;
        }
      } else {
        result.error.issues.forEach((issue) =>
          errors.push({ field: [key, ...issue.path].join('.'), message: issue.message })
        );
      }
    };

    run(params, 'params');
    run(query, 'query');
    run(body, 'body');

    if (errors.length > 0) return next(ApiError.badRequest('Validation failed', errors));
    return next();
  };
