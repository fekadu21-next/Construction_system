import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  CheckCheck,
  AlertTriangle,
  Info,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";

const PAGE_SIZE = 10;

const CATEGORIES = [
  { id: "all", label: "All Notifications" },
  { id: "BUDGET", label: "Budget Alerts" },
  { id: "OVERSPENDING", label: "Overspending Alerts" },
  { id: "FINANCE", label: "Expense Updates" },
  { id: "PAYMENT", label: "Payment Updates" },
  { id: "PROCUREMENT", label: "Procurement Updates" },
  { id: "ASSIGNMENT", label: "Project Assignments" },
  { id: "GENERAL", label: "Reports & System" },
];

export default function AccountantNotificationsPage() {
  const { isDark } = useTheme();
  const { refreshNotifications } = useNotifications();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & Pagination
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [readFilter, setReadFilter] = useState("all"); // "all" | "unread" | "read"
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [categoryFilter, readFilter]);

  useEffect(() => {
    fetchNotifications();
  }, [readFilter]);

  const fetchNotifications = async () => {
    setLoading(true);
    setError("");
    try {
      const params = { limit: 100 };
      if (readFilter === "unread") params.isRead = false;
      if (readFilter === "read") params.isRead = true;

      const res = await accountantApi.getNotifications(params);
      if (res.success && res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(Number(res.data.unreadCount || 0));
        refreshNotifications?.();
      } else {
        setError(res.error || "Failed to load notifications");
      }
    } catch {
      setError("Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id) => {
    const res = await accountantApi.markNotificationRead(id);
    if (res.success) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      refreshNotifications?.();
    }
  };

  const handleMarkAllRead = async () => {
    const res = await accountantApi.markAllNotificationsRead();
    if (res.success) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      refreshNotifications?.();
    }
  };

  const filtered = useMemo(() => {
    if (categoryFilter === "all") return notifications;
    return notifications.filter((n) => {
      const cat = (n.category || "GENERAL").toUpperCase();
      const title = (n.title || "").toUpperCase();
      if (categoryFilter === "OVERSPENDING") return title.includes("OVER") || n.type === "WARNING" || n.type === "ERROR";
      if (categoryFilter === "FINANCE") return cat.includes("FINANC") || cat.includes("EXPENSE");
      if (categoryFilter === "PAYMENT") return cat.includes("PAY") || title.includes("PAYMENT") || title.includes("LABOR");
      if (categoryFilter === "PROCUREMENT") return cat.includes("PROCUR") || cat.includes("MATERIAL");
      return cat === categoryFilter;
    });
  }, [notifications, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const fmtDateTime = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime())
      ? "—"
      : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()} ${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Notifications</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400">
              {unreadCount} unread
            </span>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer w-fit"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All as Read</span>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  categoryFilter === c.id
                    ? "bg-blue-600 text-white"
                    : isDark
                    ? "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <select
            value={readFilter}
            onChange={(e) => setReadFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold w-fit ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Status</option>
            <option value="unread">Unread Only</option>
            <option value="read">Read Only</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button onClick={fetchNotifications} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      {/* Notifications List */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-3`}>
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400 animate-pulse">Loading notifications...</div>
        ) : paginated.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">No notifications found.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {paginated.map((n) => {
              const Icon =
                n.type === "WARNING" || n.type === "ERROR"
                  ? AlertTriangle
                  : n.type === "SUCCESS"
                  ? CheckCircle2
                  : Info;
              const iconColor =
                n.type === "WARNING" || n.type === "ERROR"
                  ? "text-amber-500"
                  : n.type === "SUCCESS"
                  ? "text-emerald-500"
                  : "text-blue-500";

              return (
                <div
                  key={n.id}
                  className={`py-3.5 px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl transition ${
                    !n.isRead ? (isDark ? "bg-blue-950/20" : "bg-blue-50/50") : ""
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconColor}`} />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {n.category || "GENERAL"}
                        </span>
                        {!n.isRead && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white">Unread</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                      <span className="text-xs font-mono text-slate-400 block">{fmtDateTime(n.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {n.link && (
                      <button
                        type="button"
                        onClick={() => navigate(n.link)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Open</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-emerald-500/20"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Mark Read</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {filtered.length === 0
              ? "Showing 0 of 0 notifications"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length} notifications`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">Page {safePage} of {totalPages}</span>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
