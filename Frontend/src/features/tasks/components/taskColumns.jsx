import React from "react";
import { ProgressBar, StatusBadge } from "../../../components/common/index.js";
import { daysLate } from "../../../lib/dates.js";
import { formatDate } from "../../../lib/format.js";
import { isActivityOverdue } from "../../../lib/schedule.js";

/** role: "se" adds a Project column, "pm" adds an Engineer column. */
export function buildTaskColumns({ role, renderActions }) {
  return [
    {
      key: "name",
      label: "Activity",
      sortKey: "name",
      render: (t) => (
        <div className="min-w-0 max-w-xs">
          <p className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
            <span className="truncate">{t.name}</span>
            {isActivityOverdue(t) && <StatusBadge status="OVERDUE" size="sm" />}
          </p>
          {t.milestoneName && (
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t.milestoneName}</p>
          )}
        </div>
      ),
    },
    ...(role === "se" ? [{ key: "projectName", label: "Project", sortKey: "projectName" }] : []),
    ...(role === "pm"
      ? [
          {
            key: "assigneeName",
            label: "Engineer",
            sortKey: "assigneeName",
            render: (t) =>
              t.assigneeName ? (
                <span className="font-semibold text-blue-600 dark:text-cyan-400">{t.assigneeName}</span>
              ) : (
                <span className="text-slate-400">Unassigned</span>
              ),
          },
        ]
      : []),
    {
      key: "dueDate",
      label: "Schedule",
      sortKey: "dueDate",
      render: (t) => {
        const late = isActivityOverdue(t) ? daysLate(t.dueDate) : 0;
        return (
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">Due {formatDate(t.dueDate)}</p>
            <p className={`text-xs ${late ? "font-semibold text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
              {late ? `${late} ${late === 1 ? "day" : "days"} late` : `Start ${formatDate(t.startDate)}`}
            </p>
          </div>
        );
      },
    },
    { key: "priority", label: "Priority", render: (t) => <StatusBadge status={t.priority} size="sm" /> },
    {
      key: "progress",
      label: "Progress",
      sortKey: "progress",
      width: "8rem",
      render: (t) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-bold">{t.progress}%</span>
          <ProgressBar value={t.progress} tone={isActivityOverdue(t) ? "danger" : undefined} label={`${t.name} progress`} />
        </div>
      ),
    },
    { key: "stage", label: "Status", sortKey: "stage", render: (t) => <StatusBadge status={t.stage} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (t) => <div className="ml-auto flex items-center justify-end gap-1.5">{renderActions(t)}</div>,
    },
  ];
}