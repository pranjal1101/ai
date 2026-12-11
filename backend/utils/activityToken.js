import crypto from 'node:crypto';
import { getActivityTokenConfig } from '../config/activity.js';
import { ApiError } from './ApiError.js';

const TOKEN_ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const TOKEN_TYPE = 'demo_company';

function deriveEncryptionKey(secret) {
  return crypto
    .createHash('sha256')
    .update(`marketpulse-demo-company-token-v1:${secret}`, 'utf8')
    .digest();
}

/**
 * Issue a time-limited, server-authenticated opaque token bound to a seeded demo company.
 */
export function issueDemoCompanyToken({ companyId, demoKey, ttlMsOverride } = {}) {
  const { secret, ttlMs } = getActivityTokenConfig();
  const effectiveTtlMs =
    typeof ttlMsOverride === 'number' && Number.isFinite(ttlMsOverride)
      ? ttlMsOverride
      : ttlMs;

  const now = Date.now();
  const expiresAtMs = now + effectiveTtlMs;
  const payload = JSON.stringify({
    typ: TOKEN_TYPE,
    cid: String(companyId),
    dk: String(demoKey),
    iat: now,
    exp: expiresAtMs,
    jti: crypto.randomBytes(8).toString('hex'),
  });

  const key = deriveEncryptionKey(secret);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(TOKEN_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    token: Buffer.concat([iv, authTag, encrypted]).toString('base64url'),
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

/**
 * Decrypt and verify an opaque demo-company token, rejecting tampering and expiry.
 */
export function verifyDemoCompanyToken(token) {
  if (typeof token !== 'string' || token.trim() === '') {
    throw new ApiError(
      401,
      'Valid company activity token is required',
      'INVALID_COMPANY_TOKEN'
    );
  }

  const { secret } = getActivityTokenConfig();
  const key = deriveEncryptionKey(secret);

  let parsed;
  try {
    const raw = Buffer.from(token.trim(), 'base64url');
    if (raw.length <= IV_LENGTH + AUTH_TAG_LENGTH) {
      throw new Error('Token too short');
    }

    const iv = raw.subarray(0, IV_LENGTH);
    const authTag = raw.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const ciphertext = raw.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

    const decipher = crypto.createDecipheriv(TOKEN_ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8');

    parsed = JSON.parse(decrypted);
  } catch {
    throw new ApiError(
      401,
      'Invalid company activity token',
      'INVALID_COMPANY_TOKEN'
    );
  }

  if (
    !parsed ||
    parsed.typ !== TOKEN_TYPE ||
    typeof parsed.cid !== 'string' ||
    typeof parsed.dk !== 'string' ||
    typeof parsed.exp !== 'number'
  ) {
    throw new ApiError(
      401,
      'Invalid company activity token',
      'INVALID_COMPANY_TOKEN'
    );
  }

  if (parsed.exp <= Date.now()) {
    throw new ApiError(
      401,
      'Company activity token has expired',
      'COMPANY_TOKEN_EXPIRED'
    );
  }

  return {
    companyId: parsed.cid,
    demoKey: parsed.dk,
    expiresAt: parsed.exp,
  };
}
