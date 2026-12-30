import { Building2, CalendarClock } from "lucide-react";
import { formatCurrency, formatDate, getUtilizationTone } from "./budgetUtils.js";

function Stat({ label, value, tone = "" }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-0.5 text-sm font-black tabular-nums ${tone || "text-slate-900 dark:text-white"}`}>
        {value}
      </p>
    </div>
  );
}

export default function BudgetProjectSummary({ project, summary, isDark }) {
  const currency = summary?.currency || project?.currency || "ETB";
  const utilization = Number(summary?.utilizationPercentage || 0);
  const tone = getUtilizationTone(utilization);

  return (
    <div
      className={`p-5 sm:p-6 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {project?.name || "Project"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {project?.code ? `Code ${project.code}` : "No project code"}
              {project?.status ? ` Â· ${String(project.status).replaceAll("_", " ")}` : ""}
            </p>
          </div>
        </div>
        <span className={`self-start text-[11px] font-bold px-2.5 py-1 rounded-full ${tone.className}`}>
          {tone.label} Â· {utilization}%
        </span>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Budget used
          </span>
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
            {formatCurrency(summary?.actualExpenses, currency)} of {formatCurrency(summary?.totalBudget, currency)}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full ${tone.bar}`}
            style={{ width: `${Math.min(100, Math.max(2, utilization))}%` }}
          />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <Stat label="Total Budget" value={formatCurrency(summary?.totalBudget, currency)} />
        <Stat label="Total Allocated" value={formatCurrency(summary?.totalAllocated, currency)} />
        <Stat
          label="Actual Expenses"
          value={formatCurrency(summary?.actualExpenses, currency)}
          tone="text-rose-600 dark:text-rose-400"
        />
        <Stat
          label="Remaining"
          value={formatCurrency(summary?.remainingBudget, currency)}
          tone="text-emerald-600 dark:text-emerald-400"
        />
        <Stat label="Utilization" value={`${utilization}%`} />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Last Update</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
            {formatDate(summary?.lastBudgetUpdate || summary?.lastExpenseDate)}
          </p>
        </div>
      </div>
    </div>
  );
}
