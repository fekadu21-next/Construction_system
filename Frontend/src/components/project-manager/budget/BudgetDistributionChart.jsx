import { PieChart } from "lucide-react";
import { formatCompactCurrency, formatCurrency, getCategoryMeta } from "./budgetUtils.js";

function emptyState(isDark) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-14 rounded-xl border border-dashed ${
        isDark ? "border-slate-700" : "border-slate-200"
      }`}
    >
      <PieChart className="w-6 h-6 text-slate-400 mb-2" />
      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No expenses to distribute</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
        The distribution chart fills in once this project has approved expenses.
      </p>
    </div>
  );
}

export default function BudgetDistributionChart({ categories = [], currency = "ETB", isDark }) {
  const items = categories
    .filter((row) => Number(row.actual || 0) > 0)
    .sort((a, b) => Number(b.actual) - Number(a.actual));

  const total = items.reduce((sum, row) => sum + Number(row.actual || 0), 0);
  if (items.length === 0 || total <= 0) return emptyState(isDark);

  const radius = 60;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  const segments = items.map((row, index) => {
    const value = Number(row.actual || 0);
    const spentBefore = items
      .slice(0, index)
      .reduce((sum, previous) => sum + Number(previous.actual || 0), 0);
    const fraction = value / total;
    return {
      ...row,
      dash: fraction * circumference,
      offset: (spentBefore / total) * circumference,
      percent: fraction * 100,
      meta: getCategoryMeta(row.key),
    };
  });

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <PieChart className="w-4 h-4 text-blue-500" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Expense Distribution</h2>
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
                stroke={segment.meta.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${segment.dash} ${circumference - segment.dash}`}
                strokeDashoffset={-segment.offset}
              >
                <title>
                  {`${segment.category}: ${formatCurrency(segment.actual, currency)} (${segment.percent.toFixed(1)}%)`}
                </title>
              </circle>
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total spent</span>
            <span className="text-base font-black text-slate-900 dark:text-white tabular-nums">
              {formatCompactCurrency(total, currency)}
            </span>
          </div>
        </div>

        <ul className="flex-1 min-w-0 space-y-2.5">
          {segments.map((segment) => (
            <li key={segment.key} className="flex items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: segment.meta.color }}
              />
              <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                {segment.category}
              </span>
              <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400 w-12 text-right">
                {segment.percent.toFixed(1)}%
              </span>
              <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white w-24 text-right">
                {formatCompactCurrency(segment.actual, currency)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
