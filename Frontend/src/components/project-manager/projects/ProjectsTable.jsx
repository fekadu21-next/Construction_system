import { Building2, Crown, Eye, MapPin, UserPlus } from "lucide-react";
import { formatCurrency, formatDate, getProjectSiteEngineers } from "../../../utils/pmHelpers.js";

const STATUS_STYLES = {
  PLANNED: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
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

export function EngineerList({ project }) {
  const engineers = getProjectSiteEngineers(project);

  if (engineers.length === 0) {
    return <span className="text-xs text-slate-400 italic">Unassigned</span>;
  }

  return (
    <div className="space-y-1.5 min-w-[170px]">
      {engineers.map((eng) => (
        <div key={eng.id || eng.email || eng.fullName} className="flex items-center gap-2">
          <div
            className={`w-7 h-7 rounded-full text-white font-bold text-[10px] flex items-center justify-center shrink-0 ${
              eng.isLead
                ? "bg-gradient-to-tr from-amber-500 to-orange-600"
                : "bg-gradient-to-tr from-blue-600 to-indigo-600"
            }`}
          >
            {eng.avatar}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate max-w-[160px]">
              {eng.fullName}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              {eng.isLead ? (
                <>
                  <Crown className="w-3 h-3 text-amber-500" />
                  <span className="font-semibold text-amber-600 dark:text-amber-400">Lead Site Engineer</span>
                </>
              ) : (
                <span>{eng.specialty || eng.role || "Site Engineer"}</span>
              )}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ProjectsTable({ projects = [], onView, onRequestEngineer, onResetFilters, isDark }) {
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
          className="mt-3 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-sm"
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
        <table className="w-full text-left text-sm min-w-[1180px]">
          <thead
            className={`text-[11px] font-bold uppercase tracking-wider ${
              isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
            } border-b border-slate-200 dark:border-slate-800`}
          >
            <tr>
              <th className="px-4 py-3.5">Code</th>
              <th className="px-4 py-3.5">Project Name</th>
              <th className="px-4 py-3.5">Location</th>
              <th className="px-4 py-3.5">Assigned Site Engineers</th>
              <th className="px-4 py-3.5">Timeline</th>
              <th className="px-4 py-3.5">Progress</th>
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
                      className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-cyan-400 transition-colors text-left max-w-[220px]"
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
                            ? "bg-gradient-to-r from-blue-600 to-emerald-500"
                            : "bg-gradient-to-r from-blue-600 to-indigo-600"
                        }`}
                        style={{ width: `${completion}%` }}
                      />
                    </div>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <StatusBadge status={project.status} scheduleStatus={project.scheduleStatus} />
                  </td>

                  <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {formatCurrency(project.plannedBudget)}
                    </span>
                  </td>

                  <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(project.actualExpenditure)}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{utilization}% utilized</p>
                  </td>

                  <td className="px-4 py-4 align-top text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onView(project)}
                        title="View details"
                        className="px-2.5 py-1.5 rounded-xl border border-blue-500/30 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[11px] font-bold transition-all inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestEngineer(project)}
                        title="Request additional Site Engineer"
                        className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-[11px] font-bold shadow-sm transition-all inline-flex items-center gap-1"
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
