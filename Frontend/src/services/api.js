import axios from "axios";
import { invalidateQueryCache, clearQueryCache } from "../lib/queryCache.js";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 25000,
});

// Central GET in-flight deduplication and persistent session response cache (invalidated on mutations)
const DEFAULT_GET_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 300;
const getResponseCache = new Map();
const inFlightGets = new Map();

function getUserScopeKey() {
  try {
    const rawUser = localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) return String(parsed.id);
    }
  } catch {
    // ignore
  }
  const token = localStorage.getItem("accessToken");
  return token ? token.slice(-12) : "anon";
}

function serializeParams(params) {
  if (!params || typeof params !== "object") return "";
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return entries.length ? JSON.stringify(entries) : "";
}

function buildGetCacheKey(url, config) {
  const scope = getUserScopeKey();
  const paramsKey = serializeParams(config?.params);
  return `${scope}::${url}${paramsKey ? `?${paramsKey}` : ""}`;
}

function getModulePrefix(url = "") {
  const clean = String(url).split("?")[0];
  const parts = clean.split("/").filter(Boolean);
  // e.g. /api/hr/workers -> /api/hr
  if (parts.length >= 2 && parts[0] === "api") {
    return `/${parts[0]}/${parts[1]}`;
  }
  return clean;
}

export function clearApiCache() {
  getResponseCache.clear();
  inFlightGets.clear();
  clearQueryCache();
}

export function invalidateApiCache(prefix) {
  if (!prefix) {
    getResponseCache.clear();
    return;
  }
  for (const key of getResponseCache.keys()) {
    const [, urlPart = ""] = key.split("::");
    if (urlPart.startsWith(prefix)) {
      getResponseCache.delete(key);
    }
  }
  invalidateQueryCache(prefix);
}

// Deduplicate identical GET requests fired simultaneously (React StrictMode,
// multiple contexts/pages mounting together) so one page load does not multiply
// remote database queries.
const inFlightGets = new Map();

api.interceptors.request.use(
  (config) => {
    const url = typeof config.url === "string" ? config.url.trim() : "";
    if (!url || url === "/") {
      return Promise.reject(new Error(`Blocked unintended API request to "${url || "(empty)"}"`));
    }
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.forceRefresh) {
      config.headers["X-Force-Refresh"] = "1";
    }

    const method = (config.method || "get").toLowerCase();
    if (method === "get" && !config._dedupeKey && !config.forceRefresh) {
      const key = `${config.baseURL || ""}${config.url}::${JSON.stringify(config.params || {})}::${token || ""}`;
      if (inFlightGets.has(key)) {
        config.adapter = () => inFlightGets.get(key).then((sharedResponse) => ({ ...sharedResponse, config }));
        return config;
      }
      let resolveShared;
      let rejectShared;
      const shared = new Promise((resolve, reject) => {
        resolveShared = resolve;
        rejectShared = reject;
      });
      inFlightGets.set(key, shared);
      config._dedupeKey = key;
      config._resolveShared = resolveShared;
      config._rejectShared = rejectShared;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

function settleDedupedRequest(config, response, error) {
  if (!config?._dedupeKey) return;
  const key = config._dedupeKey;
  if (inFlightGets.get(key)) {
    inFlightGets.delete(key);
    if (error) config._rejectShared?.(error);
    else config._resolveShared?.(response);
  }
}

// Endpoints that should NOT trigger automatic token refresh on 401
const AUTH_WHITELIST = [
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/verify-email",
  "/api/auth/resend-verification",
];

let isRefreshing = false;
let failedQueue = [];
let proactiveRefreshTimer = null;

function notifyTokenRefreshed(accessToken) {
  window.dispatchEvent(new CustomEvent("auth:token-refreshed", { detail: { accessToken } }));
}

// Refresh the short-lived (15m) access token *before* it expires so returning to
// a tab after a break does not trigger a 401 storm across every page request and
// SSE reconnect.
export function scheduleProactiveRefresh(accessToken) {
  if (proactiveRefreshTimer) {
    clearTimeout(proactiveRefreshTimer);
    proactiveRefreshTimer = null;
  }
  if (!accessToken) return;
  try {
    const payload = JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const msUntilExpiry = Number(payload.exp) * 1000 - Date.now();
    if (!Number.isFinite(msUntilExpiry) || msUntilExpiry <= 0) return;

    const delay = Math.max(2000, msUntilExpiry - 90 * 1000);
    proactiveRefreshTimer = setTimeout(async () => {
      if (isRefreshing) {
        scheduleProactiveRefresh(accessToken);
        return;
      }
      isRefreshing = true;
      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const nextToken = response.data?.data?.accessToken;
        if (nextToken) {
          localStorage.setItem("accessToken", nextToken);
          notifyTokenRefreshed(nextToken);
          scheduleProactiveRefresh(nextToken);
        }
      } catch {
        // Reactive 401 handling will clear the session if the refresh token is invalid.
      } finally {
        isRefreshing = false;
      }
    }, delay);
  } catch {
    // Malformed token — ignore and let API 401 flow handle it.
  }
}

scheduleProactiveRefresh(localStorage.getItem("accessToken"));

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || "get").toLowerCase();
    if (method !== "get" && method !== "head" && method !== "options") {
      const prefix = getModulePrefix(response.config?.url || "");
      if (prefix) {
        invalidateApiCache(prefix);
        // Cross-module invalidations when projects/staff/materials/budgets mutate
        invalidateApiCache("/api/shared");
        invalidateApiCache("/api/notifications");
        if (prefix === "/api/hr" || prefix === "/api/projects") {
          invalidateApiCache("/api/project-manager");
          invalidateApiCache("/api/site-engineer");
          invalidateApiCache("/api/supervisor");
          invalidateApiCache("/api/accountant");
        } else if (prefix === "/api/supervisor") {
          invalidateApiCache("/api/hr");
          invalidateApiCache("/api/accountant");
          invalidateApiCache("/api/project-manager");
        } else if (prefix === "/api/accountant") {
          invalidateApiCache("/api/project-manager");
          invalidateApiCache("/api/general-manager");
        }
      }
    }
    settleDedupedRequest(response.config, response, null);
    return response;
  },
  async (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;

    if (!error.response || !originalRequest) {
      settleDedupedRequest(originalRequest, null, error);
      return Promise.reject(error);
    }

    const requestUrl = originalRequest.url || "";
    const isAuthEndpoint = AUTH_WHITELIST.some((endpoint) => requestUrl.includes(endpoint));

    // Handle token refresh only for protected resource requests that return 401
    if (error.response.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const { accessToken } = response.data?.data || {};

        if (accessToken) {
          localStorage.setItem("accessToken", accessToken);
          notifyTokenRefreshed(accessToken);
          scheduleProactiveRefresh(accessToken);
          processQueue(null, accessToken);
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        } else {
          throw new Error("No access token returned from refresh");
        }
      } catch (refreshError) {
        processQueue(refreshError, null);
        if (refreshError.response?.status === 401 || refreshError.response?.status === 403) {
          clearApiCache();
          localStorage.removeItem("accessToken");
          localStorage.removeItem("user");

          // Do not force reload/redirect if the user is already on an auth page
          const publicAuthPages = ["/login", "/forgot-password", "/reset-password", "/verify-email"];
          const currentPath = window.location.pathname;
          if (!publicAuthPages.some((page) => currentPath.startsWith(page))) {
            window.location.href = "/login";
          }
        }
        settleDedupedRequest(originalRequest, null, refreshError);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    settleDedupedRequest(originalRequest, null, error);
    return Promise.reject(error);
  }
);

// Wrap api.get for safe in-flight deduplication and short-TTL caching
const rawGet = api.get.bind(api);
api.get = function cachedGet(url, config = {}) {
  const cleanUrl = typeof url === "string" ? url.trim() : "";
  if (!cleanUrl || cleanUrl === "/") {
    return Promise.reject(new Error(`Blocked unintended GET request to "${cleanUrl || "(empty)"}"`));
  }

  const isAuthOrBinary =
    cleanUrl.startsWith("/api/auth") ||
    cleanUrl.includes("/stream") ||
    (config.responseType && config.responseType !== "json");

  const forceRefresh =
    Boolean(config.forceRefresh) ||
    Boolean(config.headers?.["X-Force-Refresh"]) ||
    Boolean(config.headers?.["x-force-refresh"]);

  // Bypass shared cache/dedup for auth, binary streams, or caller-cancellable signals
  if (isAuthOrBinary || config.signal || config.cache === false) {
    return rawGet(cleanUrl, config);
  }

  const key = buildGetCacheKey(cleanUrl, config);
  const ttl = typeof config.cacheTtl === "number" ? config.cacheTtl : DEFAULT_GET_CACHE_TTL;

  if (!forceRefresh && ttl > 0) {
    const cached = getResponseCache.get(key);
    if (cached && Date.now() - cached.ts < ttl) {
      return Promise.resolve({
        data: cached.data,
        status: cached.status,
        statusText: "OK",
        headers: cached.headers,
        config,
        fromCache: true,
      });
    }
  }

  if (!forceRefresh && inFlightGets.has(key)) {
    return inFlightGets.get(key);
  }

  const reqPromise = rawGet(cleanUrl, config)
    .then((res) => {
      if (ttl > 0 && res?.status >= 200 && res?.status < 300) {
        if (getResponseCache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = getResponseCache.keys().next().value;
          if (oldestKey) getResponseCache.delete(oldestKey);
        }
        getResponseCache.set(key, {
          data: res.data,
          status: res.status,
          headers: res.headers,
          ts: Date.now(),
        });
      }
      return res;
    })
    .finally(() => {
      if (inFlightGets.get(key) === reqPromise) {
        inFlightGets.delete(key);
      }
    });

  inFlightGets.set(key, reqPromise);
  return reqPromise;
};

// In-flight GET deduplication + Stale-While-Revalidate GET cache (auto-cleared on mutations)
const _inflightGets = new Map();
const _getCache = new Map();
const GET_CACHE_FRESH_MS = 8_000;
const GET_CACHE_TTL_MS = 45_000;

function buildGetKey(url, config = {}) {
  const params = config?.params;
  let paramStr = "";
  if (params && typeof params === "object") {
    const entries = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .sort(([a], [b]) => a.localeCompare(b));
    if (entries.length) paramStr = JSON.stringify(entries);
  }
  const token = localStorage.getItem("accessToken") || "";
  return `${token.slice(-12)}|${url}|${paramStr}`;
}

function fetchAndCache(url, config, key) {
  if (_inflightGets.has(key)) return _inflightGets.get(key);
  const promise = rawGet(url, config)
    .then((response) => {
      _getCache.set(key, { at: Date.now(), response });
      return response;
    })
    .finally(() => {
      _inflightGets.delete(key);
    });
  _inflightGets.set(key, promise);
  return promise;
}

const rawGet = api.get.bind(api);
api.get = (url, config) => {
  const shouldSkipCache =
    !url ||
    url.includes("/api/auth/") ||
    url.includes("/notifications/stream") ||
    config?.skipCache;

  if (shouldSkipCache) {
    return rawGet(url, config);
  }

  const key = buildGetKey(url, config);
  const cached = _getCache.get(key);
  if (cached) {
    const age = Date.now() - cached.at;
    if (age < GET_CACHE_FRESH_MS) {
      return Promise.resolve(cached.response);
    }
    if (age < GET_CACHE_TTL_MS) {
      // Return instant cached data while silently refreshing in background
      fetchAndCache(url, config, key).catch(() => {});
      return Promise.resolve(cached.response);
    }
  }

  return fetchAndCache(url, config, key);
};

// Clear cached GET responses on any mutating request so data stays fresh
for (const method of ["post", "put", "patch", "delete"]) {
  const rawMethod = api[method].bind(api);
  api[method] = (...args) => {
    _getCache.clear();
    return rawMethod(...args);
  };
}

export default api;
