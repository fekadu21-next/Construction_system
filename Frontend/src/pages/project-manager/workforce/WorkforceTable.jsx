import React from "react";
import { Building2, Clock, Eye, HardHat } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";

const AVAILABILITY_BADGE = {
  ON_SITE: { status: "ACTIVE", label: "On site" },
  ON_LEAVE: { status: "ON_HOLD", label: "On leave" },
  AVAILABLE: { status: "AVAILABLE", label: "Available" },
};

function AvailabilityBadge({ row }) {
  const availability = row.availability || (row.todayAttendance ? "ON_SITE" : "AVAILABLE");
  const badge = AVAILABILITY_BADGE[availability] || AVAILABILITY_BADGE.AVAILABLE;
  return <StatusBadge status={badge.status} label={badge.label} />;
}

const COLUMNS = (onOpenWorker) => [
  {
    key: "code",
    label: "Worker ID",
    sortKey: "employeeCode",
    render: (row) => (
      <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
        {row.employeeCode || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
      </span>
    ),
  },
  {
    key: "name",
    label: "Worker",
    sortKey: "fullName",
    render: (row) => (
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-cyan-300">
          {row.fullName ? row.fullName.charAt(0).toUpperCase() : "W"}
        </span>
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{row.fullName}</div>
          {row.phone && <div className="font-mono text-[11px] text-slate-400">{row.phone}</div>}
        </div>
      </div>
    ),
  },
  {
    key: "trade",
    label: "Trade",
    sortKey: "trade",
    render: (row) => (
      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
        <HardHat className="h-3.5 w-3.5 shrink-0 text-blue-500" aria-hidden="true" />
        {row.trade || "General laborer"}
      </span>
    ),
  },
  {
    key: "project",
    label: "Assigned project",
    sortKey: "project.projectName",
    render: (row) => (
      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
        {row.project?.projectName || "Central pool"}
      </span>
    ),
  },
  {
    key: "supervisor",
    label: "Supervisor",
    render: (row) => (
      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
        {row.project?.supervisor?.fullName || "—"}
      </span>
    ),
  },
  { key: "availability", label: "Availability", sortKey: "availability", render: (row) => <AvailabilityBadge row={row} /> },
  {
    key: "attendanceSummary",
    label: "Attendance today",
    render: (row) => {
      if (row.todayAttendance) {
        return (
          <div className="text-xs">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Present · {row.todayAttendance.workHours || 8} hrs
            </span>
            {row.todayAttendance.checkInTime && (
              <div className="text-[11px] text-slate-400">In at {row.todayAttendance.checkInTime}</div>
            )}
          </div>
        );
      }
      if (row.availability === "ON_LEAVE") {
        return <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Approved leave</span>;
      }
      return <span className="text-xs italic text-slate-400">No record yet</span>;
    },
  },
  {
    key: "actions",
    label: "Actions",
    align: "right",
    render: (row) => {
      const name = row.fullName || "worker";
      return (
        <div className="flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="outline"
            icon={Eye}
            aria-label={`View ${name}`}
            title="View profile"
            onClick={() => onOpenWorker(row, "details")}
          />
          <Button
            size="sm"
            variant="outline"
            icon={Clock}
            aria-label={`View attendance for ${name}`}
            title="View attendance"
            onClick={() => onOpenWorker(row, "attendance")}
          />
          <Button
            size="sm"
            variant="outline"
            icon={Building2}
            aria-label={`View project allocation for ${name}`}
            title="Project allocation"
            onClick={() => onOpenWorker(row, "allocation")}
          />
        </div>
      );
    },
  },
];

export default function WorkforceTable({
  workers,
  projects,
  trades,
  loading,
  error,
  onRetry,
  projectFilter,
  onProjectFilter,
  tradeFilter,
  onTradeFilter,
  availabilityFilter,
  onAvailabilityFilter,
  onOpenWorker,
}) {
  return (
    <DataTable
      title="Workforce assignments"
      columns={COLUMNS(onOpenWorker)}
      data={workers}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search workers…"
      searchFields={["fullName", "employeeCode", "trade", "project.projectName"]}
      filters={[
        {
          id: "project",
          label: "Project",
          value: projectFilter,
          options: [
            { value: "ALL", label: "All projects" },
            ...projects.map((p) => ({ value: p.id, label: p.projectName })),
          ],
          onChange: onProjectFilter,
        },
        {
          id: "trade",
          label: "Trade",
          value: tradeFilter,
          options: [
            { value: "ALL", label: "All trades" },
            ...trades.map((trade) => ({ value: trade, label: trade })),
          ],
          onChange: onTradeFilter,
        },
        {
          id: "availability",
          label: "Availability",
          value: availabilityFilter,
          options: [
            { value: "ALL", label: "All availability" },
            { value: "ON_SITE", label: "On site" },
            { value: "AVAILABLE", label: "Available" },
            { value: "ON_LEAVE", label: "On leave" },
          ],
          onChange: onAvailabilityFilter,
        },
      ]}
      emptyTitle="No workers found"
      emptyDescription="No workers match the selected filters."
    />
  );
}