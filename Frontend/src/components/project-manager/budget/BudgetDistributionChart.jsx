import { PieChart } from "lucide-react";
import { formatCompactCurrency, formatCurrency, getCategoryMeta } from "./budgetUtils.js";

export default function BudgetDistributionChart({ categories = [], currency = "ETB", isDark }) {
  const items = categories.map((row) => {
    const meta = getCategoryMeta(row.key);
    return {
      ...row,
      budget: Number(row.budget ?? row.allocated ?? 0),
      color: row.color || meta.color,
      label: row.category || meta.label,
    };
  });

  const total = items.reduce((sum, row) => sum + Number(row.budget || 0), 0);

  if (items.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center py-14 rounded-xl border border-dashed ${
          isDark ? "border-slate-700" : "border-slate-200"
        }`}
      >
        <PieChart className="w-6 h-6 text-slate-400 mb-2" />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No budget allocation yet</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
          Set the project budget to see how it is allocated across the five categories.
        </p>
      </div>
    );
  }

  const radius = 60;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = items
    .filter((row) => row.budget > 0)
    .map((row) => {
      const fraction = total > 0 ? row.budget / total : 0;
      const dash = fraction * circumference;
      const offset = cumulative * circumference;
      cumulative += fraction;
      return {
        ...row,
        dash,
        offset,
        percent: fraction * 100,
      };
    });

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <PieChart className="w-4 h-4 text-violet-500" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Budget Allocation</h2>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="relative w-40 h-40 shrink-0 mx-auto sm:mx-0">
          <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              className="text-slate-100 dark:text-slate-800"
              stroke="currentColor"
            />
            {segments.map((segment) => (
              <circle
                key={segment.key}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${segment.dash} ${circumference - segment.dash}`}
                strokeDashoffset={-segment.offset}
              >
                <title>
                  {`${segment.label}: ${formatCurrency(segment.budget, currency)} (${segment.percent.toFixed(1)}%)`}
                </title>
              </circle>
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total Budget</span>
            <span className="text-base font-black text-slate-900 dark:text-white tabular-nums">
              {formatCompactCurrency(total, currency)}
            </span>
          </div>
        </div>

        <ul className="flex-1 min-w-0 space-y-2.5">
          {items.map((row) => {
            const percent = total > 0 ? (row.budget / total) * 100 : 0;
            return (
              <li key={row.key} className="flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: row.color }}
                />
                <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {row.label}
                </span>
                <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400 w-12 text-right">
                  {percent.toFixed(1)}%
                </span>
                <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white w-24 text-right">
                  {formatCompactCurrency(row.budget, currency)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {total <= 0 && (
        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          No category allocations recorded yet. Use Adjust Budget to allocate funds.
        </p>
      )}
    </div>
  );
}
