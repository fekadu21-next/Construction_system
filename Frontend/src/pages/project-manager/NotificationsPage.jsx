import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  Package,
  RefreshCw,
  Target,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { notificationsApi } from "../../services/notificationsApi.js";

const iconFor = (notification) => {
  if (notification.type === "ERROR" || notification.type === "WARNING") {
    return { Icon: AlertCircle, tone: "text-rose-500 bg-rose-100 dark:bg-rose-950/60" };
  }
  if (notification.type === "SUCCESS") {
    return { Icon: CheckCircle2, tone: "text-emerald-500 bg-emerald-100 dark:bg-emerald-950/60" };
  }
  if (notification.category === "SCHEDULE") {
    return { Icon: Target, tone: "text-indigo-500 bg-indigo-100 dark:bg-indigo-950/60" };
  }
  if (notification.category === "MATERIALS" || notification.category === "INVENTORY") {
    return { Icon: Package, tone: "text-blue-500 bg-blue-100 dark:bg-blue-950/60" };
  }
  return { Icon: Info, tone: "text-slate-500 bg-slate-100 dark:bg-slate-800" };
};

export default function NotificationsPage() {
  const { isDark } = useTheme();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await notificationsApi.getNotifications({ limit: 50 });
      if (res.success) {
        setNotifications(res.data?.notifications || []);
        setError("");
      } else {
        setError(res.message || "Unable to load notifications.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await notificationsApi.getNotifications({ limit: 50 });
        if (!active) return;
        if (res.success) {
          setNotifications(res.data?.notifications || []);
        } else {
          setError(res.message || "Unable to load notifications.");
        }
      } catch (err) {
        if (active) setError(err.response?.data?.message || "Unable to load notifications.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const unread = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    if (!unread || busy) return;
    const previous = notifications;
    setBusy(true);
    setNotifications((items) => items.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationsApi.markAllAsRead();
    } catch {
      setNotifications(previous);
      setError("Could not mark notifications as read.");
    } finally {
      setBusy(false);
    }
  };

  const toggleRead = async (notification) => {
    if (busy || notification.isRead) return;
    setNotifications((items) =>
      items.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item))
    );
    try {
      await notificationsApi.markAsRead(notification.id);
    } catch {
      loadData();
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Notifications & Alerts
            </h1>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                unread > 0
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              {unread} Unread
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Work-log reviews, clarification requests, milestones, and site alerts for your projects.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={markAllRead}
            disabled={!unread || busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-cyan-400 text-xs font-bold hover:bg-blue-100 transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
          <Link
            to="/project-manager/dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Overview</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && notifications.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span className="text-xs font-semibold">Loading notifications...</span>
        </div>
      ) : notifications.length === 0 ? (
        <div
          className={`text-center py-16 rounded-2xl border ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
          }`}
        >
          <Bell className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">You are all caught up</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            New work-log reviews and clarification requests will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const { Icon, tone } = iconFor(notification);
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
                        {!notification.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                        {notification.category && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {notification.category}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {notification.message}
                      </p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-[11px] text-slate-400">
                          {notification.createdAt
                            ? new Date(notification.createdAt).toLocaleString()
                            : notification.date || ""}
                        </span>
                        {notification.link && (
                          <Link
                            to={notification.link}
                            className="text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                          >
                            Open
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  {!notification.isRead && (
                    <button
                      type="button"
                      onClick={() => toggleRead(notification)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
