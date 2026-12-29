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
    (row) => Number(row.plannedCost || 0) > 0 || Number(row.actualExpense || 0) > 0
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
          Planned and actual costs will appear once department plans and confirmed costs exist.
        </p>
      </div>
    );
  }

  const maxValue = Math.max(
    1,
    ...rows.flatMap((row) => [Number(row.plannedCost || 0), Number(row.actualExpense || 0)])
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Planned vs Actual Cost by Category
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap justify-end">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-300 dark:bg-blue-400/70" />
            Planned Cost
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-violet-600" />
            Actual Cost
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
            No planned or actual costs recorded yet. Category costs appear automatically from Material, Equipment and Workforce modules.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
          <div className="flex items-end gap-4 sm:gap-7 min-w-[480px] h-60 px-1">
            {rows.map((row) => {
              const meta = getCategoryMeta(row.key);
              const planned = Number(row.plannedCost || 0);
              const actual = Number(row.actualExpense || 0);
              const plannedPct = (planned / maxValue) * 100;
              const actualPct = (actual / maxValue) * 100;
              return (
                <div key={row.key} className="flex-1 min-w-[64px] flex flex-col items-center justify-end h-full">
                  <div className="flex items-end justify-center gap-1.5 sm:gap-2 w-full h-48">
                    <div className="flex flex-col items-center justify-end h-full w-1/2 max-w-[34px]">
                      {planned > 0 && (
                        <span className="text-[9px] font-bold text-blue-500 dark:text-blue-300 mb-1 tabular-nums whitespace-nowrap">
                          {formatCompactCurrency(planned, currency)}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t-md bg-blue-300 dark:bg-blue-400/70 transition-all duration-300"
                        style={{ height: `${Math.max(plannedPct, planned > 0 ? 3 : 0)}%` }}
                        title={`${row.category} planned: ${formatCurrency(planned, currency)}`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-1/2 max-w-[34px]">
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
