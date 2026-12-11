import { AUTH_COOKIE_NAME } from '../config/auth.js';
import User from '../models/User.js';
import { sanitizeUser } from '../services/authService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseCookies } from '../utils/cookies.js';
import { verifyAuthToken } from '../utils/generateToken.js';

/**
 * Extract JWT from HttpOnly auth cookie or Authorization Bearer header.
 */
export function extractTokenFromHeaders(headers = {}) {
  const cookies = parseCookies(headers.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    return { token: cookies[AUTH_COOKIE_NAME], source: 'cookie' };
  }

  const authHeader = headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return { token: bearerToken, source: 'bearer' };
    }
  }

  return { token: null, source: null };
}

/**
 * Verify JWT authentication and attach a safe req.user object without password hash.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const { token, source } = extractTokenFromHeaders(req.headers);

  if (!token) {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const decoded = verifyAuthToken(token);
  if (!decoded?.sub) {
    throw new ApiError(401, 'Invalid authentication token', 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'Authenticated user no longer exists', 'UNAUTHORIZED');
  }

  if (!user.isActive) {
    throw new ApiError(401, 'User account is inactive', 'ACCOUNT_INACTIVE');
  }

  req.user = sanitizeUser(user);
  req.authSource = source;
  next();
});

export default authenticate;
