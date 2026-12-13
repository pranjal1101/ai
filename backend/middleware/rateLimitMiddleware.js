const windows = new Map();

function getClientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter({ windowMs, max, message, keyGenerator = getClientKey }) {
  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = `${req.baseUrl}${req.path}:${keyGenerator(req)}`;
    let entry = windows.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      windows.set(key, entry);
    }
    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({
        success: false,
        message,
        error: { code: 'RATE_LIMIT_EXCEEDED' },
      });
    }
    return next();
  };
}

const accountKey = (req) => `${getClientKey(req)}:${String(req.body?.email || '').trim().toLowerCase()}`;

export const loginIpRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many sign-in requests from this network. Please try again later.',
});

export const registrationIpRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 100,
  message: 'Too many registration requests from this network. Please try again later.',
});

export const loginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: accountKey,
  message: 'Too many sign-in attempts. Please try again in 15 minutes.',
});

export const registrationRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator: accountKey,
  message: 'Too many registration attempts. Please try again later.',
});

export const bootstrapRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Too many administrator setup attempts. Please try again later.',
});
