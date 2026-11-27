// features/tasks/components/TaskCard.jsx
import React from "react";
import { ProgressBar, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";
import { isPastDue } from "../../../lib/projectHealth.js";

/** One task row. `actions` is a slot so each role decides its own buttons. */
export default function TaskCard({ task, actions }) {
  const overdue = isPastDue(task.dueDate, task.status);
  const needsAttention = overdue || task.status === "BLOCKED";

  return (
    <li className="space-y-3 p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">{task.code}</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white">{task.name}</span>
            {overdue && <StatusBadge status="OVERDUE" size="sm" />}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{task.projectName}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <StatusBadge status={task.priority} size="sm" />
          <StatusBadge status={task.status} size="sm" />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>Due {formatDate(task.dueDate)}</span>
          <span className="font-mono font-bold text-slate-900 dark:text-white">{task.progress}%</span>
        </div>
        <ProgressBar value={task.progress} tone={needsAttention ? "danger" : undefined} label={`${task.name} progress`} />
      </div>

      {actions && <div className="flex items-center justify-between gap-2 pt-1">{actions}</div>}
    </li>
  );
}