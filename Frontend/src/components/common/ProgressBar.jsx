const FILL = {
  success: "bg-emerald-500",
  info: "bg-blue-600",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
};

/**
 * tone is optional. Pass it when the page knows the health
 * (delayed -> "danger"), otherwise it is green at 100% and blue below.
 */
export default function ProgressBar({ value = 0, tone, label }) {
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const fill = FILL[tone || (pct >= 100 ? "success" : "info")];

  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${fill}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}