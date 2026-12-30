import {
  CalendarDays,
  ClipboardList,
  Flag,
  Pencil,
  Trash2,
  User,
} from "lucide-react";
import {
  Badge,
  MILESTONE_STATUS_STYLES,
  Modal,
  ProgressBar,
  formatDate,
  label,
} from "../../schedule/scheduleUi.jsx";

function Detail({ caption, value }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{caption}</p>
      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">{value || "â€”"}</p>
    </div>
  );
}

export default function MilestoneDetailModal({
  milestone,
  isDark,
  onClose,
  onEdit,
  onDelete,
  onViewActivities,
}) {
  if (!milestone) return null;

  return (
    <Modal
      isDark={isDark}
      title={milestone.milestoneName}
      subtitle={
        milestone.project
          ? `${milestone.project.projectCode ? `${milestone.project.projectCode} Â· ` : ""}${milestone.project.projectName}`
          : "Milestone details"
      }
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(milestone)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-teal-500/30 text-teal-600 dark:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(milestone)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
          <button
            type="button"
            onClick={() => onViewActivities?.(milestone)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700"
          >
            <ClipboardList className="w-3.5 h-3.5" /> View activities
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className={MILESTONE_STATUS_STYLES[milestone.status] || ""}>
            {label(milestone.status)}
          </Badge>
          {milestone.isOverdue && milestone.status !== "BEHIND_SCHEDULE" && (
            <Badge className="bg-rose-600 text-white border-rose-600">Overdue</Badge>
          )}
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <Flag className="w-3 h-3" /> {milestone.progressPercent ?? 0}% complete
          </Badge>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
            <span>Approved activity progress</span>
            <span className="tabular-nums font-bold text-slate-700 dark:text-slate-200">
              {milestone.progressPercent ?? 0}%
            </span>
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
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <Detail caption="Planned start" value={formatDate(milestone.plannedStartDate)} />
          <Detail caption="Target completion" value={formatDate(milestone.dueDate)} />
          <Detail
            caption="Activities"
            value={`${milestone.completedActivitiesCount ?? 0} / ${milestone.activitiesCount ?? 0} done`}
          />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Owner</p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 flex items-center gap-1.5 truncate">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {milestone.assignedEngineer?.fullName || "Unassigned"}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5" /> Scope & description
          </p>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
            {milestone.description || "No description recorded for this milestone."}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Completion criteria</p>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
            {milestone.completionCriteria || "No completion criteria recorded."}
          </p>
        </div>
      </div>
    </Modal>
  );
}
