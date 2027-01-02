const TONES = {
  blue: {
    card: "from-teal-500/15 to-teal-500/5 border-teal-200/70 dark:border-teal-900/60",
    iconBg: "bg-teal-500/15 text-teal-600 dark:text-teal-300",
    value: "text-slate-900 dark:text-white",
  },
  teal: {
    card: "from-teal-500/15 to-teal-500/5 border-teal-200/70 dark:border-teal-900/60",
    iconBg: "bg-teal-500/15 text-teal-600 dark:text-teal-300",
    value: "text-slate-900 dark:text-white",
  },
  emerald: {
    card: "from-emerald-500/15 to-emerald-500/5 border-emerald-200/70 dark:border-emerald-900/60",
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    value: "text-slate-900 dark:text-white",
  },
  amber: {
    card: "from-amber-500/15 to-amber-500/5 border-amber-200/70 dark:border-amber-900/60",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
    value: "text-slate-900 dark:text-white",
  },
  rose: {
    card: "from-rose-500/15 to-rose-500/5 border-rose-200/70 dark:border-rose-900/60",
    iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
    value: "text-slate-900 dark:text-white",
  },
  indigo: {
    card: "from-cyan-500/15 to-cyan-500/5 border-cyan-200/70 dark:border-cyan-900/60",
    iconBg: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300",
    value: "text-slate-900 dark:text-white",
  },
  slate: {
    card: "from-slate-500/12 to-slate-500/5 border-slate-200/80 dark:border-slate-800",
    iconBg: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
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
      className={`relative flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-4 shadow-xs transition-all ${
        isDark ? "bg-[#0d1c33]" : "bg-white"
      } ${palette.card}`}
    >
      <div className="flex min-h-8 items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400 leading-snug">
          {label}
        </span>
        {Icon && (
          <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      <p
        title={title ?? (typeof value === "string" ? value : undefined)}
        className={`mt-2 text-2xl font-black leading-tight tabular-nums font-mono tracking-tight truncate ${palette.value}`}
      >
        {value}
      </p>

      {subtitle && (
        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
}
