// features/tasks/components/TaskDetailsDrawer.jsx
import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export default function TaskDetailsDrawer({ task, onClose, actions }) {
  return (
    <DetailDrawer
      isOpen={Boolean(task)}
      onClose={onClose}
      title={task?.name ?? "Task"}
      subtitle={task ? `WBS code: ${task.code}` : undefined}
      badge={task && <StatusBadge status={task.status} />}
      actions={actions}
    >
      {task && (
        <>
          <DetailGrid
            items={[
              { label: "Project site", value: task.projectName },
              { label: "Due date", value: formatDate(task.dueDate) },
              { label: "Progress", value: `${task.progress}%` },
              { label: "Priority", value: <StatusBadge status={task.priority} size="sm" /> },
            ]}
          />
          {task.instructions && (
            <DetailSection title="Project manager instructions" tone="info">
              {task.instructions}
            </DetailSection>
          )}
          {task.issues && (
            <DetailSection title="Reported issues" tone="warning">
              {task.issues}
            </DetailSection>
          )}
        </>
      )}
    </DetailDrawer>
  );
}