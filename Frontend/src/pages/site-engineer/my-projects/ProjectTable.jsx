import React from "react";
import { CheckSquare, ClipboardList, Eye, MapPin, Package, Truck } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const STATUS_FILTERS = [
  { value: "ALL", label: "All statuses" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "PLANNED", label: "Planned" },
  { value: "DELAYED", label: "Delayed" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "COMPLETED", label: "Completed" },
];

const ICON_BUTTONS = [
  { key: "activities", icon: CheckSquare, label: "Open activities" },
  { key: "reports", icon: ClipboardList, label: "Open site reports" },
  { key: "materials", icon: Package, label: "Open materials" },
  { key: "equipment", icon: Truck, label: "Open equipment" },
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
        <div>
          <div className="max-w-xs truncate font-bold text-slate-900 dark:text-white">
            {row.projectName || row.name}
          </div>
          <div className="max-w-xs truncate text-[11px] text-slate-500 dark:text-slate-400">
            {row.description || "Construction project"}
          </div>
        </div>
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
      key: "projectManager",
      label: "Project Manager",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            {row.projectManager?.fullName || "Assigned PM"}
          </div>
          {row.projectManager?.phone && (
            <div className="text-[11px] text-slate-400">{row.projectManager.phone}</div>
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
    { key: "status", label: "Status", sortKey: "status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "tasks",
      label: "My tasks",
      align: "center",
      render: (row) => (
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {row._count?.tasks ?? row.tasks?.length ?? "—"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => {
        const name = row.projectName || row.name;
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
              aria-label={`View ${name}`}
              title="View details"
              onClick={() => actions.onView(row)}
            />
            {ICON_BUTTONS.map(({ key, icon, label }) => (
              <Button
                key={key}
                size="sm"
                variant="outline"
                icon={icon}
                aria-label={`${label} for ${name}`}
                title={label}
                onClick={() => actions.onNavigate(row, key)}
              />
            ))}
          </div>
        );
      },
    },
  ];
}

export default function ProjectTable({ projects, loading, error, onRetry, statusFilter, onStatusChange, actions }) {
  return (
    <DataTable
      title="My construction sites"
      subtitle="Projects where you are the assigned site engineer"
      columns={buildColumns(actions)}
      data={projects}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search by project name, code, or location…"
      searchFields={["projectName", "projectCode", "location"]}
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