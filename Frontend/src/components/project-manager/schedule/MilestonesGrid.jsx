import {
  AlertTriangle,
  ClipboardList,
  Eye,
  Flag,
  Pencil,
  Trash2,
  User,
} from "lucide-react";
import {
  Badge,
  MILESTONE_STATUS_STYLES,
  formatDate,
  label,
} from "../../schedule/scheduleUi.jsx";

export default function MilestonesGrid({
  milestones = [],
  isDark,
  onView,
  onEdit,
  onDelete,
  onViewActivities,
}) {
  if (milestones.length === 0) {
    return (
      <div
        className={`p-12 text-center rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
        } text-slate-500`}
      >
        <Flag className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-70" />
        <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-2">No milestones match your criteria</p>
        <p className="text-xs text-slate-400 mt-1">Try a different project, status filter, or search keyword.</p>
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
        {milestones.map((milestone) => {
          const completed = milestone.completedActivitiesCount ?? 0;
          const total = milestone.activitiesCount ?? 0;
          const progress = milestone.progressPercent ?? 0;
          const statusStyle = MILESTONE_STATUS_STYLES[milestone.status] || "";
          const isOverdue = milestone.isOverdue && milestone.status !== "BEHIND_SCHEDULE";

          return (
            <div
              key={milestone.id}
              className="flex flex-col rounded-xl border p-3.5 transition-colors hover:border-teal-400/60 dark:hover:border-cyan-500/60 group"
              style={{
                borderColor: isDark ? "rgba(148, 163, 184, 0.15)" : "rgba(226, 232, 240, 0.6)",
              }}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <p className="font-bold text-slate-900 dark:text-white text-sm line-clamp-2 group-hover:text-teal-600 dark:group-hover:text-cyan-400 transition-colors">
                  {milestone.milestoneName}
                </p>
                <button
                  type="button"
                  onClick={() => onView(milestone)}
                  title="View milestone details"
                  className="p-1.5 rounded-lg border border-transparent text-slate-400 hover:text-teal-600 dark:hover:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>

              {milestone.description ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mb-2.5">
                  {milestone.description}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400 italic mb-2.5">No description</p>
              )}

              <div className="flex items-center gap-2 mb-2.5">
                <span
                  className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap"
                >
                  {milestone.project?.projectCode || "â€”"}
                </span>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 line-clamp-1 max-w-[150px]">
                  {milestone.project?.projectName || "Unknown project"}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
                <span className="text-slate-500">Timeline</span>
                <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap max-w-[160px]">
                  {formatDate(milestone.plannedStartDate)} to {formatDate(milestone.dueDate)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
                <span className="text-slate-500">Activities</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {completed}/{total} completed
                </span>
              </div>

              <div className="mb-2">
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-900 dark:text-white">{progress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      milestone.status === "COMPLETED"
                        ? "bg-emerald-600"
                        : milestone.status === "BEHIND_SCHEDULE" || milestone.isOverdue
                        ? "bg-rose-600"
                        : "bg-teal-600"
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 mb-2">
                <Badge className={statusStyle}>{label(milestone.status)}</Badge>
                {isOverdue && (
                  <Badge className="bg-rose-600 text-white border-rose-600">Overdue</Badge>
                )}
              </div>

              <div className="flex items-center gap-2 mb-2.5 text-xs">
                <span className="text-slate-500">Owner</span>
                {milestone.assignedEngineer?.fullName ? (
                  <div className="flex items-center gap-1.5 text-slate-900 dark:text-white font-semibold">
                    <User className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate max-w-[140px]">{milestone.assignedEngineer.fullName}</span>
                  </div>
                ) : (
                  <span className="text-slate-400 italic">Unassigned</span>
                )}
              </div>

              {isOverdue && (
                <div className="flex items-center gap-1 mb-2 text-[10px] font-bold text-rose-500">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Overdue</span>
                </div>
              )}

              <div className="mt-auto flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/50">
                <button
                  type="button"
                  onClick={() => onViewActivities(milestone)}
                  title="Open activities for this milestone"
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-300 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950 text-[11px] font-bold transition-all whitespace-nowrap"
                >
                  <ClipboardList className="w-3 h-3" />
                  <span>Activities</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(milestone)}
                  title="Edit milestone"
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-teal-500/30 text-teal-600 dark:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] font-bold transition-all"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(milestone)}
                  title="Delete milestone"
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
