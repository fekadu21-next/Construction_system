import React, { useState } from "react";
import { Eye } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const COLUMNS = (onView) => [
  { key: "inspectionNumber", label: "Ref #", render: (row) => <span className="font-mono text-xs font-bold">{row.inspectionNumber || "—"}</span> },
  { key: "title", label: "Inspection", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "inspectionType", label: "Type", render: (row) => <StatusBadge status={row.inspectionType || "ROUTINE"} /> },
  { key: "status", label: "Result", render: (row) => <StatusBadge status={row.status || "PENDING"} /> },
  { key: "inspectedDate", label: "Date", render: (row) => formatDate(row.inspectedDate) },
  { key: "inspector", label: "Inspector", render: (row) => row.inspector?.fullName || row.createdBy?.fullName || "—" },
  {
    key: "actions",
    label: "",
    render: (row) => (
      <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(row)} aria-label={`View ${row.title}`} />
    ),
  },
];

export default function InspectionTable({ inspections = [], loading, error, onRetry, onView }) {
  const [status, setStatus] = useState("ALL");
  const rows = status === "ALL" ? inspections : inspections.filter((i) => i.status === status);

  return (
    <DataTable
      title="Quality inspections"
      columns={COLUMNS(onView)}
      data={rows}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search by title, ref or findings…"
      searchFields={["title", "inspectionNumber", "findings"]}
      filters={[
        {
          id: "status",
          label: "Result",
          value: status,
          onChange: setStatus,
          options: [
            { value: "ALL", label: "All results" },
            { value: "PASSED", label: "Passed" },
            { value: "FAILED", label: "Failed" },
            { value: "CONDITIONAL", label: "Conditional" },
            { value: "PENDING", label: "Pending" },
          ],
        },
      ]}
      emptyTitle="No inspections recorded"
      emptyDescription="Record a quality inspection to start tracking site quality."
      defaultSortKey="inspectedDate"
      defaultSortDir="desc"
    />
  );
}