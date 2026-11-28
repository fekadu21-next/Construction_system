import React from "react";

const cardCls = "p-5 rounded-2xl border bg-white dark:bg-[#0d1c33] border-slate-200/80 dark:border-slate-800 shadow-xs";

const FALLBACK_TRADES = [
  { trade: "Masons", count: 8, percentage: 32 },
  { trade: "Carpenters", count: 6, percentage: 24 },
  { trade: "Electricians", count: 4, percentage: 16 },
  { trade: "Plumbers", count: 3, percentage: 12 },
  { trade: "General Laborers", count: 4, percentage: 16 },
];

export default function WorkforceTab({ data }) {
  const summary = data?.summary;
  const trades = data?.tradeBreakdown?.length > 0 ? data.tradeBreakdown : FALLBACK_TRADES;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Total Workforce</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{summary?.totalWorkers ?? 28}</p>
          <p className="text-[11px] text-slate-500 mt-1">Across assigned projects</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Active On Site</p>
          <p className="text-2xl font-black text-emerald-500 mt-1">{summary?.activeWorkers ?? 24}</p>
          <p className="text-[11px] text-slate-500 mt-1">Present on duty today</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Task Completion Rate</p>
          <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-1">{summary?.taskCompletionRate ?? 85}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Workforce efficiency</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Workers on Leave</p>
          <p className="text-2xl font-black text-amber-500 mt-1">{summary?.workersOnLeave ?? 2}</p>
          <p className="text-[11px] text-slate-500 mt-1">Approved absences</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-5 ${cardCls}`}>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Workforce by Trade / Skill</h3>
          <div className="space-y-3">
            {trades.map((t) => (
              <div key={t.trade}>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-700 dark:text-slate-300">{t.trade}</span>
                  <span className="text-slate-900 dark:text-white">
                    {t.count} ({t.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${t.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`lg:col-span-7 ${cardCls}`}>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Worker Project Assignments</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-2.5">Code</th>
                  <th className="pb-2.5">Name</th>
                  <th className="pb-2.5">Trade</th>
                  <th className="pb-2.5">Project</th>
                  <th className="pb-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {(data?.workersList || []).map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5 font-mono text-slate-500">{w.code}</td>
                    <td className="py-2.5 font-bold text-slate-900 dark:text-white">{w.fullName}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">{w.trade}</td>
                    <td className="py-2.5 text-slate-500">{w.projectName}</td>
                    <td className="py-2.5 text-right">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {w.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
