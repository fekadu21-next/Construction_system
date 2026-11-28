import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_STALE_TIME,
  fetchWithQueryCache,
  getQueryCacheEntry,
  isQueryFresh,
} from "../lib/queryCache.js";

const INITIAL = { fetcher: null, cacheKey: null, version: -1, data: null, error: null };

/**
 * Fetches async data with optional SWR caching (`cacheKey`, `staleTime`) and `enabled` flag.
 * Backwards-compatible with `useAsyncData(fetcher, errorMessage)`.
 */
export function useAsyncData(fetcher, errorMessage = "Failed to load data.", options = {}) {
  const { cacheKey = null, staleTime = DEFAULT_STALE_TIME, enabled = true } = options;
  const [version, setVersion] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [result, setResult] = useState(() => {
    const cached = cacheKey ? getQueryCacheEntry(cacheKey) : null;
    if (cached) {
      return { fetcher, cacheKey, version: 0, data: cached.data, error: null };
    }
    return INITIAL;
  });

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    const isForced = version > 0;
    const cached = cacheKey ? getQueryCacheEntry(cacheKey) : null;

    if (cached && !isForced) {
      setResult((prev) => ({
        fetcher: fetcherRef.current,
        cacheKey,
        version,
        data: cached.data,
        error: null,
      }));
      if (isQueryFresh(cached, staleTime)) {
        return undefined;
      }
    }

    const runFetch = cacheKey
      ? () => fetchWithQueryCache(cacheKey, () => fetcherRef.current(), { staleTime, force: isForced })
      : () => Promise.resolve().then(() => fetcherRef.current());

    runFetch()
      .then((res) => {
        if (cancelled) return;
        setResult((prev) => ({
          fetcher: fetcherRef.current,
          cacheKey,
          version,
          data: res?.success ? res.data : prev.data,
          error: res?.success ? null : res?.error || errorMessage,
        }));
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setResult((prev) => ({
          fetcher: fetcherRef.current,
          cacheKey,
          version,
          data: prev.data,
          error: errorMessage,
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, staleTime, enabled, version, errorMessage, ...(cacheKey ? [] : [fetcher])]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const hasCachedData = Boolean(cacheKey && getQueryCacheEntry(cacheKey));
  const loading =
    enabled &&
    !hasCachedData &&
    (cacheKey ? result.cacheKey !== cacheKey || result.version !== version : result.fetcher !== fetcher || result.version !== version);

  return { data: result.data, loading, error: result.error, reload };
}
