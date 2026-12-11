import { AUTH_COOKIE_NAME } from '../config/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { parseCookies } from '../utils/cookies.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function normalizeOrigin(rawOrigin) {
  if (typeof rawOrigin !== 'string' || rawOrigin.trim() === '') {
    return null;
  }
  try {
    return new URL(rawOrigin).origin;
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth CSRF protection for cookie-authenticated state-changing requests.
 * Requires a trusted Origin/Referer or explicit X-Requested-With header when an auth cookie is sent.
 */
export function csrfProtection(getAllowedOrigins) {
  return function csrfGuard(req, _res, next) {
    if (!STATE_CHANGING_METHODS.has(req.method)) {
      return next();
    }

    const cookies = parseCookies(req.headers.cookie);
    if (!cookies[AUTH_COOKIE_NAME]) {
      return next();
    }

    const allowedOrigins = getAllowedOrigins();
    const requestOrigin = normalizeOrigin(req.headers.origin);
    const refererOrigin = normalizeOrigin(req.headers.referer);
    const hasCustomHeader =
      typeof req.headers['x-requested-with'] === 'string' &&
      req.headers['x-requested-with'].trim() !== '';

    if (requestOrigin) {
      if (allowedOrigins.includes(requestOrigin)) {
        return next();
      }
      return next(new ApiError(403, 'Untrusted request origin', 'FORBIDDEN'));
    }

    if (refererOrigin) {
      if (allowedOrigins.includes(refererOrigin)) {
        return next();
      }
      return next(new ApiError(403, 'Untrusted request referer', 'FORBIDDEN'));
    }

    if (hasCustomHeader) {
      return next();
    }

    return next(
      new ApiError(
        403,
        'Missing trusted origin or CSRF protection header',
        'FORBIDDEN'
      )
    );
  };
}

export default csrfProtection;
