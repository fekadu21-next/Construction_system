// Backend/middlewares/responseCache.js
// Lightweight user-scoped in-memory GET response cache with automatic mutation invalidation.

const responseStore = new Map();
const DEFAULT_TTL_MS = 60 * 1000;
const MAX_BACKEND_CACHE_ENTRIES = 500;

function getCacheKey(req) {
  const userId = req.userId || "anon";
  const role = req.userRole || "none";
  return `${userId}:${role}:${req.originalUrl}`;
}

export function invalidateResponseCache(prefix = "") {
  if (!prefix) {
    responseStore.clear();
    return;
  }
  for (const key of responseStore.keys()) {
    const urlIndex = key.indexOf(":/");
    const urlPart = urlIndex >= 0 ? key.slice(urlIndex + 1) : key;
    if (urlPart.startsWith(prefix)) {
      responseStore.delete(key);
    }
  }
}

export function responseCache({ ttlMs = DEFAULT_TTL_MS, prefix = "", invalidatePrefixes = [] } = {}) {
  return (req, res, next) => {
    if (req.method !== "GET") {
      res.on("finish", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          invalidateResponseCache(prefix || req.baseUrl || "");
          for (const extra of invalidatePrefixes) {
            invalidateResponseCache(extra);
          }
        }
      });
      return next();
    }

    const forceRefresh =
      req.headers["x-force-refresh"] === "true" ||
      req.headers["cache-control"] === "no-cache";

    if (forceRefresh) {
      return next();
    }

    const key = getCacheKey(req);
    const cached = responseStore.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader("X-Cache", "HIT");
      return res.status(cached.statusCode).json(cached.body);
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && body && body.success !== false) {
        if (responseStore.size >= MAX_BACKEND_CACHE_ENTRIES) {
          const oldestKey = responseStore.keys().next().value;
          if (oldestKey) responseStore.delete(oldestKey);
        }
        responseStore.set(key, {
          statusCode: res.statusCode,
          body,
          expiresAt: Date.now() + ttlMs,
        });
      }
      return originalJson(body);
    };

    next();
  };
}
