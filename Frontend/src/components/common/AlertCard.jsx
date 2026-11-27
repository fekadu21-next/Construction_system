const ACCENT = {
  critical: "border-l-rose-500",
  warning: "border-l-amber-500",
  info: "border-l-slate-400",
};

export default function AlertCard({ severity = "warning", title, subtitle, message, badge, meta, action }) {
  return (
    <div
      className={`p-3 rounded-lg border border-l-4 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-1.5 ${ACCENT[severity]}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-white">{title}</p>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      {message && <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">{message}</p>}

      {(meta || action) && (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-xs text-slate-500 dark:text-slate-400">{meta}</span>
          {action}
        </div>
      )}
    </div>
  );
}