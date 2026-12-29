import { BarChart3 } from "lucide-react";
import { formatCompactCurrency, formatCurrency, getCategoryMeta } from "./budgetUtils.js";

const SHORT_LABELS = {
  MATERIAL: "Material",
  EQUIPMENT: "Equipment",
  WORKFORCE: "Workforce",
  OTHER: "Other",
  CONTINGENCY: "Contingency",
};

export default function BudgetCategoryChart({ categories = [], currency = "ETB", isDark }) {
  const rows = categories.filter((row) => row.key !== "CONTINGENCY");
  const hasAnyValue = rows.some(
    (row) =>
      Number(row.budget || 0) > 0 ||
      Number(row.plannedCost || 0) > 0 ||
      Number(row.actualExpense || 0) > 0
  );

  if (rows.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center py-14 rounded-xl border border-dashed ${
          isDark ? "border-slate-700" : "border-slate-200"
        }`}
      >
        <BarChart3 className="w-6 h-6 text-slate-400 mb-2" />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No cost data yet</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
          Allocated, actual, and remaining costs will appear once category budgets and expenses exist.
        </p>
      </div>
    );
  }

  const maxValue = Math.max(
    1,
    ...rows.flatMap((row) => {
      const allocated = Number(row.budget || row.plannedCost || 0);
      const actual = Number(row.actualExpense || 0);
      const remaining = Math.max(0, Number(row.remaining ?? allocated - actual));
      return [allocated, actual, remaining];
    })
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Allocated, Actual &amp; Remaining by Category
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap justify-end">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
            Allocated
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-violet-600" />
            Actual
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            Remaining
          </span>
          <span className="text-slate-400 dark:text-slate-500">({currency})</span>
        </div>
      </div>

      {!hasAnyValue ? (
        <div
          className={`flex flex-col items-center justify-center text-center py-10 rounded-xl border border-dashed ${
            isDark ? "border-slate-700" : "border-slate-200"
          }`}
        >
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            No allocated or actual costs recorded yet. Category costs appear automatically from Material, Equipment and Workforce modules.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
          <div className="flex items-end gap-4 sm:gap-7 min-w-[520px] h-60 px-1">
            {rows.map((row) => {
              const meta = getCategoryMeta(row.key);
              const allocated = Number(row.budget || row.plannedCost || 0);
              const actual = Number(row.actualExpense || 0);
              const remaining = Math.max(0, Number(row.remaining ?? allocated - actual));
              const allocatedPct = (allocated / maxValue) * 100;
              const actualPct = (actual / maxValue) * 100;
              const remainingPct = (remaining / maxValue) * 100;
              return (
                <div key={row.key} className="flex-1 min-w-[78px] flex flex-col items-center justify-end h-full">
                  <div className="flex items-end justify-center gap-1 w-full h-48">
                    <div className="flex flex-col items-center justify-end h-full w-1/3 max-w-[26px]">
                      {allocated > 0 && (
                        <span className="text-[9px] font-bold text-blue-500 dark:text-blue-300 mb-1 tabular-nums whitespace-nowrap">
                          {formatCompactCurrency(allocated, currency)}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t-md bg-blue-500 transition-all duration-300"
                        style={{ height: `${Math.max(allocatedPct, allocated > 0 ? 3 : 0)}%` }}
                        title={`${row.category} allocated: ${formatCurrency(allocated, currency)}`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-1/3 max-w-[26px]">
                      {actual > 0 && (
                        <span className="text-[9px] font-bold text-violet-600 dark:text-violet-300 mb-1 tabular-nums whitespace-nowrap">
                          {formatCompactCurrency(actual, currency)}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t-md transition-all duration-300"
                        style={{
                          height: `${Math.max(actualPct, actual > 0 ? 3 : 0)}%`,
                          backgroundColor: meta.color,
                        }}
                        title={`${row.category} actual: ${formatCurrency(actual, currency)}`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-1/3 max-w-[26px]">
                      {remaining > 0 && (
                        <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-300 mb-1 tabular-nums whitespace-nowrap">
                          {formatCompactCurrency(remaining, currency)}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t-md bg-emerald-500 transition-all duration-300"
                        style={{ height: `${Math.max(remainingPct, remaining > 0 ? 3 : 0)}%` }}
                        title={`${row.category} remaining: ${formatCurrency(remaining, currency)}`}
                      />
                    </div>
                  </div>
                  <span className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 text-center leading-tight">
                    {SHORT_LABELS[row.key] || row.category}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
