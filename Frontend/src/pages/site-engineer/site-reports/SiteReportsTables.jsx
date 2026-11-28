import React from "react";
import { Edit2, Eye, FileText } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

function dailyColumns({ currentProject, onView, onEdit }) {
  return [
    { key: "activityDate", label: "Date", render: (row) => formatDate(row.activityDate) },
    { key: "project", label: "Project", render: (row) => row.project?.projectName || currentProject?.projectName || "—" },
    {
      key: "task",
      label: "Related activity",
      render: (row) => (
        <span className="font-semibold text-blue-600 dark:text-cyan-400">
          {row.task?.taskName || row.scheduleActivity?.taskName || "—"}
        </span>
      ),
    },
    { key: "workCompleted", label: "Work completed", render: (row) => <div className="max-w-xs line-clamp-2">{row.workCompleted}</div> },
    { key: "progressAchieved", label: "Progress", render: (row) => <span className="font-bold text-blue-600 dark:text-cyan-400">{row.progressAchieved ?? 0}%</span> },
    { key: "laborCount", label: "Labor", render: (row) => (row.laborCount ? `${row.laborCount} workers` : "—") },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(row)} aria-label="View daily log" />
          <Button variant="ghost" size="sm" icon={Edit2} onClick={() => onEdit(row)} aria-label="Edit daily log" />
        </div>
      ),
    },
  ];
}

function reportColumns({ currentProject, onView }) {
  return [
    {
      key: "reportTitle",
      label: "Report title & period",
      render: (row) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-1.5 font-bold">
            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{row.reportTitle}</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{row.workCompleted}</div>
        </div>
      ),
    },
    { key: "project", label: "Project", render: (row) => row.project?.projectName || currentProject?.projectName || "—" },
    { key: "reportedProgress", label: "Progress", render: (row) => <span className="font-bold text-blue-600 dark:text-cyan-400">{row.reportedProgress}</span> },
    { key: "createdAt", label: "Submitted", render: (row) => formatDate(row.createdAt) },
    { key: "reviewStatus", label: "Status", render: (row) => <StatusBadge status={row.reviewStatus} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <Button variant="outline" size="sm" icon={Eye} onClick={() => onView(row)}>
          View
        </Button>
      ),
    },
  ];
}

export function DailyActivitiesTable({ activities, currentProject, onView, onEdit }) {
  return (
    <DataTable
      title="Daily site activities"
      columns={dailyColumns({ currentProject, onView, onEdit })}
      data={activities}
      searchPlaceholder="Search daily logs…"
      searchFields={["workCompleted", "activityDescription", "materialsUsed"]}
      emptyTitle="No daily logs"
      emptyDescription="Create a daily site report to record today's work."
      defaultSortKey="activityDate"
      defaultSortDir="desc"
    />
  );
}

export function ProgressReportsTable({ title, reports, currentProject, onView }) {
  return (
    <DataTable
      title={title}
      columns={reportColumns({ currentProject, onView })}
      data={reports}
      searchPlaceholder="Search reports…"
      searchFields={["reportTitle", "workCompleted"]}
      emptyTitle="No reports submitted"
      emptyDescription="Generate a report to summarise daily site activity."
      defaultSortKey="createdAt"
      defaultSortDir="desc"
    />
  );
}