import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';

function responseStub() {
  const headers = {};
  return {
    headers,
    statusCode: 200,
    body: null,
    setHeader(name, value) { headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

describe('Authentication rate limiting', () => {
  it('allows requests within the configured limit and blocks excess requests', () => {
    const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
    const req = { baseUrl: '/api/auth', path: '/login', ip: `test-${Date.now()}-${Math.random()}` };
    let nextCalls = 0;

    const first = responseStub();
    limiter(req, first, () => { nextCalls += 1; });
    const second = responseStub();
    limiter(req, second, () => { nextCalls += 1; });
    const third = responseStub();
    limiter(req, third, () => { nextCalls += 1; });

    assert.equal(nextCalls, 2);
    assert.equal(third.statusCode, 429);
    assert.equal(third.body.code, 'RATE_LIMITED');
    assert.ok(Number(third.headers['Retry-After']) > 0);
    assert.equal(third.headers['RateLimit-Remaining'], '0');
  });

  it('keeps separate client IP buckets independent', () => {
    const limiter = createRateLimiter({ windowMs: 60000, max: 1 });
    let firstCalls = 0;
    let secondCalls = 0;
    limiter({ baseUrl: '/api/auth', path: '/login', ip: 'client-a' }, responseStub(), () => { firstCalls += 1; });
    limiter({ baseUrl: '/api/auth', path: '/login', ip: 'client-b' }, responseStub(), () => { secondCalls += 1; });
    assert.equal(firstCalls, 1);
    assert.equal(secondCalls, 1);
  });
});
