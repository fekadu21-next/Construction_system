import React from "react";
import { ProgressBar, StatusBadge } from "../../../components/common/index.js";
import { daysLate } from "../../../lib/dates.js";
import { formatDate } from "../../../lib/format.js";

export function buildMilestoneColumns({ perMilestone, renderActions }) {
  return [
    {
      key: "name",
      label: "Milestone",
      sortKey: "name",
      render: (m) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate font-bold text-slate-900 dark:text-white">{m.name}</p>
          {m.criteria && <p className="truncate text-xs text-slate-500 dark:text-slate-400">Criteria: {m.criteria}</p>}
        </div>
      ),
    },
    {
      key: "dueDate",
      label: "Target date",
      sortKey: "dueDate",
      render: (m) => {
        const late = m.effectiveStatus === "BEHIND_SCHEDULE" ? daysLate(m.dueDate) : 0;
        return (
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">{formatDate(m.dueDate)}</p>
            {late > 0 && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {late} {late === 1 ? "day" : "days"} late
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "activities",
      label: "Activities",
      render: (m) => {
        const stats = perMilestone.get(m.id);
        return stats ? (
          <span className="font-semibold text-slate-700 dark:text-slate-300">{stats.done} of {stats.total} done</span>
        ) : (
          <span className="text-slate-400">None yet</span>
        );
      },
    },
    {
      key: "progress",
      label: "Progress",
      sortKey: "progress",
      width: "8rem",
      render: (m) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-bold">{m.progress}%</span>
          <ProgressBar value={m.progress} tone={m.effectiveStatus === "BEHIND_SCHEDULE" ? "danger" : undefined} label={`${m.name} progress`} />
        </div>
      ),
    },
    { key: "status", label: "Status", sortKey: "effectiveStatus", render: (m) => <StatusBadge status={m.effectiveStatus} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (m) => <div className="ml-auto flex items-center justify-end gap-1.5">{renderActions(m)}</div>,
    },
  ];
}