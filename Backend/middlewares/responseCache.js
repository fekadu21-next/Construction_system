import { verifyAccessToken } from "../utils/auth.js";

// Response cache for authenticated GET requests.
// The database is a remote Supabase pooler with ~1-1.5s per round-trip, so a
// page reload that fires 4-9 endpoints can take 6-16 seconds when nothing has
// changed. This middleware:
//
//   1. Caches successful GET responses for 5 minutes fresh, 30 minutes stale.
//   2. Serves stale cache immediately (stale-while-revalidate) so the user
//      never waits on a revalidation; the next uncached request gets fresh data.
//   3. Deduplicates identical in-flight GET requests.
//   4. Invalidates only cache keys related to the modified resource on writes,
//      instead of clearing the entire user cache.
//
// The key is the authenticated user id (not the raw token) so rotating access
// tokens does not throw away the cache.

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes fresh
const STALE_TTL_MS = 30 * 60 * 1000; // 30 minutes acceptable as stale
const MAX_ENTRIES = 2000;
const USER_PREFIX = "u:";

const cache = new Map();
const inFlight = new Map();

export function clearResponseCache() {
  cache.clear();
}

export function invalidateUserCache(userId, pathPrefix) {
  if (!userId) {
    clearResponseCache();
    return;
  }
  const prefix = `${USER_PREFIX}${userId}:`;
  // Cache keys look like: u:{userId}:GET:{pathname}:{query}
  // Match either the exact path prefix or the GET-prefixed path prefix.
  const targetPrefix = pathPrefix ? `${prefix}GET:${pathPrefix}` : prefix;
  const targetPrefixNoMethod = pathPrefix ? `${prefix}${pathPrefix}` : prefix;
  for (const key of cache.keys()) {
    if (key.startsWith(targetPrefix) || key.startsWith(targetPrefixNoMethod)) cache.delete(key);
  }
  for (const key of inFlight.keys()) {
    if (key.startsWith(targetPrefix) || key.startsWith(targetPrefixNoMethod)) inFlight.delete(key);
  }
}

function extractToken(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith("Bearer ")) return auth.slice(7);
  return req.query?.token || null;
}

function getUserId(req) {
  const token = extractToken(req);
  if (!token) return null;
  try {
    const decoded = verifyAccessToken(token);
    return decoded.userId || decoded.sub || null;
  } catch {
    return null;
  }
}

function getCacheKey(req, userId) {
  const url = new URL(req.originalUrl, "http://localhost");
  const params = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  const query = new URLSearchParams(params).toString();
  return `${USER_PREFIX}${userId}:${req.method}:${url.pathname}:${query}`;
}

function getPathPrefix(req) {
  // Derive a module-level prefix from the URL path for targeted invalidation
  // (e.g. /api/project-manager/tasks/:id -> /api/project-manager) so related
  // dashboard/summary endpoints for that role also refresh after mutations.
  const parts = req.path.split("/").filter(Boolean);
  if (parts.length >= 2 && parts[0] === "api") {
    return `/${parts[0]}/${parts[1]}`;
  }
  return req.path;
}

function isCacheable(req) {
  if (req.method !== "GET") return false;
  if (!req.originalUrl.startsWith("/api/")) return false;
  if (req.path === "/api/notifications/stream") return false;
  if (req.path.startsWith("/api/auth/")) return false;
  if (req.path === "/api/health" || req.path === "/api/db-test") return false;
  if (req.headers["x-force-refresh"] === "1") return false;
  return true;
}

export function responseCache(req, res, next) {
  const userId = getUserId(req);

  // Non-GET requests: invalidate related cache entries and pass through.
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    if (!req.path.startsWith("/api/auth/")) {
      const pathPrefix = getPathPrefix(req);
      invalidateUserCache(userId, pathPrefix);
    }
    return next();
  }

  if (!isCacheable(req)) return next();

  if (!userId) return next();

  const key = getCacheKey(req, userId);
  const hit = cache.get(key);
  const now = Date.now();

  // Fresh cache hit -> serve immediately.
  if (hit && hit.expiresAt > now) {
    console.log(`[cache] HIT fresh ${key}`);
    res.set("X-Cache", "HIT");
    res.set("X-Cache-Stale", "false");
    return res.status(hit.status).json(hit.body);
  }

  // Stale cache hit (within stale window) -> serve immediately without running
  // the handler. The next request after expiry will fetch fresh data.
  if (hit && hit.staleAt > now) {
    console.log(`[cache] HIT stale ${key}`);
    res.set("X-Cache", "HIT");
    res.set("X-Cache-Stale", "true");
    return res.status(hit.status).json(hit.body);
  }

  if (hit) cache.delete(key);

  // Deduplicate identical in-flight GET requests.
  const pending = inFlight.get(key);
  if (pending) {
    console.log(`[cache] DEDUP inflight ${key}`);
    pending.waiters.push(res);
    return;
  }

  const group = { waiters: [res] };
  inFlight.set(key, group);

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    console.log(`[cache] setting cache for ${key} status=${res.statusCode}`);
    if (res.statusCode === 200 && body && body.success !== false) {
      const now2 = Date.now();
      cache.set(key, {
        status: 200,
        body,
        expiresAt: now2 + CACHE_TTL_MS,
        staleAt: now2 + STALE_TTL_MS,
      });
      if (cache.size > MAX_ENTRIES) {
        for (const oldKey of cache.keys()) {
          const entry = cache.get(oldKey);
          if (entry && entry.expiresAt <= now2) cache.delete(oldKey);
        }
        while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
      }
    }
    const followers = group.waiters.slice(1);
    group.waiters = [];
    inFlight.delete(key);
    for (const follower of followers) {
      follower.set("X-Cache", "DEDUPED");
      follower.set("X-Cache-Stale", "false");
      follower.status(res.statusCode).json(body);
    }
    return originalJson(body);
  };

  res.on("close", () => {
    if (inFlight.get(key) === group) inFlight.delete(key);
  });

  next();
}
