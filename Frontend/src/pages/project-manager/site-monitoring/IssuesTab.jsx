import React from "react";
import { Edit2, Eye } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";
import { ISSUE_CATEGORIES, ISSUE_STATUSES, isClosed } from "./constants.js";

const COLUMNS = ({ onView, onEdit }) => [
  { key: "title", label: "Issue", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "category", label: "Category", render: (row) => <StatusBadge status={row.category || "OTHER"} /> },
  { key: "severity", label: "Severity", render: (row) => <StatusBadge status={row.severity || "MEDIUM"} /> },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "OPEN"} /> },
  { key: "incidentDate", label: "Date", render: (row) => formatDate(row.incidentDate) },
  { key: "reportedBy", label: "Reported by", render: (row) => row.reportedBy?.fullName || "—" },
  {
    key: "actions",
    label: "Actions",
    align: "right",
    render: (row) => (
      <div className="flex items-center justify-end gap-1">
        <Button
          size="sm"
          variant="outline"
          icon={Eye}
          aria-label={`View ${row.title}`}
          title="View issue"
          onClick={() => onView(row)}
        />
        {!isClosed(row) && (
          <Button
            size="sm"
            variant="outline"
            icon={Edit2}
            aria-label={`Update ${row.title}`}
            title="Update issue"
            onClick={() => onEdit(row)}
          />
        )}
      </div>
    ),
  },
];

export default function IssuesTab({
  issues,
  loading,
  error,
  onRetry,
  categoryFilter,
  onCategoryChange,
  statusFilter,
  onStatusChange,
  onView,
  onEdit,
}) {
  return (
    <DataTable
      title="Issues & corrective actions"
      subtitle="Site issues raised by engineers and the corrective actions you have assigned."
      columns={COLUMNS({ onView, onEdit })}
      data={issues}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search issues…"
      searchFields={["title", "description"]}
      filters={[
        {
          id: "category",
          label: "Category",
          value: categoryFilter,
          options: ISSUE_CATEGORIES,
          onChange: onCategoryChange,
        },
        {
          id: "status",
          label: "Status",
          value: statusFilter,
          options: ISSUE_STATUSES,
          onChange: onStatusChange,
        },
      ]}
      emptyTitle="No issues reported"
      emptyDescription="No site issues match the selected filters."
    />
  );
}