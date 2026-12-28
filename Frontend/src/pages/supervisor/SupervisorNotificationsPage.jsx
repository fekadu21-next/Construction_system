import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Check, CheckCheck, RefreshCw } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";

function formatRelativeTime(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  const diffInSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) {
    const mins = Math.floor(diffInSeconds / 60);
    return `${mins} min${mins > 1 ? "s" : ""} ago`;
  }
  if (diffInSeconds < 86400) {
    const hrs = Math.floor(diffInSeconds / 3600);
    return `${hrs} hour${hrs > 1 ? "s" : ""} ago`;
  }
  return date.toLocaleDateString();
}

export default function SupervisorNotificationsPage() {
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    connected,
    markAsRead,
    markAllAsRead,
    refreshNotifications,
  } = useNotifications();

  const [filter, setFilter] = useState("all");

  useEffect(() => {
    refreshNotifications?.();
  }, [refreshNotifications]);

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.isRead;
    if (filter === "read") return Boolean(n.isRead);
    return true;
  });

  const handleOpen = (item) => {
    if (!item.isRead) markAsRead(item.id);
    if (item.link) navigate(item.link);
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-extrabold tracking-tight">Site Supervisor Notifications</h2>
            {connected && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Project-scoped alerts for attendance, worker approvals, tasks, and site updates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refreshNotifications?.()}
            disabled={loading}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              isDark ? "border-slate-700 bg-slate-800 text-slate-200" : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {[
          { id: "all", label: `All (${notifications.length})` },
          { id: "unread", label: `Unread (${unreadCount})` },
          { id: "read", label: "Read" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              filter === tab.id
                ? "bg-blue-600 text-white border-blue-600"
                : isDark
                ? "bg-[#0d1c33] border-slate-800 text-slate-300"
                : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={`rounded-2xl border divide-y ${isDark ? "bg-[#0d1c33] border-slate-800 divide-slate-800" : "bg-white border-slate-200 divide-slate-100 shadow-xs"}`}>
        {loading && notifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400 animate-pulse">Loading notifications...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400 flex flex-col items-center gap-2">
            <Bell className="w-6 h-6 opacity-50" />
            <span>No notifications found.</span>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => handleOpen(n)}
              className={`p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                !n.isRead
                  ? isDark
                    ? "bg-blue-950/25 hover:bg-blue-950/35"
                    : "bg-blue-50/60 hover:bg-blue-50"
                  : isDark
                  ? "hover:bg-slate-800/40"
                  : "hover:bg-slate-50"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {n.category || "GENERAL"}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                <span className="text-[11px] text-slate-400 block">{formatRelativeTime(n.createdAt)}</span>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    markAsRead(n.id);
                  }}
                  title="Mark as read"
                  className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
