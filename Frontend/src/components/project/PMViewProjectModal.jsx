import React from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import ProjectViewModalShell, {
  EngineersList,
  ProjectMetaRow,
  ProjectProgressBar,
} from "./ProjectViewModalShell.jsx";

function HealthPill({ ok, okLabel, badLabel }) {
  const tone = ok
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60"
    : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border-rose-200 dark:border-rose-900/60";
  const Icon = ok ? CheckCircle2 : AlertTriangle;

  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${tone}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{ok ? okLabel : badLabel}</span>
    </span>
  );
}

export default function PMViewProjectModal({ isOpen, onClose, project, loading = false }) {
  const p = project || {};
  const completion = p.completionPercent ?? p.completionPercentage ?? 0;
  const isDelayed =
    p.scheduleStatus === "Delayed" ||
    p.status === "DELAYED" ||
    (p.endDate && new Date(p.endDate) < new Date() && p.status !== "COMPLETED");
  const isOverBudget =
    p.budgetStatus === "Over Budget" ||
    (p.actualExpenditure && p.plannedBudget && Number(p.actualExpenditure) > Number(p.plannedBudget));
  const engineers = p.siteEngineers || (p.siteEngineer ? [p.siteEngineer] : []);

  return (
    <ProjectViewModalShell isOpen={isOpen} onClose={onClose} project={p} loading={loading}>
      <div>
        <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
          Project Information
        </h4>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
          <ProjectMetaRow project={p} />
        </div>
      </div>

      <div>
        <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
          Project Performance
        </h4>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Schedule Status</span>
              <HealthPill ok={!isDelayed} okLabel="On Track" badLabel="Delayed" />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Budget Status</span>
              <HealthPill ok={!isOverBudget} okLabel="Within Budget" badLabel="Over Budget" />
            </div>
          </div>
          <ProjectProgressBar completion={completion} isDelayed={isDelayed} />
        </div>
      </div>

      <EngineersList
        engineers={engineers}
        emptyMessage="No Site Engineers currently assigned to this project."
      />
    </ProjectViewModalShell>
  );
}
