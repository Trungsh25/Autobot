import assert from 'node:assert/strict';
import test from 'node:test';
import { requireAdminAuth, safeCompare } from '../src/middleware/auth.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

test('safeCompare compares strings securely', () => {
  assert.equal(safeCompare('secret-1', 'secret-1'), true);
  assert.equal(safeCompare('secret-1', 'secret-2'), false);
  assert.equal(safeCompare('short', 'much-longer'), false);
  assert.equal(safeCompare(null, 'a'), false);
});

test('requireAdminAuth enforces Bearer token when ADMIN_API_KEY is set', () => {
  const prevKey = process.env.ADMIN_API_KEY;
  process.env.ADMIN_API_KEY = 'top-secret';

  try {
    let called = false;
    const res1 = createMockRes();
    requireAdminAuth({ get: () => '' }, res1, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(res1.statusCode, 401);

    const res2 = createMockRes();
    requireAdminAuth({ get: () => 'Bearer top-secret' }, res2, () => {
      called = true;
    });
    assert.equal(called, true);
  } finally {
    if (prevKey === undefined) {
      delete process.env.ADMIN_API_KEY;
    } else {
      process.env.ADMIN_API_KEY = prevKey;
    }
  }
});

test('createRateLimiter blocks requests exceeding max', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2 });
  let nextCalls = 0;

  limiter({ ip: '1.2.3.4' }, createMockRes(), () => {
    nextCalls += 1;
  });
  limiter({ ip: '1.2.3.4' }, createMockRes(), () => {
    nextCalls += 1;
  });

  const res3 = createMockRes();
  limiter({ ip: '1.2.3.4' }, res3, () => {
    nextCalls += 1;
  });

  assert.equal(nextCalls, 2);
  assert.equal(res3.statusCode, 429);
});
