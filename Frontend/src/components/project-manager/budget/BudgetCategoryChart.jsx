import { BarChart3 } from "lucide-react";
import { formatCompactCurrency, formatCurrency, getCategoryMeta } from "./budgetUtils.js";

const SHORT_LABELS = {
  LABOR: "Labor",
  MATERIALS: "Materials",
  EQUIPMENT: "Equipment",
  TRANSPORTATION: "Transport",
  FUEL: "Fuel",
  MAINTENANCE: "Maintenance",
  UTILITIES: "Utilities",
  OTHER: "Other",
};

function emptyState(isDark) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-14 rounded-xl border border-dashed ${
        isDark ? "border-slate-700" : "border-slate-200"
      }`}
    >
      <BarChart3 className="w-6 h-6 text-slate-400 mb-2" />
      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No category spending yet</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
        Category comparison will appear once expenses are recorded for this project.
      </p>
    </div>
  );
}

function getRemaining(row) {
  if (row.remaining !== undefined && row.remaining !== null) return Number(row.remaining);
  return Number(row.allocated || 0) - Number(row.actual || 0);
}

export default function BudgetCategoryChart({
  categories = [],
  currency = "ETB",
  hasCategoryAllocations = false,
  isDark,
}) {
  if (categories.length === 0) return emptyState(isDark);

  const maxValue = Math.max(
    1,
    ...categories.flatMap((row) => [
      Number(row.allocated || 0),
      Number(row.actual || 0),
      Math.abs(getRemaining(row)),
    ])
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Allocated, Actual & Remaining
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap justify-end">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
            Allocated
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
            Actual
          </span>
          {hasCategoryAllocations && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Remaining
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div className="flex items-end gap-4 sm:gap-6 min-w-[520px] h-56 px-1">
          {categories.map((row) => {
            const meta = getCategoryMeta(row.key);
            const remaining = getRemaining(row);
            const allocatedPct = (Number(row.allocated || 0) / maxValue) * 100;
            const actualPct = (Number(row.actual || 0) / maxValue) * 100;
            const remainingPct = (Math.abs(remaining) / maxValue) * 100;
            return (
              <div key={row.key} className="flex-1 min-w-[52px] flex flex-col items-center justify-end h-full">
                <div className="flex items-end justify-center gap-1 sm:gap-1.5 w-full h-44">
                  <div
                    className="w-3.5 sm:w-4 rounded-t-md bg-slate-300 dark:bg-slate-600 transition-all duration-300"
                    style={{ height: `${Math.max(allocatedPct, row.allocated > 0 ? 3 : 0)}%` }}
                    title={`${row.category} allocated: ${formatCurrency(row.allocated, currency)}`}
                  />
                  <div
                    className="w-3.5 sm:w-4 rounded-t-md transition-all duration-300"
                    style={{
                      height: `${Math.max(actualPct, row.actual > 0 ? 3 : 0)}%`,
                      backgroundColor: meta.color,
                    }}
                    title={`${row.category} actual: ${formatCurrency(row.actual, currency)}`}
                  />
                  {hasCategoryAllocations && (
                    <div
                      className={`w-3.5 sm:w-4 rounded-t-md transition-all duration-300 ${
                        remaining < 0 ? "bg-rose-500" : "bg-emerald-500"
                      }`}
                      style={{ height: `${Math.max(remainingPct, Math.abs(remaining) > 0 ? 3 : 0)}%` }}
                      title={
                        remaining < 0
                          ? `${row.category} over budget by ${formatCurrency(Math.abs(remaining), currency)}`
                          : `${row.category} remaining: ${formatCurrency(remaining, currency)}`
                      }
                    />
                  )}
                </div>
                <span className="mt-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 text-center leading-tight">
                  {SHORT_LABELS[row.key] || row.category}
                </span>
                <span
                  className={`text-[10px] font-bold tabular-nums ${
                    hasCategoryAllocations
                      ? remaining < 0
                        ? "text-rose-500"
                        : "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-400"
                  }`}
                >
                  {hasCategoryAllocations
                    ? `${remaining < 0 ? "-" : ""}${formatCompactCurrency(Math.abs(remaining), currency)}`
                    : formatCompactCurrency(row.actual, currency)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {!hasCategoryAllocations && (
        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          No category budget allocations recorded yet — use Allocate Budget to compare against actual spend.
        </p>
      )}
    </div>
  );
}
