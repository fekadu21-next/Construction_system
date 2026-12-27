import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 25000,
});

// Deduplicate identical GET requests fired simultaneously (React StrictMode,
// multiple contexts/pages mounting together) so one page load does not multiply
// remote database queries.
const inFlightGets = new Map();

api.interceptors.request.use(
  (config) => {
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
    settleDedupedRequest(response.config, response, null);
    return response;
  },
  async (error) => {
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

export default api;
