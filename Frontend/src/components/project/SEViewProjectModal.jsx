import React from "react";
import { Link } from "react-router-dom";
import { CheckSquare, ArrowRight } from "lucide-react";
import ProjectViewModalShell, {
  EngineersList,
  PersonAvatar,
  ProjectMetaRow,
  ProjectProgressBar,
} from "./ProjectViewModalShell.jsx";

export default function SEViewProjectModal({ isOpen, onClose, project, loading = false }) {
  const p = project || {};
  const completion = p.completionPercent ?? p.completionPercentage ?? 0;
  const pm = p.projectManager;
  const engineers = p.siteEngineers || (p.siteEngineer ? [p.siteEngineer] : []);
  const myTasksCount = p.myTasksCount ?? p.tasks?.length ?? 0;

  return (
    <ProjectViewModalShell
      isOpen={isOpen}
      onClose={onClose}
      project={p}
      loading={loading}
      fallbackTitle="Project Site Details"
      loadingMessage="Loading project site details..."
    >
      <div>
        <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
          Project Information
        </h4>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <ProjectMetaRow project={p} />
          <ProjectProgressBar completion={completion} label="Overall Project Progress" />
        </div>
      </div>

      <div>
        <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
          Project Manager
        </h4>
        {pm ? (
          <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
            <PersonAvatar person={pm} fallback="PM" tone="indigo" />
            <div className="min-w-0">
              <div className="font-bold text-slate-900 dark:text-white truncate">{pm.fullName}</div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {pm.email && <span className="truncate">{pm.email}</span>}
                {pm.phone && pm.phone !== "—" && <span>{pm.phone}</span>}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-slate-500">
            No Project Manager assigned.
          </div>
        )}
      </div>

      <EngineersList engineers={engineers} />

      <div>
        <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
          My Work on This Project
        </h4>
        <div className="p-3.5 rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-600 text-white shadow-xs">
              <CheckSquare className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white block">{myTasksCount} Tasks Assigned to You</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Track progress, blockers & field sign-offs
              </span>
            </div>
          </div>

          <Link
            to={`/site-engineer/tasks?projectId=${p.id}`}
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors shadow-xs"
          >
            <span>Go to My Tasks</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </ProjectViewModalShell>
  );
}
