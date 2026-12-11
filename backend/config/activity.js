import { parseDurationToMs } from './auth.js';
import { ApiError } from '../utils/ApiError.js';

const MIN_ACTIVITY_SECRET_LENGTH = 32;

/**
 * Return validated activity-token configuration from environment variables.
 */
export function getActivityTokenConfig() {
  const secret = process.env.ACTIVITY_TOKEN_SECRET?.trim();
  if (!secret || secret.length < MIN_ACTIVITY_SECRET_LENGTH) {
    throw new ApiError(
      500,
      `ACTIVITY_TOKEN_SECRET must be configured and at least ${MIN_ACTIVITY_SECRET_LENGTH} characters`,
      'ACTIVITY_CONFIG_ERROR'
    );
  }

  const expiresIn = process.env.ACTIVITY_TOKEN_EXPIRES_IN?.trim() || '2h';
  const ttlMs = parseDurationToMs(expiresIn);

  return { secret, ttlMs };
}
