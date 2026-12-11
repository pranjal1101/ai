import { ApiError } from '../utils/ApiError.js';

export const AUTH_COOKIE_NAME = 'mp_auth_token';
const VALID_SAME_SITE_VALUES = new Set(['lax', 'strict', 'none']);
const MIN_JWT_SECRET_LENGTH = 32;

/**
 * Parse a simple duration string (e.g. '15m', '1h', '1d') or numeric seconds into milliseconds.
 */
export function parseDurationToMs(duration) {
  if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
    return duration * 1000;
  }

  if (typeof duration !== 'string') {
    throw new ApiError(500, 'Invalid JWT_EXPIRES_IN configuration', 'AUTH_CONFIG_ERROR');
  }

  const trimmed = duration.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }

  const match = /^(\d+)(s|m|h|d)$/i.exec(trimmed);
  if (!match) {
    throw new ApiError(500, 'Invalid JWT_EXPIRES_IN configuration', 'AUTH_CONFIG_ERROR');
  }

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * multipliers[unit];
}

/**
 * Return validated JWT signing/verification configuration from environment variables.
 */
export function getJwtConfig() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new ApiError(
      500,
      `JWT_SECRET must be configured and at least ${MIN_JWT_SECRET_LENGTH} characters`,
      'AUTH_CONFIG_ERROR'
    );
  }

  const expiresIn = process.env.JWT_EXPIRES_IN?.trim() || '1h';
  const maxAgeMs = parseDurationToMs(expiresIn);

  return { secret, expiresIn, maxAgeMs };
}

/**
 * Return cookie attributes aligned with the current deployment environment.
 * Set COOKIE_SAME_SITE=none (with HTTPS/production) when frontend and backend are cross-site.
 */
export function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();

  if (!VALID_SAME_SITE_VALUES.has(sameSite)) {
    throw new ApiError(
      500,
      'COOKIE_SAME_SITE must be one of: lax, strict, none',
      'AUTH_CONFIG_ERROR'
    );
  }

  return {
    httpOnly: true,
    secure: isProduction || sameSite === 'none',
    sameSite,
    path: '/',
  };
}

export function getBootstrapToken() {
  return process.env.ADMIN_BOOTSTRAP_TOKEN?.trim() || '';
}

/**
 * Validate required authentication environment configuration at server startup.
 */
export function validateAuthEnv() {
  getJwtConfig();
  getAuthCookieOptions();
}
