// lib/queryCache.js
// Lightweight in-memory Stale-While-Revalidate (SWR) cache with in-flight deduplication.

const cache = new Map();
const inFlight = new Map();

export const DEFAULT_STALE_TIME = 60 * 1000; // 1 minute fresh window

export function getQueryCacheEntry(key) {
  if (!key) return null;
  return cache.get(key) || null;
}

export function isQueryFresh(entry, staleTime = DEFAULT_STALE_TIME) {
  if (!entry || entry.updatedAt === 0) return false;
  return Date.now() - entry.updatedAt < staleTime;
}

export function setQueryCacheEntry(key, data) {
  if (!key) return;
  cache.set(key, { data, updatedAt: Date.now() });
}

/**
 * Mark matching cached queries as stale (or remove them if hard=true).
 * Matches exact key or any key starting with the given prefix.
 */
export function invalidateQueryCache(prefix, { hard = false } = {}) {
  if (!prefix) return;
  for (const key of cache.keys()) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(prefix)) {
      if (hard) {
        cache.delete(key);
      } else {
        const entry = cache.get(key);
        if (entry) cache.set(key, { ...entry, updatedAt: 0 });
      }
    }
  }
}

export function clearQueryCache() {
  cache.clear();
  inFlight.clear();
}

/**
 * Execute fetcher with in-flight deduplication and SWR caching.
 */
export async function fetchWithQueryCache(key, fetcher, { staleTime = DEFAULT_STALE_TIME, force = false } = {}) {
  const existing = getQueryCacheEntry(key);
  if (!force && isQueryFresh(existing, staleTime)) {
    return { success: true, data: existing.data, fromCache: true };
  }

  if (!force && inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = Promise.resolve()
    .then(fetcher)
    .then((res) => {
      if (res?.success) {
        setQueryCacheEntry(key, res.data);
      }
      return res;
    })
    .finally(() => {
      if (inFlight.get(key) === promise) {
        inFlight.delete(key);
      }
    });

  inFlight.set(key, promise);
  return promise;
}
