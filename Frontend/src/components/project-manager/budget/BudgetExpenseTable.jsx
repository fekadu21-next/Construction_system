import { ReceiptText } from "lucide-react";
import { formatCurrency, formatDate, getApprovalBadge, getCategoryMeta } from "./budgetUtils.js";

export default function BudgetExpenseTable({ expenses = [], total = 0, currency = "ETB", isDark }) {
  return (
    <div
      className={`rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <ReceiptText className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Expense Records</h2>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {total} {total === 1 ? "record" : "records"}
        </span>
      </div>

      {expenses.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-14 px-4">
          <ReceiptText className="w-6 h-6 text-slate-400 mb-2" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No expenses recorded</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
            Expenses logged by HR, Procurement, Equipment and other department modules will appear here
            automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[480px] overflow-y-auto [scrollbar-width:thin]">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead
              className={`sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider ${
                isDark ? "bg-slate-900/95 text-slate-400" : "bg-slate-50 text-slate-500"
              }`}
            >
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Recorded By</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {expenses.map((expense) => {
                const meta = getCategoryMeta(expense.category);
                return (
                  <tr
                    key={expense.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-5 py-3 whitespace-nowrap text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {formatDate(expense.expenseDate)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-5 py-3 max-w-[280px]">
                      <span
                        className="block truncate text-xs text-slate-700 dark:text-slate-200"
                        title={expense.description || "—"}
                      >
                        {expense.description || "—"}
                      </span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {expense.referenceNumber || "—"}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                      {expense.recordedBy?.fullName || "System"}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-right text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(expense.amount, expense.currency || currency)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span
                        title={expense.paymentStatus ? `Payment: ${expense.paymentStatus}` : undefined}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${getApprovalBadge(
                          expense.approvalStatus
                        )}`}
                      >
                        {String(expense.approvalStatus || "APPROVED").replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
