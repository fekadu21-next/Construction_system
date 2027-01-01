import { Link } from "react-router-dom";
import { Building2, Eye, Flag, Link as LinkIcon, MapPin, UserPlus } from "lucide-react";
import { formatCurrency, formatDate } from "../../../utils/pmHelpers.js";
import { StatusBadge, StatusActionButton, EngineerList } from "./ProjectsTable.jsx";

export default function ProjectsGrid({
  projects = [],
  onView,
  onRequestEngineer,
  onToggleHold,
  updatingProjectId = null,
  onResetFilters,
  isDark,
}) {
  if (projects.length === 0) {
    return (
      <div
        className={`p-12 text-center rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
        } text-slate-500`}
      >
        <Building2 className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-70" />
        <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-2">No projects match your criteria</p>
        <p className="text-xs text-slate-400 mt-1">Try a different status filter or search keyword.</p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-3 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-teal-600 hover:from-teal-500 hover:to-teal-500 text-white text-xs font-bold shadow-sm"
        >
          Show All Projects
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-3">
        {projects.map((project) => {
          const utilization =
            project.plannedBudget > 0
              ? Math.round((project.actualExpenditure / project.plannedBudget) * 100)
              : 0;
          const completion = project.completionPercent ?? project.completionPercentage ?? 0;
          const milestonesCompleted = project.milestonesCompleted ?? 0;
          const milestonesTotal = project.milestonesTotal ?? project.milestones?.length ?? 0;

          return (
            <div
              key={project.id}
              className="flex flex-col rounded-xl border p-3.5 transition-colors hover:border-teal-400/60 dark:hover:border-cyan-500/60 group"
              style={{
                borderColor: isDark ? "rgba(148, 163, 184, 0.15)" : "rgba(226, 232, 240, 0.6)",
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap"
                >
                  {project.projectCode}
                </span>
                <button
                  type="button"
                  onClick={() => onView(project)}
                  title="View details"
                  className="p-1.5 rounded-lg border border-transparent text-slate-400 hover:text-teal-600 dark:hover:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onView(project)}
                className="flex flex-col gap-1 text-left w-full"
              >
                <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2 group-hover:text-teal-600 dark:group-hover:text-cyan-400 transition-colors">
                  {project.projectName}
                </h3>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="line-clamp-1 max-w-[150px]">{project.location}</span>
                </div>
              </button>

              <EngineerList project={project} />

              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/50">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {formatDate(project.startDate, { month: "short", day: "numeric", year: "numeric" })}
                  to{" "}
                  <span className="text-slate-500 dark:text-slate-400 font-normal">
                    {formatDate(project.expectedEndDate || project.endDate)}
                  </span>
                </p>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-900 dark:text-white">{completion}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      completion === 100
                        ? "bg-purple-600"
                        : completion > 60
                        ? "bg-gradient-to-r from-teal-600 to-emerald-500"
                        : "bg-gradient-to-r from-teal-600 to-teal-600"
                    }`}
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>

              <div className="mt-2 flex items-start justify-between gap-2 flex-wrap">
                <div className="flex flex-col items-start gap-1.5">
                  <StatusBadge status={project.status} scheduleStatus={project.scheduleStatus} />
                  <StatusActionButton
                    project={project}
                    onToggleHold={onToggleHold}
                    updating={updatingProjectId === project.id}
                  />
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                  <Flag className="w-3 h-3 text-teal-600 dark:text-cyan-400" />
                  <span>
                    {milestonesCompleted}/{milestonesTotal}
                  </span>
                  <span className="text-slate-400 font-semibold">milestones</span>
                </span>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">Planned Budget</p>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {formatCurrency(project.plannedBudget)}
                  </span>
                </div>
                <div className="min-w-0 text-right">
                  <p className="text-[10px] text-slate-400">Expenditure</p>
                  <span className="text-xs font-bold text-teal-600 dark:text-teal-400 block">
                    {formatCurrency(project.actualExpenditure)}
                  </span>
                  <p className="text-[9px] text-slate-400">{utilization}% utilized</p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/50 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onView(project)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border border-teal-500/30 text-teal-600 dark:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] font-bold transition-all whitespace-nowrap"
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>View</span>
                </button>
                <Link
                  to={`/project-manager/schedule?projectId=${project.id}`}
                  title="View project milestones and phases"
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 hover:bg-amber-200 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950 text-[11px] font-bold transition-all whitespace-nowrap"
                >
                  <Flag className="w-3 h-3" />
                  <span>Phases</span>
                </Link>
                <button
                  type="button"
                  onClick={() => onRequestEngineer(project)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-teal-600 hover:from-teal-500 hover:to-teal-500 text-white text-[11px] font-bold shadow-sm transition-all whitespace-nowrap"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Request</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
