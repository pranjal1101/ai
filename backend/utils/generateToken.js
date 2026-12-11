import jwt from 'jsonwebtoken';
import { getJwtConfig } from '../config/auth.js';
import { ApiError } from './ApiError.js';

const TOKEN_ISSUER = 'marketpulse-api';

/**
 * Sign a short-lived JWT containing only non-sensitive subject and role claims.
 */
export function signAuthToken(user) {
  const { secret, expiresIn } = getJwtConfig();

  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    secret,
    {
      expiresIn,
      issuer: TOKEN_ISSUER,
    }
  );
}

/**
 * Verify a JWT signature and expiry, throwing normalized 401 ApiError instances on failure.
 */
export function verifyAuthToken(token) {
  if (typeof token !== 'string' || token.trim() === '') {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const { secret } = getJwtConfig();

  try {
    return jwt.verify(token, secret, { issuer: TOKEN_ISSUER });
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Authentication session has expired', 'TOKEN_EXPIRED');
    }
    throw new ApiError(401, 'Invalid authentication token', 'INVALID_TOKEN');
  }
}

export default signAuthToken;
