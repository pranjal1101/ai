const buckets = new Map();

function pruneExpired(now) {
  if (buckets.size < 1000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function createRateLimiter({ windowMs, max, message = 'Too many requests. Please try again later.' }) {
  if (!Number.isFinite(windowMs) || windowMs <= 0 || !Number.isInteger(max) || max <= 0) {
    throw new TypeError('A positive windowMs and max are required');
  }

  return function rateLimit(req, res, next) {
    if (process.env.NODE_ENV === 'test') return next();
    const now = Date.now();
    pruneExpired(now);
    const key = `${req.baseUrl || ''}:${req.path || ''}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({
        success: false,
        message,
        code: 'RATE_LIMITED',
      });
    }

    return next();
  };
}

export const loginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many sign-in attempts. Please wait 15 minutes before trying again.',
});

export const registrationRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many account creation attempts. Please try again in an hour.',
});

export const bootstrapRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Too many administrator setup attempts. Please try again later.',
});
