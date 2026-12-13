import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';

describe('authentication rate limiter', () => {
  it('allows the configured number of requests and blocks the next request', () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
      message: 'Too many requests',
    });
    const makeResponse = () => ({
      headers: {},
      statusCode: 200,
      setHeader(name, value) { this.headers[name] = value; },
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    });
    const req = { ip: `test-${Date.now()}-${Math.random()}`, baseUrl: '/api/auth', path: '/login', socket: {} };
    let nextCalls = 0;
    const next = () => { nextCalls += 1; };
    const first = makeResponse();
    limiter(req, first, next);
    const second = makeResponse();
    limiter(req, second, next);
    const third = makeResponse();
    limiter(req, third, next);
    assert.equal(nextCalls, 2);
    assert.equal(third.statusCode, 429);
    assert.equal(third.body.error.code, 'RATE_LIMIT_EXCEEDED');
    assert.ok(Number(third.headers['Retry-After']) > 0);
  });
});
