// lib/queryCache.js
// Lightweight in-memory Stale-While-Revalidate (SWR) cache with in-flight deduplication.
//
// Entries survive route changes because they are module-level. A cached entry is
// returned immediately even when stale; the request revalidates in the background
// and updates the entry. This is what makes "go back to a page" instant while
// keeping data fresh.

const cache = new Map();
const inFlight = new Map();

export const DEFAULT_STALE_TIME = 60 * 1000; // 1 minute fresh window
export const DEFAULT_REVALIDATE_TIME = 5 * 60 * 1000; // never serve older than this stale

export function getQueryCacheEntry(key) {
  if (!key) return null;
  return cache.get(key) || null;
}

export function isQueryFresh(entry, staleTime = DEFAULT_STALE_TIME) {
  if (!entry || entry.updatedAt === 0) return false;
  return Date.now() - entry.updatedAt < staleTime;
}

export function isQueryRevalidatable(entry, maxAge = DEFAULT_REVALIDATE_TIME) {
  if (!entry || entry.updatedAt === 0) return false;
  return Date.now() - entry.updatedAt < maxAge;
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
 * Deduplicate identical in-flight GET requests without caching their results.
 * Used to prevent React StrictMode / simultaneous context mounts from firing
 * duplicate database queries on every page load.
 */
export function dedupeFetch(key, fetcher) {
  if (!key) return fetcher();
  if (inFlight.has(key)) return inFlight.get(key);

  const promise = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

/**
 * Execute fetcher with in-flight deduplication and SWR caching.
 */
export async function fetchWithQueryCache(key, fetcher, { staleTime = DEFAULT_STALE_TIME, force = false } = {}) {
  const existing = getQueryCacheEntry(key);
  if (!force && existing && isQueryRevalidatable(existing)) {
    if (isQueryFresh(existing, staleTime)) {
      return { success: true, data: existing.data, fromCache: true, stale: false };
    }
    // Stale-while-revalidate: render now, refresh in the background.
    if (!inFlight.has(key)) {
      const promise = Promise.resolve()
        .then(fetcher)
        .then((res) => {
          if (res?.success) setQueryCacheEntry(key, res.data);
          return res;
        })
        .finally(() => {
          if (inFlight.get(key) === promise) inFlight.delete(key);
        });
      inFlight.set(key, promise);
    }
    return { success: true, data: existing.data, fromCache: true, stale: true };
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

/** Stable cache key for an authenticated request. */
export function authCachePrefix() {
  try {
    const token = localStorage.getItem("accessToken") || "anonymous";
    // Avoid putting the full token in every key while keeping it token/user scoped.
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = (hash * 31 + token.charCodeAt(i)) | 0;
    }
    return `u:${hash >>> 1}:`;
  } catch {
    return "u:anonymous:";
  }
}

export function queryKey(prefix, params) {
  const serialized = params === undefined || params === null ? "" : JSON.stringify(params);
  return `${authCachePrefix()}${prefix}:${serialized}`;
}
