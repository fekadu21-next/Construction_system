import { Link } from "react-router-dom";

const CARD_TONES = {
  slate: "from-slate-500/12 to-slate-500/5 border-slate-200/80 dark:border-slate-800",
  blue: "from-blue-500/15 to-blue-500/5 border-blue-200/70 dark:border-blue-900/60",
  emerald: "from-emerald-500/15 to-emerald-500/5 border-emerald-200/70 dark:border-emerald-900/60",
  amber: "from-amber-500/15 to-amber-500/5 border-amber-200/70 dark:border-amber-900/60",
  rose: "from-rose-500/15 to-rose-500/5 border-rose-200/70 dark:border-rose-900/60",
  violet: "from-violet-500/15 to-violet-500/5 border-violet-200/70 dark:border-violet-900/60",
  cyan: "from-cyan-500/15 to-cyan-500/5 border-cyan-200/70 dark:border-cyan-900/60",
};

const ICON_TONES = {
  slate: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  blue: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
  emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  amber: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  rose: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  violet: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
  cyan: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300",
};

export function KpiGrid({ children, className = "" }) {
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr items-stretch ${className}`}
    >
      {children}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "slate",
  to,
  onClick,
  children,
  className = "",
}) {
  const cardTone = CARD_TONES[tone] || CARD_TONES.slate;
  const iconTone = ICON_TONES[tone] || ICON_TONES.slate;
  const interactive = Boolean(to || onClick);
  const Tag = to ? Link : onClick ? "button" : "div";

  const baseClass = `group relative flex h-full min-h-[126px] w-full flex-col rounded-2xl border bg-white dark:bg-[#0d1c33] bg-gradient-to-br p-4 text-left transition-all duration-200 ${cardTone} ${
    interactive
      ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      : "shadow-xs"
  }`;

  return (
    <Tag
      {...(to ? { to } : {})}
      {...(onClick ? { type: "button", onClick } : {})}
      className={`${baseClass} ${className}`}
    >
      <div className="flex min-h-8 items-center justify-between gap-2">
        <p className="text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </p>
        {Icon ? (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>

      <p className="mt-2 text-2xl font-black leading-tight tabular-nums text-slate-900 dark:text-white break-words">
        {value}
      </p>

      {hint ? (
        <p className="mt-1 truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400" title={typeof hint === "string" ? hint : undefined}>
          {hint}
        </p>
      ) : null}

      {children ? <div className="mt-auto pt-2.5">{children}</div> : null}
    </Tag>
  );
}

export default KpiCard;
