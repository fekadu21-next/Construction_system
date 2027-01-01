import { Link } from "react-router-dom";
import { Building2, Crown, Eye, Flag, MapPin, UserPlus } from "lucide-react";
import { formatCurrency, formatDate, getLeadSiteEngineer } from "../../../utils/pmHelpers.js";

const STATUS_STYLES = {
  PLANNED: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  IN_PROGRESS: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  ON_HOLD: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  COMPLETED: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
  DELAYED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  CANCELLED: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export function StatusBadge({ status, scheduleStatus }) {
  const label = status || "UNKNOWN";
  const style = STATUS_STYLES[label] || STATUS_STYLES.CANCELLED;
  return (
    <div className="space-y-1">
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${style}`}>
        {label.replace("_", " ")}
      </span>
      {scheduleStatus === "Delayed" && label !== "DELAYED" && (
        <p className="text-[10px] font-semibold text-rose-500">Schedule delayed</p>
      )}
    </div>
  );
}

export function StatusActionButton({ project, onToggleHold, updating = false }) {
  if (!onToggleHold || !project) return null;
  if (project.status === "COMPLETED" || project.status === "CANCELLED") return null;

  const isOnHold = project.status === "ON_HOLD";
  return (
    <button
      type="button"
      disabled={updating}
      onClick={() => onToggleHold(project)}
      title={isOnHold ? "Resume automatic status" : "Place project on hold"}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
        isOnHold
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
          : "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
      }`}
    >
      {updating ? "..." : isOnHold ? "Resume" : "Hold"}
    </button>
  );
}

export function EngineerList({ project }) {
  const lead = getLeadSiteEngineer(project);

  if (!lead) {
    return <span className="text-xs text-slate-400 italic">Unassigned</span>;
  }

  return (
    <div className="space-y-1.5 min-w-[170px]">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-full text-white font-bold text-[10px] flex items-center justify-center shrink-0 bg-gradient-to-tr from-amber-500 to-orange-600">
          {lead.avatar}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate max-w-[160px]">
            {lead.fullName}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Crown className="w-3 h-3 text-amber-500" />
            <span className="font-semibold text-amber-600 dark:text-amber-400">Lead Site Engineer</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ProjectsTable({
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
      <div className="overflow-x-auto [scrollbar-width:thin]">
        <table className="w-full text-left text-sm min-w-[1320px]">
          <thead
            className={`text-[11px] font-bold uppercase tracking-wider ${
              isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
            } border-b border-slate-200 dark:border-slate-800`}
          >
            <tr>
              <th className="px-4 py-3.5">Code</th>
              <th className="px-4 py-3.5">Project Name</th>
              <th className="px-4 py-3.5">Location</th>
              <th className="px-4 py-3.5">Lead Site Engineer</th>
              <th className="px-4 py-3.5">Timeline</th>
              <th className="px-4 py-3.5">Progress</th>
              <th className="px-4 py-3.5">Milestones</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Planned Budget</th>
              <th className="px-4 py-3.5 text-right">Actual Expenditure</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {projects.map((project) => {
              const utilization =
                project.plannedBudget > 0
                  ? Math.round((project.actualExpenditure / project.plannedBudget) * 100)
                  : 0;
              const completion = project.completionPercent ?? project.completionPercentage ?? 0;
              const milestonesCompleted = project.milestonesCompleted ?? 0;
              const milestonesTotal = project.milestonesTotal ?? project.milestones?.length ?? 0;

              return (
                <tr key={project.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-4 align-top">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      {project.projectCode}
                    </span>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <button
                      type="button"
                      onClick={() => onView(project)}
                      className="font-bold text-slate-900 dark:text-white hover:text-teal-600 dark:hover:text-cyan-400 transition-colors text-left max-w-[220px]"
                    >
                      {project.projectName}
                    </button>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <span className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1 max-w-[170px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{project.location}</span>
                    </span>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <EngineerList project={project} />
                  </td>

                  <td className="px-4 py-4 align-top whitespace-nowrap">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {formatDate(project.startDate, { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      to {formatDate(project.expectedEndDate || project.endDate)}
                    </p>
                  </td>

                  <td className="px-4 py-4 align-top min-w-[130px]">
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-slate-900 dark:text-white">{completion}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
                  </td>

                  <td className="px-4 py-4 align-top">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      <Flag className="w-3 h-3 text-teal-600 dark:text-cyan-400" />
                      <span>
                        {milestonesCompleted}/{milestonesTotal}
                      </span>
                    </span>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={project.status} scheduleStatus={project.scheduleStatus} />
                      <StatusActionButton
                        project={project}
                        onToggleHold={onToggleHold}
                        updating={updatingProjectId === project.id}
                      />
                    </div>
                  </td>

                  <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {formatCurrency(project.plannedBudget)}
                    </span>
                  </td>

                  <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                    <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                      {formatCurrency(project.actualExpenditure)}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{utilization}% utilized</p>
                  </td>

                  <td className="px-4 py-4 align-top text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onView(project)}
                        title="View details"
                        className="px-2.5 py-1.5 rounded-xl border border-teal-500/30 text-teal-600 dark:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] font-bold transition-all inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <Link
                        to={`/project-manager/schedule?projectId=${project.id}`}
                        title="View project milestones and phases"
                        className="px-2.5 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 hover:bg-amber-200 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950 text-[11px] font-bold transition-all inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>Phases</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => onRequestEngineer(project)}
                        title="Request additional Site Engineer"
                        className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-teal-600 hover:from-teal-500 hover:to-teal-500 text-white text-[11px] font-bold shadow-sm transition-all inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Request</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
