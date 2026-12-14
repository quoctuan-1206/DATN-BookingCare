const MAX_KEYS = 10_000;

export function createAttemptLimiter({
  maxAttempts = 5,
  windowMs = 15 * 60_000,
  lockMs = 15 * 60_000,
  now = () => Date.now(),
} = {}) {
  const entries = new Map();

  function getActiveEntry(key) {
    const entry = entries.get(key);
    if (!entry) return null;
    const current = now();
    if (entry.lockedUntil > current) return entry;
    if (entry.lockedUntil > 0 || current - entry.firstFailureAt > windowMs) {
      entries.delete(key);
      return null;
    }
    return entry;
  }

  function pruneExpired() {
    const current = now();
    for (const [key, entry] of entries) {
      if (entry.lockedUntil <= current && current - entry.firstFailureAt > windowMs) {
        entries.delete(key);
      }
    }
  }

  function retryAfterSeconds(entry) {
    return Math.max(1, Math.ceil((entry.lockedUntil - now()) / 1000));
  }

  return {
    retryAfterSeconds(key) {
      const entry = getActiveEntry(key);
      return entry && entry.lockedUntil > now() ? retryAfterSeconds(entry) : 0;
    },

    recordFailure(key) {
      if (!entries.has(key) && entries.size >= MAX_KEYS) pruneExpired();

      const current = now();
      const entry = getActiveEntry(key) || {
        count: 0,
        firstFailureAt: current,
        lockedUntil: 0,
      };
      entry.count += 1;
      if (entry.count >= maxAttempts) {
        entry.lockedUntil = current + lockMs;
      }
      entries.set(key, entry);

      const locked = entry.lockedUntil > current;
      return {
        locked,
        remainingAttempts: Math.max(0, maxAttempts - entry.count),
        retryAfterSeconds: locked ? retryAfterSeconds(entry) : 0,
      };
    },

    reset(key) {
      entries.delete(key);
    },
  };
}
