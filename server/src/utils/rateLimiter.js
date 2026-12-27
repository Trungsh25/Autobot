const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 10;

const buckets = new Map();

export function checkChatRateLimit(
  chatId,
  { windowMs = DEFAULT_WINDOW_MS, maxRequests = DEFAULT_MAX_REQUESTS } = {}
) {
  const now = Date.now();
  const entry = buckets.get(chatId) || { timestamps: [], warned: false };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);

  if (entry.timestamps.length >= maxRequests) {
    const shouldWarn = !entry.warned;
    entry.warned = true;
    buckets.set(chatId, entry);
    return { limited: true, shouldWarn };
  }

  entry.timestamps.push(now);
  entry.warned = false;
  buckets.set(chatId, entry);

  if (buckets.size > 1000) {
    for (const [key, val] of buckets.entries()) {
      if (val.timestamps.every((ts) => now - ts >= windowMs)) {
        buckets.delete(key);
      }
    }
  }

  return { limited: false, shouldWarn: false };
}
