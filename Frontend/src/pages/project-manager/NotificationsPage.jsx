import React from "react";
import { AlertCircle, ArrowLeft, Bell, CheckCheck, Info, Package, Target } from "lucide-react";
import {
  Button,
  EmptyState,
  NotificationItem,
  PageShell,
} from "../../components/common/index.js";
import { useNotifications } from "./notifications/useNotifications.js";

const PRIORITY_CLASS = {
  critical: "bg-rose-500 text-white",
  high: "bg-amber-500 text-white",
};

function iconFor(notification) {
  if (notification.priority === "critical") return { icon: AlertCircle, className: "text-rose-500" };
  if (notification.type === "material_request") return { icon: Package, className: "text-blue-500" };
  if (notification.type === "milestone") return { icon: Target, className: "text-indigo-500" };
  return { icon: Info, className: "text-slate-400" };
}

export default function PMNotificationsPage() {
  const { query, notifications, unreadCount, isRead, toggleRead, markAllRead } = useNotifications();

  const actions = (
    <>
      <Button variant="outline" icon={CheckCheck} onClick={markAllRead} disabled={unreadCount === 0}>
        Mark all read
      </Button>
      <Button variant="outline" icon={ArrowLeft} to="/project-manager/dashboard">
        Dashboard
      </Button>
    </>
  );

  return (
    <PageShell
      title="Notifications & Alerts"
      subtitle="Operational alerts from site engineers, the materials department and system monitoring."
      badge={
        unreadCount > 0 ? (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            {unreadCount} unread
          </span>
        ) : null
      }
      actions={actions}
      query={query}
      skeleton={<div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}</div>}
    >
      {notifications.length === 0 ? (
        <EmptyState icon={Bell} tone="neutral" title="No notifications" description="You are completely up to date." />
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const read = isRead(notification);
            const { icon, className } = iconFor(notification);
            return (
              <NotificationItem
                key={notification.id}
                icon={icon}
                iconClassName={className}
                title={notification.title}
                message={notification.message}
                read={read}
                onClick={() => toggleRead(notification.id, read)}
                badge={
                  notification.priority && (
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        PRIORITY_CLASS[notification.priority] ||
                        "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {notification.priority}
                    </span>
                  )
                }
                meta={<span>{notification.date}</span>}
                action={
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleRead(notification.id, read);
                    }}
                  >
                    {read ? "Mark unread" : "Mark read"}
                  </Button>
                }
              />
            );
          })}
        </div>
      )}
    </PageShell>
  );
}