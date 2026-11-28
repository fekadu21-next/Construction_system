import React from "react";

const cardCls = "p-5 rounded-2xl border bg-white dark:bg-[#0d1c33] border-slate-200/80 dark:border-slate-800 shadow-xs";

export default function FinancialTab({ data }) {
  const summary = data?.summary;
  const currency = summary?.currency || "ETB";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Total Approved Budget</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {currency} {summary?.totalApprovedBudget?.toLocaleString() || "153,700,000"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Authorised project budgets</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Actual Expenditures</p>
          <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-1">
            {currency} {summary?.actualExpenses?.toLocaleString() || "11,770,000"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Recorded official expenses</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Remaining Budget</p>
          <p className="text-2xl font-black text-emerald-500 mt-1">
            {currency} {summary?.remainingBudget?.toLocaleString() || "141,930,000"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Available balance</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Budget Utilization</p>
          <p className="text-2xl font-black text-purple-500 mt-1">{summary?.budgetUtilization ?? 64}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Spend velocity</p>
        </div>
      </div>

      <div className={cardCls}>
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Project Financial Ledger & Utilization (Read-Only)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                <th className="pb-3">Project</th>
                <th className="pb-3 text-right">Approved Budget</th>
                <th className="pb-3 text-right">Actual Spent</th>
                <th className="pb-3 text-right">Remaining</th>
                <th className="pb-3 text-center">Utilization</th>
                <th className="pb-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {(data?.projectFinancials || []).map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 font-bold text-slate-900 dark:text-white">
                    {p.name}
                    <span className="block text-[10px] font-mono text-slate-400">{p.code}</span>
                  </td>
                  <td className="py-3 text-right text-slate-800 dark:text-slate-200">
                    {p.currency} {p.budget?.toLocaleString()}
                  </td>
                  <td className="py-3 text-right font-black text-blue-600 dark:text-cyan-400">
                    {p.currency} {p.spent?.toLocaleString()}
                  </td>
                  <td className="py-3 text-right font-semibold text-emerald-600">
                    {p.currency} {p.remaining?.toLocaleString()}
                  </td>
                  <td className="py-3 text-center">
                    <div className="w-24 mx-auto flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            p.utilizationRate > 100
                              ? "bg-rose-500"
                              : p.utilizationRate > 80
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                          }`}
                          style={{ width: `${Math.min(100, p.utilizationRate)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">{p.utilizationRate}%</span>
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        p.status === "Over Budget"
                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300 border-rose-200"
                          : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200"
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
