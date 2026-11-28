// components/common/StatisticsCard.jsx
const COLORS = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export default function StatisticsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "blue",
  active = false,
  onClick,
}) {
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex w-full items-start justify-between gap-3 rounded-xl border bg-white p-4 text-left shadow-xs dark:bg-slate-900 ${
        active ? "border-blue-500 ring-2 ring-blue-500/30" : "border-slate-200 dark:border-slate-800"
      } ${
        onClick
          ? "cursor-pointer transition hover:border-blue-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:hover:border-blue-800"
          : ""
      }`}
      title={onClick ? `View ${title.toLowerCase()}` : undefined}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{value ?? 0}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {Icon && (
        <span className={`rounded-lg p-2 ${COLORS[color] ?? COLORS.slate}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </Tag>
  );
}