import React from "react";
import { ExternalLink } from "lucide-react";
import { DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const ACTIVITY_COLUMNS = [
  { key: "taskName", label: "Activity", render: (row) => <span className="text-sm font-bold">{row.taskName}</span> },
  { key: "milestone", label: "Milestone", render: (row) => row.milestone?.milestoneName || "—" },
  {
    key: "plannedQuantity",
    label: "Planned qty",
    render: (row) => (row.plannedQuantity ? `${row.plannedQuantity} ${row.unit || ""}`.trim() : "—"),
  },
  { key: "progressPercent", label: "Progress", render: (row) => `${row.progressPercent || 0}%` },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
];

const INSPECTION_COLUMNS = [
  { key: "inspectionNumber", label: "Ref #", render: (row) => <span className="font-mono text-xs font-bold">{row.inspectionNumber || "—"}</span> },
  { key: "title", label: "Inspection", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "inspectionType", label: "Type", render: (row) => <StatusBadge status={row.inspectionType || "ROUTINE"} /> },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "PENDING"} /> },
  { key: "findings", label: "Findings", render: (row) => <span className="line-clamp-2">{row.findings || "—"}</span> },
];

const DOCUMENT_COLUMNS = [
  { key: "title", label: "Document", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "category", label: "Category", render: (row) => <StatusBadge status={row.category || "OTHER"} /> },
  { key: "reviewStatus", label: "PM review", render: (row) => <StatusBadge status={row.reviewStatus || "PENDING"} /> },
  { key: "createdAt", label: "Submitted", render: (row) => formatDate(row.createdAt) },
  {
    key: "fileUrl",
    label: "Link",
    render: (row) =>
      row.fileUrl ? (
        <a
          href={row.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
        >
          Open <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      ) : (
        "—"
      ),
  },
];

export function ActivityTable({ activities, loading, error, onRetry }) {
  return (
    <DataTable
      title="Assigned activities"
      subtitle="All assigned activities must be submitted and approved by your project manager before closeout."
      columns={ACTIVITY_COLUMNS}
      data={activities}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search activities…"
      searchFields={["taskName", "milestone.milestoneName"]}
      emptyTitle="No assigned activities"
      emptyDescription="You have no activities assigned on this project."
    />
  );
}

export function InspectionTable({ inspections, loading, error, onRetry }) {
  return (
    <DataTable
      title="Project inspections"
      columns={INSPECTION_COLUMNS}
      data={inspections}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search inspections…"
      searchFields={["title", "inspectionNumber", "findings"]}
      emptyTitle="No inspections recorded"
      emptyDescription="No quality inspections were recorded for this project."
    />
  );
}

export function DocumentsTable({ documents, loading, error, onRetry }) {
  return (
    <DataTable
      title="Handover documents"
      columns={DOCUMENT_COLUMNS}
      data={documents}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search documents…"
      searchFields={["title", "category"]}
      emptyTitle="No handover documents"
      emptyDescription="Upload the final handover set for your project manager to review."
    />
  );
}