import React from "react";
import { useNavigate } from "react-router-dom";
import { Building2, FolderKanban, AlertCircle } from "lucide-react";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";

export function ProjectSelector({ className = "", label = "Project" }) {
  const { projects, selectedProjectId, selectProject, loadingProjects } = useProjectContext();

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && (
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {label}:
        </span>
      )}
      <select
        value={selectedProjectId || ""}
        onChange={(e) => selectProject(e.target.value)}
        disabled={loadingProjects}
        aria-label="Select active project"
        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 min-w-[210px]"
      >
        <option value="">-- Select Active Project --</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.projectCode ? `[${p.projectCode}] ` : ""}
            {p.projectName}
          </option>
        ))}
      </select>
    </div>
  );
}

export function NoProjectSelected({
  role = "pm",
  title = "Select an Active Project",
  description = "You must select an assigned project before viewing or performing actions in this module.",
}) {
  const navigate = useNavigate();
  const { projects, selectedProjectId, selectProject, loadingProjects } = useProjectContext();
  const myProjectsPath = role === "se" ? "/site-engineer/projects" : "/project-manager/projects";

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-xs max-w-xl mx-auto my-6">
      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
        <Building2 className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">{title}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">{description}</p>

      {loadingProjects ? (
        <p className="text-xs text-slate-400">Loading your assigned projects...</p>
      ) : projects.length > 0 ? (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <select
            value={selectedProjectId || ""}
            onChange={(e) => selectProject(e.target.value)}
            className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="">-- Choose an assigned project --</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode ? `[${p.projectCode}] ` : ""}
                {p.projectName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => navigate(myProjectsPath)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            <FolderKanban className="w-4 h-4" />
            Go to My Projects
          </button>
        </div>
      ) : (
        <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-xs font-semibold border border-amber-200 dark:border-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          No projects are currently assigned to your account. Contact the General Manager.
        </div>
      )}
    </div>
  );
}
