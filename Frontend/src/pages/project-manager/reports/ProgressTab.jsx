import React from "react";
import { AlertTriangle } from "lucide-react";

const cardCls = "p-5 rounded-2xl border bg-white dark:bg-[#0d1c33] border-slate-200/80 dark:border-slate-800 shadow-xs";

export default function ProgressTab({ data }) {
  const overview = data?.overview;
  const variance = overview?.scheduleVariance ?? "-6%";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Planned Completion</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{overview?.plannedCompletion ?? 78}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Based on schedule duration</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Actual Completion</p>
          <p className="text-2xl font-black text-emerald-500 mt-1">{overview?.actualCompletion ?? 72}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Verified field progress</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Schedule Variance</p>
          <p className={`text-2xl font-black mt-1 ${variance.startsWith("+") ? "text-emerald-500" : "text-rose-500"}`}>
            {variance}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Actual vs Planned gap</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Overdue Activities</p>
          <p className="text-2xl font-black text-amber-500 mt-1">{overview?.overdueActivities ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">Requiring PM attention</p>
        </div>
      </div>

      <div className={cardCls}>
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Milestone Execution & Verification</h3>
          <p className="text-xs text-slate-500">Live milestones submitted by Site Engineers and PM verification status</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                <th className="pb-3">Milestone Name</th>
                <th className="pb-3">Project</th>
                <th className="pb-3">Site Engineer</th>
                <th className="pb-3">Due Date</th>
                <th className="pb-3 text-center">Progress</th>
                <th className="pb-3 text-center">Status</th>
                <th className="pb-3 text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {(data?.milestones || []).map((m) => (
                <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 font-bold text-slate-900 dark:text-white">{m.milestoneName}</td>
                  <td className="py-3.5 text-slate-600 dark:text-slate-300">{m.projectName}</td>
                  <td className="py-3.5 text-slate-600 dark:text-slate-300">{m.engineerName}</td>
                  <td className="py-3.5 text-slate-500">{new Date(m.dueDate).toLocaleDateString()}</td>
                  <td className="py-3.5 text-center">
                    <div className="w-24 mx-auto flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${m.progressPercent}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">{m.progressPercent}%</span>
                    </div>
                  </td>
                  <td className="py-3.5 text-center">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        m.status === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : m.status === "BEHIND_SCHEDULE"
                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
                          : "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-cyan-300"
                      }`}
                    >
                      {m.status?.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="py-3.5 text-right font-semibold text-slate-600 dark:text-slate-300">
                    {m.verificationStatus || "VERIFIED"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {(data?.delayedActivities || []).length > 0 && (
        <div className="p-5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/30 dark:bg-[#181223]">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">
              Delayed Critical Activities Requiring Remediation
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-rose-200/60 dark:border-rose-900/40 text-slate-400 font-semibold">
                  <th className="pb-2.5">Task Name</th>
                  <th className="pb-2.5">Project</th>
                  <th className="pb-2.5">Assigned To</th>
                  <th className="pb-2.5">Due Date</th>
                  <th className="pb-2.5 text-center">Days Overdue</th>
                  <th className="pb-2.5 text-right">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100 dark:divide-rose-950/40 font-medium">
                {data.delayedActivities.map((act) => (
                  <tr key={act.id}>
                    <td className="py-2.5 font-bold text-slate-900 dark:text-white">{act.taskName}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">{act.projectName}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">{act.assignedTo}</td>
                    <td className="py-2.5 text-rose-500 font-semibold">{new Date(act.dueDate).toLocaleDateString()}</td>
                    <td className="py-2.5 text-center font-black text-rose-600">{act.daysOverdue} days</td>
                    <td className="py-2.5 text-right font-bold text-amber-600">{act.priority}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
