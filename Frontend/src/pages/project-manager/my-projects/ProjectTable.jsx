import React from "react";
import { Calendar, CheckSquare, Edit2, Eye, MapPin, UserPlus } from "lucide-react";
import { Button, DataTable, ProgressBar, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const STATUS_FILTERS = [
  { value: "ALL", label: "All statuses" },
  { value: "PLANNED", label: "Planned" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "DELAYED", label: "Delayed" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "COMPLETED", label: "Completed" },
];

function buildColumns(actions) {
  return [
    {
      key: "code",
      label: "Project ID",
      sortKey: "projectCode",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.projectCode || row.code || "—"}
        </span>
      ),
    },
    {
      key: "name",
      label: "Project",
      sortKey: "projectName",
      render: (row) => (
        <span className="block max-w-xs truncate font-bold text-slate-900 dark:text-white">
          {row.projectName || row.name}
        </span>
      ),
    },
    {
      key: "location",
      label: "Location",
      render: (row) => (
        <span className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="max-w-[140px] truncate">{row.location || "—"}</span>
        </span>
      ),
    },
    {
      key: "siteEngineer",
      label: "Site Engineer",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            {row.siteEngineer?.fullName || "Unassigned"}
          </div>
          {row.siteEngineer?.email && (
            <div className="max-w-[150px] truncate text-[11px] text-slate-400">
              {row.siteEngineer.email}
            </div>
          )}
        </div>
      ),
    },
    { key: "startDate", label: "Start", sortKey: "startDate", render: (row) => formatDate(row.startDate) },
    {
      key: "expectedEndDate",
      label: "Deadline",
      sortKey: "expectedEndDate",
      render: (row) => formatDate(row.expectedEndDate || row.endDate),
    },
    {
      key: "progress",
      label: "Progress",
      sortKey: "completionPercent",
      render: (row) => {
        const pct = Number(row.completionPercent ?? row.completionPercentage ?? 0);
        return (
          <div className="w-24 space-y-1">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{pct}%</span>
            <ProgressBar value={pct} label={`Overall progress ${pct}%`} />
          </div>
        );
      },
    },
    { key: "status", label: "Status", sortKey: "status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => {
        const isActive = actions.activeProjectId === row.id;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="sm"
              variant={isActive ? "success" : "outline"}
              onClick={() => actions.onSelect(row)}
              title={isActive ? "Currently active project" : "Set as active project"}
            >
              {isActive ? "Active" : "Select"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={Eye}
              aria-label={`View ${row.projectName || row.name}`}
              title="View details"
              onClick={() => actions.onView(row)}
            />
            <Button
              size="sm"
              variant="outline"
              icon={Edit2}
              aria-label={`Update status of ${row.projectName || row.name}`}
              title="Update status"
              onClick={() => actions.onUpdateStatus(row)}
            />
            <Button
              size="sm"
              variant="outline"
              icon={UserPlus}
              aria-label={`Request site engineer for ${row.projectName || row.name}`}
              title="Request additional site engineer"
              onClick={() => actions.onRequestEngineer(row)}
            />
            <Button
              size="sm"
              variant="outline"
              icon={CheckSquare}
              aria-label={`Open activities of ${row.projectName || row.name}`}
              title="View activities"
              onClick={() => actions.onOpenActivities(row)}
            />
            <Button
              size="sm"
              variant="outline"
              icon={Calendar}
              aria-label={`Open schedule of ${row.projectName || row.name}`}
              title="View schedule"
              onClick={() => actions.onOpenSchedule(row)}
            />
          </div>
        );
      },
    },
  ];
}

export default function ProjectTable({ projects, loading, error, onRetry, statusFilter, onStatusChange, actions }) {
  return (
    <DataTable
      title="Projects"
      columns={buildColumns(actions)}
      data={projects}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search by project name, code, or location…"
      searchFields={["projectName", "projectCode", "location"]}
      defaultSortKey="projectCode"
      filters={[
        {
          id: "status",
          label: "Status",
          value: statusFilter,
          options: STATUS_FILTERS,
          onChange: onStatusChange,
        },
      ]}
      emptyTitle="No projects found"
      emptyDescription="No projects match the selected status filter."
    />
  );
}