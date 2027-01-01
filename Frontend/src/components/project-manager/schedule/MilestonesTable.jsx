import { ClipboardList, Eye, Flag, Pencil, Trash2, User } from "lucide-react";
import {
  Badge,
  MILESTONE_STATUS_STYLES,
  ProgressBar,
  formatDate,
  label,
} from "../../schedule/scheduleUi.jsx";

export default function MilestonesTable({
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
      <div className="overflow-x-auto [scrollbar-width:thin]">
        <table className="w-full text-left text-sm min-w-[1100px]">
          <thead
            className={`text-[11px] font-bold uppercase tracking-wider ${
              isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
            } border-b border-slate-200 dark:border-slate-800`}
          >
            <tr>
              <th className="px-4 py-3.5">Milestone</th>
              <th className="px-4 py-3.5">Project</th>
              <th className="px-4 py-3.5">Timeline</th>
              <th className="px-4 py-3.5">Activities</th>
              <th className="px-4 py-3.5">Progress</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Owner</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {milestones.map((milestone) => (
              <tr
                key={milestone.id}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="px-4 py-4 align-top max-w-[260px]">
                  <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{milestone.milestoneName}</p>
                  {milestone.description ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {milestone.description}
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic mt-1">No description</p>
                  )}
                </td>

                <td className="px-4 py-4 align-top max-w-[220px]">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {milestone.project?.projectCode || "â€”"}
                  </span>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1.5 truncate">
                    {milestone.project?.projectName || "Unknown project"}
                  </p>
                </td>

                <td className="px-4 py-4 align-top whitespace-nowrap">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {formatDate(milestone.plannedStartDate)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    to {formatDate(milestone.dueDate)}
                  </p>
                  {milestone.isOverdue && (
                    <p className="text-[10px] font-bold text-rose-500 mt-0.5">Overdue</p>
                  )}
                </td>

                <td className="px-4 py-4 align-top whitespace-nowrap">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {milestone.completedActivitiesCount ?? 0}/{milestone.activitiesCount ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">completed</p>
                </td>

                <td className="px-4 py-4 align-top min-w-[150px]">
                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                    <span className="text-slate-900 dark:text-white">{milestone.progressPercent ?? 0}%</span>
                  </div>
                  <ProgressBar
                    value={milestone.progressPercent}
                    tone={
                      milestone.status === "COMPLETED"
                        ? "emerald"
                        : milestone.status === "BEHIND_SCHEDULE" || milestone.isOverdue
                        ? "rose"
                        : "blue"
                    }
                  />
                </td>

                <td className="px-4 py-4 align-top">
                  <div className="flex flex-col items-start gap-1">
                    <Badge className={MILESTONE_STATUS_STYLES[milestone.status] || ""}>
                      {label(milestone.status)}
                    </Badge>
                    {milestone.isOverdue && milestone.status !== "BEHIND_SCHEDULE" && (
                      <Badge className="bg-rose-600 text-white border-rose-600">Overdue</Badge>
                    )}
                  </div>
                </td>

                <td className="px-4 py-4 align-top">
                  {milestone.assignedEngineer?.fullName ? (
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate max-w-[150px]">{milestone.assignedEngineer.fullName}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 italic">Unassigned</span>
                  )}
                </td>

                <td className="px-4 py-4 align-top text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onView(milestone)}
                      title="View milestone details"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewActivities(milestone)}
                      title="Open activities for this milestone"
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-300 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950 text-[11px] font-bold transition-all inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                      <span>Activities</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(milestone)}
                      title="Edit milestone"
                      className="p-1.5 rounded-lg text-teal-600 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(milestone)}
                      title="Delete milestone"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
