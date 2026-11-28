import React from "react";
import {
  DetailDrawer,
  DetailGrid,
  DetailSection,
  ProgressBar,
  StatusBadge,
} from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";
import ActivityHistory from "./ActivityHistory.jsx";

export default function TaskDetailsDrawer({ task, onClose, actions, loadHistory, showAssignee = false }) {
  return (
    <DetailDrawer
      isOpen={Boolean(task)}
      onClose={onClose}
      title={task?.name ?? "Activity"}
      subtitle={task ? [task.projectName, task.milestoneName].filter(Boolean).join(" · ") : undefined}
      badge={task && <StatusBadge status={task.stage} />}
      actions={actions}
    >
      {task && (
        <>
          <DetailGrid
            items={[
              showAssignee && { label: "Assigned engineer", value: task.assigneeName || "Unassigned" },
              { label: "Priority", value: <StatusBadge status={task.priority} size="sm" /> },
              { label: "Planned start", value: formatDate(task.startDate) },
              { label: "Planned due", value: formatDate(task.dueDate) },
              { label: "Actual start", value: task.actualStartDate ? formatDate(task.actualStartDate) : "Not started" },
              { label: "Completed", value: task.completedAt ? formatDate(task.completedAt) : "—" },
            ].filter(Boolean)}
          />

          <div className="space-y-1.5">
            <p className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Progress</span>
              <span className="font-mono text-slate-900 dark:text-white">{task.progress}%</span>
            </p>
            <ProgressBar value={task.progress} label={`${task.name} progress`} />
          </div>

          {(task.instructions || task.description) && (
            <DetailSection title="Instructions and scope" tone="info">
              {task.instructions || task.description}
            </DetailSection>
          )}
          {task.reviewNotes && (
            <DetailSection title="Project manager feedback" tone="warning">
              {task.reviewNotes}
            </DetailSection>
          )}
          {task.issues && (
            <DetailSection title="Reported issues" tone="warning">
              {task.issues}
            </DetailSection>
          )}

          {loadHistory && <ActivityHistory key={task.id} taskId={task.id} load={loadHistory} fallback={task.progressUpdates} />}
        </>
      )}
    </DetailDrawer>
  );
}