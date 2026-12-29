import crypto from 'node:crypto';

/** Wraps an async route handler so rejected promises reach the error middleware. */
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Escapes user input before embedding it in a RegExp. */
export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

/** Builds a pagination envelope for list endpoints. */
export const paginate = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  pages: Math.max(1, Math.ceil(total / limit)),
});

/** Normalises a user supplied website address to an absolute http(s) URL string. */
export const normalizeUrl = (input) => {
  let value = String(input).trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  const url = new URL(value);
  url.hash = '';
  // Strip a trailing slash on bare origins for consistent de-duplication.
  return url.pathname === '/' && !url.search ? url.origin : url.toString();
};
