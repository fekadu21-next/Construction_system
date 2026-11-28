import React, { useState } from "react";
import { Eye } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const COLUMNS = (onView) => [
  { key: "title", label: "Issue / incident", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "category", label: "Category", render: (row) => <StatusBadge status={row.category || "OTHER"} /> },
  { key: "severity", label: "Severity", render: (row) => <StatusBadge status={row.severity || "MEDIUM"} /> },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "OPEN"} /> },
  { key: "location", label: "Location", render: (row) => row.location || "—" },
  { key: "incidentDate", label: "Date", render: (row) => formatDate(row.incidentDate) },
  {
    key: "actions",
    label: "",
    render: (row) => (
      <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(row)} aria-label={`View ${row.title}`} />
    ),
  },
];

export default function IssueTable({ issues = [], loading, error, onRetry, onView }) {
  const [status, setStatus] = useState("ALL");
  const rows = status === "ALL" ? issues : issues.filter((i) => i.status === status);

  return (
    <DataTable
      title="Safety & site issues"
      columns={COLUMNS(onView)}
      data={rows}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search by title, description or location…"
      searchFields={["title", "description", "location"]}
      filters={[
        {
          id: "status",
          label: "Status",
          value: status,
          onChange: setStatus,
          options: [
            { value: "ALL", label: "All statuses" },
            { value: "OPEN", label: "Open" },
            { value: "IN_PROGRESS", label: "In progress" },
            { value: "RESOLVED", label: "Resolved" },
            { value: "CLOSED", label: "Closed" },
          ],
        },
      ]}
      emptyTitle="No issues reported"
      emptyDescription="Report a site issue or safety incident to notify the project manager."
      defaultSortKey="incidentDate"
      defaultSortDir="desc"
    />
  );
}