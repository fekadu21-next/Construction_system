import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Bell, CheckCheck, CheckCircle2, Info } from "lucide-react";
import {
  Button,
  EmptyState,
  NotificationItem,
  PageShell,
  Tabs,
} from "../../components/common/index.js";
import { formatDate } from "../../lib/format.js";
import { useNotifications } from "./notifications/useNotifications.js";

const ICONS = {
  SUCCESS: { icon: CheckCircle2, className: "text-emerald-500" },
  WARNING: { icon: AlertTriangle, className: "text-amber-500" },
};

function iconFor(type) {
  return ICONS[type] || { icon: Info, className: "text-blue-500" };
}

export default function SENotificationsPage() {
  const {
    unreadOnly,
    setUnreadOnly,
    query,
    notifications,
    unreadCount,
    isRead,
    markRead,
    markAllRead,
    busy,
    toast,
    dismissToast,
  } = useNotifications();

  const actions = (
    <>
      {unreadCount > 0 && (
        <Button variant="outline" icon={CheckCheck} onClick={markAllRead} disabled={busy}>
          Mark all read
        </Button>
      )}
      <Button variant="outline" icon={ArrowLeft} to="/site-engineer/dashboard">
        Dashboard
      </Button>
    </>
  );

  return (
    <PageShell
      title="Notifications & Site Alerts"
      subtitle="Field alerts for task assignments, material approvals and report reviews."
      badge={
        unreadCount > 0 ? (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            {unreadCount} unread
          </span>
        ) : null
      }
      actions={actions}
      toast={toast}
      onDismissToast={dismissToast}
      query={query}
      skeleton={<div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}</div>}
    >
      <Tabs
        tabs={[
          { id: "all", label: "All alerts", icon: Bell },
          { id: "unread", label: "Unread only" },
        ]}
        activeTab={unreadOnly ? "unread" : "all"}
        onChange={(id) => setUnreadOnly(id === "unread")}
        label="Notification filter"
        size="sm"
        className="max-w-xs"
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          tone="neutral"
          title="No notifications"
          description={unreadOnly ? "You have read every alert." : "You are completely up to date."}
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const { icon, className } = iconFor(notification.type);
            const read = isRead(notification);
            return (
              <NotificationItem
                key={notification.id}
                icon={icon}
                iconClassName={className}
                title={notification.title}
                message={notification.message}
                read={read}
                meta={
                  <>
                    <span>{formatDate(notification.createdAt)}</span>
                    {notification.link && (
                      <Link to={notification.link} className="font-bold text-blue-600 dark:text-cyan-400 hover:underline">
                        View details
                      </Link>
                    )}
                  </>
                }
                action={
                  !read && (
                    <Button size="sm" variant="outline" onClick={() => markRead(notification.id)} disabled={busy}>
                      Mark read
                    </Button>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </PageShell>
  );
}