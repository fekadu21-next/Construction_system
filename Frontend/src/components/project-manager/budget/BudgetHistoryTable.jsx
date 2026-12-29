import { History } from "lucide-react";
import { formatCurrency, formatDateTime } from "./budgetUtils.js";

const ACTION_TONES = {
  INITIAL_BUDGET: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  INCREASE: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  DECREASE: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  REALLOCATE: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  CONTINGENCY_TRANSFER: "bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300",
  LEGACY_ALLOCATION: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  BUDGET_ADJUSTMENT: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export default function BudgetHistoryTable({ history = [], currency = "ETB", isDark }) {
  return (
    <div
      className={`rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-violet-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Budget History</h2>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {history.length} {history.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {history.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-12 px-4">
          <History className="w-6 h-6 text-slate-400 mb-2" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No budget history yet</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
            Initial budget setup, adjustments, reallocations and contingency transfers will be logged here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto [scrollbar-width:thin]">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead
              className={`sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider ${
                isDark ? "bg-slate-900/95 text-slate-400" : "bg-slate-50 text-slate-500"
              }`}
            >
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Previous Amount</th>
                <th className="px-4 py-3 text-right">New Amount</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Updated By</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((entry) => (
                <tr
                  key={entry.id}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ACTION_TONES[entry.action] || ACTION_TONES.BUDGET_ADJUSTMENT
                      }`}
                    >
                      {entry.actionLabel || entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {entry.category || "Overall Budget"}
                    {entry.amountMoved !== null && entry.amountMoved !== undefined && (
                      <span className="block text-[10px] font-medium text-slate-400">
                        {formatCurrency(entry.amountMoved, currency)} moved
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(entry.previousAmount, currency)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(entry.newAmount, currency)}
                  </td>
                  <td className="px-4 py-3 max-w-[240px]">
                    <span
                      className="block truncate text-xs text-slate-600 dark:text-slate-300"
                      title={entry.reason || ""}
                    >
                      {entry.reason || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {entry.updatedByName || "Project Manager"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                    {formatDateTime(entry.date)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
