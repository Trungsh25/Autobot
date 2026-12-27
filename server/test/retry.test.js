import assert from 'node:assert/strict';
import test from 'node:test';
import { withRetry } from '../src/utils/retry.js';

test('withRetry retries transient 5xx errors and succeeds', async () => {
  let attempts = 0;
  const result = await withRetry(
    async () => {
      attempts += 1;
      if (attempts < 2) {
        const err = new Error('Server busy');
        err.status = 503;
        throw err;
      }
      return 'ok';
    },
    { retries: 2, baseDelayMs: 1 }
  );

  assert.equal(result, 'ok');
  assert.equal(attempts, 2);
});

test('withRetry does not retry 400 errors', async () => {
  let attempts = 0;
  await assert.rejects(
    withRetry(
      async () => {
        attempts += 1;
        const err = new Error('Bad request');
        err.status = 400;
        throw err;
      },
      { retries: 2, baseDelayMs: 1 }
    ),
    /Bad request/
  );
  assert.equal(attempts, 1);
});
