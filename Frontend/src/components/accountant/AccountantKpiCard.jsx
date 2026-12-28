const TONES = {
  blue: {
    bar: "bg-gradient-to-r from-blue-600 to-cyan-500",
    iconBg: "bg-blue-500/12 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
    value: "text-blue-600 dark:text-blue-400",
  },
  emerald: {
    bar: "bg-gradient-to-r from-emerald-500 to-teal-400",
    iconBg: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
    value: "text-emerald-600 dark:text-emerald-400",
  },
  amber: {
    bar: "bg-gradient-to-r from-amber-500 to-orange-400",
    iconBg: "bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
    value: "text-amber-600 dark:text-amber-400",
  },
  rose: {
    bar: "bg-gradient-to-r from-rose-500 to-pink-500",
    iconBg: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400",
    value: "text-rose-600 dark:text-rose-400",
  },
  indigo: {
    bar: "bg-gradient-to-r from-indigo-600 to-purple-500",
    iconBg: "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400",
    value: "text-slate-900 dark:text-white",
  },
  slate: {
    bar: "bg-gradient-to-r from-slate-600 to-slate-400",
    iconBg: "bg-slate-500/12 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200",
    value: "text-slate-900 dark:text-white",
  },
};

export default function AccountantKpiCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = "blue",
  isDark = false,
  title,
}) {
  const palette = TONES[tone] || TONES.blue;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-4 transition-all ${
        isDark
          ? "bg-[#0d1c33] border-slate-800 shadow-sm"
          : "bg-white border-slate-200/80 shadow-xs hover:shadow-sm"
      }`}
    >
      <div className={`absolute top-0 left-0 right-0 h-1 ${palette.bar}`} />

      <div className="flex items-start justify-between gap-3 pt-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
          {label}
        </span>
        {Icon && (
          <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      <p
        title={title ?? (typeof value === "string" ? value : undefined)}
        className={`text-2xl font-black mt-2 font-mono tracking-tight truncate ${palette.value}`}
      >
        {value}
      </p>

      {subtitle && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
}
