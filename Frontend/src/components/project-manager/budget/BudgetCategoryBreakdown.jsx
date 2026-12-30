import { Layers, Lock } from "lucide-react";
import {
  formatCurrency,
  getCategoryMeta,
  getUtilizationTone,
  formatNumber,
} from "./budgetUtils.js";

function ProgressBar({ value }) {
  const utilization = Number(value || 0);
  const tone = getUtilizationTone(utilization);
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{
            width: `${Math.min(100, Math.max(0, utilization))}%`,
            minWidth: utilization > 0 ? "4px" : "0px",
          }}
        />
      </div>
      <span className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded ${tone.className}`}>
        {utilization.toFixed(1)}%
      </span>
    </div>
  );
}

export default function BudgetCategoryBreakdown({ categories = [], summary = {}, currency = "ETB", isDark }) {
  const totalBudget = Number(summary.totalBudget || 0);
  const totalPlanned = categories
    .filter((row) => row.key !== "CONTINGENCY")
    .reduce((sum, row) => sum + Number(row.plannedCost || 0), 0);
  const totalActual = categories
    .filter((row) => row.key !== "CONTINGENCY")
    .reduce((sum, row) => sum + Number(row.actualExpense || 0), 0);
  const totalRemaining = totalBudget - totalActual;
  const totalUtilization = totalBudget > 0 ? (totalActual / totalBudget) * 100 : 0;

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-teal-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Category Breakdown</h2>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <Lock className="w-3 h-3" />
          <span>Material, Equipment &amp; Workforce update automatically</span>
        </div>
      </div>

      <div className="overflow-x-auto [scrollbar-width:thin]">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead
            className={`text-[10px] font-bold uppercase tracking-wider ${
              isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
            }`}
          >
            <tr>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3 text-right">Budget</th>
              <th className="px-5 py-3 text-right">Planned Cost</th>
              <th className="px-5 py-3 text-right">Actual Expense</th>
              <th className="px-5 py-3 text-right">Remaining</th>
              <th className="px-5 py-3">Utilization</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((row) => {
              const meta = getCategoryMeta(row.key);
              const isContingency = row.key === "CONTINGENCY";
              const remaining = Number(row.remaining ?? Number(row.budget || 0) - Number(row.actualExpense || 0));
              return (
                <tr
                  key={row.key}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color || meta.color }}
                      />
                      <div>
                        <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                          {row.category || meta.label}
                        </span>
                        <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          {isContingency
                            ? "Reserved fund Â· not an expense"
                            : row.isAutomaticPlanned
                            ? "Auto-synced from module"
                            : "Manual entries"}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                    {formatCurrency(row.budget, currency)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {isContingency || row.plannedCost === null || row.plannedCost === undefined
                      ? "â€”"
                      : formatCurrency(row.plannedCost, currency)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {isContingency || row.actualExpense === null || row.actualExpense === undefined
                      ? "â€”"
                      : formatCurrency(row.actualExpense, currency)}
                  </td>
                  <td
                    className={`px-5 py-3.5 text-right text-xs font-bold tabular-nums whitespace-nowrap ${
                      isContingency
                        ? "text-slate-500 dark:text-slate-400"
                        : remaining < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {isContingency
                      ? formatNumber(row.budget)
                      : formatCurrency(remaining, currency)}
                  </td>
                  <td className="px-5 py-3.5">
                    {isContingency ? (
                      <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300">
                        Reserved
                      </span>
                    ) : (
                      <ProgressBar value={row.utilizationPercentage ?? row.utilization} />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr
              className={`font-bold ${
                isDark ? "bg-slate-900/70 text-slate-100" : "bg-slate-50 text-slate-900"
              }`}
            >
              <td className="px-5 py-3.5 text-xs uppercase tracking-wider">Total</td>
              <td className="px-5 py-3.5 text-right text-xs tabular-nums whitespace-nowrap">
                {formatCurrency(totalBudget, currency)}
              </td>
              <td className="px-5 py-3.5 text-right text-xs tabular-nums whitespace-nowrap">
                {formatCurrency(totalPlanned, currency)}
              </td>
              <td className="px-5 py-3.5 text-right text-xs tabular-nums whitespace-nowrap">
                {formatCurrency(totalActual, currency)}
              </td>
              <td
                className={`px-5 py-3.5 text-right text-xs tabular-nums whitespace-nowrap ${
                  totalRemaining < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {formatCurrency(totalRemaining, currency)}
              </td>
              <td className="px-5 py-3.5">
                <ProgressBar value={totalUtilization} />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
