export function isRetryableError(err) {
  const status = err?.status;
  if (status === 429 || (status >= 500 && status < 600)) {
    return true;
  }
  return (
    err?.name === 'TimeoutError' ||
    err?.code === 'ECONNRESET' ||
    err?.code === 'ETIMEDOUT'
  );
}

export async function withRetry(fn, { retries = 2, baseDelayMs = 500 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === retries || !isRetryableError(err)) {
        throw err;
      }
      const delay = baseDelayMs * 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastErr;
}
