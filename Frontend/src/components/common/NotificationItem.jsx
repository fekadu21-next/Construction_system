import React from "react";

export default function NotificationItem({
  icon: Icon,
  iconClassName = "text-slate-400",
  title,
  message,
  meta,
  read = false,
  badge,
  action,
  onClick,
}) {
  const clickable = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-2xl border transition-colors ${
        read
          ? "bg-white/70 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-800"
          : "bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/60"
      } ${clickable ? "cursor-pointer hover:border-blue-400 dark:hover:border-blue-800" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconClassName}`} aria-hidden="true" />}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`text-sm font-bold ${read ? "text-slate-700 dark:text-slate-300" : "text-slate-900 dark:text-white"}`}>
                {title}
              </h3>
              {!read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" aria-label="Unread" />}
              {badge}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{message}</p>
            {meta && (
              <div className="mt-2 flex items-center gap-3 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {meta}
              </div>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}