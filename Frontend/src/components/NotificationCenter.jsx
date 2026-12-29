import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Info,
  Package,
  RefreshCw,
  Search,
  Settings,
  Truck,
  X,
} from "lucide-react";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { useNotifications } from "../contexts/NotificationContext.jsx";
import { notificationsApi } from "../services/notificationsApi.js";
import { preferencesApi } from "../services/preferencesApi.js";
import { KpiCard, KpiGrid } from "./WorkspaceKpiCard.jsx";

const PAGE_SIZE = 10;

const READ_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "UNREAD", label: "Unread" },
  { value: "READ", label: "Read" },
  { value: "ATTENTION", label: "Needs Attention" },
];

const ATTENTION_TYPES = ["WARNING", "ERROR", "URGENT", "CRITICAL", "ACTION"];

const humanize = (value) =>
  String(value || "GENERAL")
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const iconFor = (notification) => {
  const type = String(notification.type || "INFO").toUpperCase();
  if (ATTENTION_TYPES.includes(type)) {
    return { Icon: AlertTriangle, tone: "text-rose-500 bg-rose-500/15" };
  }
  if (type === "SUCCESS") {
    return { Icon: CheckCircle2, tone: "text-emerald-500 bg-emerald-500/15" };
  }
  const category = String(notification.category || "").toUpperCase();
  if (category === "EQUIPMENT") {
    return { Icon: Truck, tone: "text-orange-500 bg-orange-500/15" };
  }
  if (["MATERIALS", "MATERIAL", "MATERIAL_REQUESTS", "INVENTORY", "RESOURCE_REQUESTS"].includes(category)) {
    return { Icon: Package, tone: "text-blue-500 bg-blue-500/15" };
  }
  return { Icon: Info, tone: "text-slate-500 bg-slate-500/15" };
};

const timeLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
};

export default function NotificationCenter({
  title = "Notifications",
  subtitle = "Stay on top of project updates, requests, and alerts.",
  settingsPath,
  accent = "#2563eb",
  resolveLink,
}) {
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const { markAsRead: markAsReadCtx, markAllAsRead: markAllAsReadCtx, refreshNotifications } = useNotifications();

  const [notifications, setNotifications] = useState([]);
  const [prefs, setPrefs] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [search, setSearch] = useState("");
  const [readFilter, setReadFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const [res, prefRes] = await Promise.all([
        notificationsApi.getNotifications({ page: 1, limit: 100 }),
        preferencesApi.getPreferences(),
      ]);
      if (res?.success) {
        setNotifications(res.data?.notifications || []);
      } else {
        setError(res?.message || "Failed to load notifications.");
      }
      if (prefRes?.success && prefRes.data?.notifications) {
        setPrefs(prefRes.data.notifications);
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load notifications.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  useEffect(() => {
    setPage(1);
  }, [search, readFilter, categoryFilter]);

  const handleRefresh = async () => {
    await loadAll(true);
    if (refreshNotifications) await refreshNotifications();
  };

  const markOneRead = async (notification) => {
    if (!notification || notification.isRead) return;
    setNotifications((prev) =>
      prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item))
    );
    try {
      await markAsReadCtx(notification.id);
    } catch {
      await loadAll(true);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    try {
      await markAllAsReadCtx();
      showToast("success", "All notifications marked as read.");
    } catch {
      showToast("error", "Unable to mark all notifications as read.");
      await loadAll(true);
    }
  };

  const handleDismiss = async (notification) => {
    setBusyId(notification.id);
    setNotifications((prev) => prev.filter((item) => item.id !== notification.id));
    try {
      await notificationsApi.dismissNotification(notification.id);
      if (refreshNotifications) await refreshNotifications();
      showToast("success", "Notification dismissed.");
    } catch {
      showToast("error", "Unable to dismiss notification.");
      await loadAll(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleOpen = async (notification) => {
    await markOneRead(notification);
    const target = resolveLink ? resolveLink(notification) : notification.link;
    if (target) navigate(target);
  };

  const visibleByPrefs = useMemo(() => {
    if (prefs.inAppAlerts === false) return [];
    return notifications.filter((n) => {
      if (n.checkpoint && prefs[n.checkpoint] === false) return false;
      return true;
    });
  }, [notifications, prefs]);

  const categoryOptions = useMemo(() => {
    const counts = new Map();
    visibleByPrefs.forEach((n) => {
      const cat = String(n.category || "GENERAL").toUpperCase();
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: `${humanize(value)} (${count})` }));
  }, [visibleByPrefs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleByPrefs.filter((n) => {
      if (readFilter === "UNREAD" && n.isRead) return false;
      if (readFilter === "READ" && !n.isRead) return false;
      if (readFilter === "ATTENTION" && !ATTENTION_TYPES.includes(String(n.type || "").toUpperCase())) {
        return false;
      }
      if (categoryFilter !== "ALL" && String(n.category || "GENERAL").toUpperCase() !== categoryFilter) {
        return false;
      }
      if (q) {
        const haystack = `${n.title || ""} ${n.message || ""} ${n.category || ""} ${n.link || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [visibleByPrefs, readFilter, categoryFilter, search]);

  const stats = useMemo(() => {
    const total = visibleByPrefs.length;
    const unread = visibleByPrefs.filter((n) => !n.isRead).length;
    const attention = visibleByPrefs.filter((n) =>
      ATTENTION_TYPES.includes(String(n.type || "").toUpperCase())
    ).length;
    const categories = new Set(visibleByPrefs.map((n) => String(n.category || "GENERAL"))).size;
    return { total, unread, attention, categories };
  }, [visibleByPrefs]);

  const unreadCount = stats.unread;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  const inputSurface = isDark
    ? "bg-slate-950/60 border-slate-800 text-slate-100 placeholder:text-slate-500"
    : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400";

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-full min-h-[126px] rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-5 py-3.5 rounded-2xl shadow-2xl border text-xs font-bold ${
            toast.type === "success"
              ? "bg-[#16a34a] text-white border-emerald-400/30"
              : "bg-rose-600 text-white border-rose-400/30"
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast.message}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Bell className="w-6 h-6" style={{ color: accent }} />
            <span>{title}</span>
            {unreadCount > 0 && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-500 border border-rose-500/30">
                {unreadCount} unread
              </span>
            )}
          </h1>
          <p className="text-xs font-medium text-slate-400 mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {settingsPath && (
            <button
              type="button"
              onClick={() => navigate(settingsPath)}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                isDark
                  ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-600"
                  : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-[#2daebf]" />
              <span>Notification Settings</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-600"
                : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <KpiGrid>
        <KpiCard
          icon={Bell}
          label="Total Alerts"
          value={stats.total}
          hint="Visible to your role"
          tone="blue"
        />
        <KpiCard
          icon={BellRing}
          label="Unread"
          value={stats.unread}
          hint="Not read yet"
          tone="emerald"
        />
        <KpiCard
          icon={AlertTriangle}
          label="Needs Attention"
          value={stats.attention}
          hint="High priority alerts"
          tone="rose"
        />
        <KpiCard
          icon={Package}
          label="Categories"
          value={stats.categories}
          hint="Distinct alert types"
          tone="violet"
        />
      </KpiGrid>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {prefs.inAppAlerts === false && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <BellRing className="w-4 h-4 shrink-0" />
            In-app live alerts are turned off in your notification settings.
          </span>
          {settingsPath && (
            <button
              type="button"
              onClick={() => navigate(settingsPath)}
              className="underline underline-offset-2 cursor-pointer"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notifications by title, message, category..."
              className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${inputSurface}`}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`px-3 py-2.5 rounded-xl border text-xs font-bold outline-none cursor-pointer ${inputSurface}`}
          >
            <option value="ALL">All Categories</option>
            {categoryOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {READ_FILTERS.map((filter) => {
            const active = readFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setReadFilter(filter.value)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? "bg-[#2563eb] text-white border-[#2563eb] shadow-sm"
                    : isDark
                    ? "bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700"
                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] font-semibold text-slate-400">
            Showing {filtered.length} of {visibleByPrefs.length}
          </span>
        </div>
      </div>

      {/* List */}
      {paged.length === 0 ? (
        <div
          className={`text-center py-16 rounded-2xl border ${
            isDark ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200"
          }`}
        >
          <Bell className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-sm font-bold">No notifications to show</h3>
          <p className="mt-1 text-xs text-slate-400">
            {notifications.length === 0
              ? "You're all caught up. New alerts will appear here as work progresses."
              : "Try adjusting your search or filter options."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {paged.map((notification) => {
            const { Icon, tone } = iconFor(notification);
            const target = resolveLink ? resolveLink(notification) : notification.link;
            const type = String(notification.type || "INFO").toUpperCase();
            const attention = ATTENTION_TYPES.includes(type);
            return (
              <div
                key={notification.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  !notification.isRead
                    ? isDark
                      ? "bg-[#0d1c33] border-blue-500/40 shadow-sm"
                      : "bg-blue-50/40 border-blue-200 shadow-xs"
                    : isDark
                    ? "bg-slate-900/40 border-slate-800"
                    : "bg-white border-slate-200/80"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3
                          className={`text-sm font-bold ${
                            !notification.isRead
                              ? "text-slate-900 dark:text-white"
                              : "text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {notification.title}
                        </h3>
                        {!notification.isRead && <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />}
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                            attention
                              ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
                              : "bg-slate-500/10 text-slate-500 border-slate-500/20"
                          }`}
                        >
                          {type}
                        </span>
                        {notification.category && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {humanize(notification.category)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                        {notification.message}
                      </p>
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {timeLabel(notification.createdAt)}
                        </span>
                        {notification.location && (
                          <span className="text-[11px] text-slate-400">{notification.location}</span>
                        )}
                        {notification.ownership && (
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-400">
                            {humanize(notification.ownership)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {target && (
                      <button
                        type="button"
                        onClick={() => handleOpen(notification)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-500/10 transition-colors cursor-pointer"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                    {!notification.isRead && (
                      <button
                        type="button"
                        onClick={() => markOneRead(notification)}
                        title="Mark as read"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === notification.id}
                      onClick={() => handleDismiss(notification)}
                      title="Dismiss notification"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold text-slate-400">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? "border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? "border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
