import React from "react";
import { AlertTriangle, Shield, XCircle } from "lucide-react";
import { DataTable, StatGrid, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const INSPECTION_COLUMNS = [
  { key: "inspectionNumber", label: "Ref", render: (row) => <span className="font-mono text-xs font-bold">{row.inspectionNumber || "—"}</span> },
  { key: "title", label: "Title", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "inspectionType", label: "Type", render: (row) => <StatusBadge status={row.inspectionType || "ROUTINE"} /> },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "PENDING"} /> },
  { key: "inspectedDate", label: "Date", render: (row) => formatDate(row.inspectedDate) },
];

const DEFECT_COLUMNS = [
  { key: "title", label: "Issue", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "category", label: "Category", render: (row) => <StatusBadge status={row.category || "OTHER"} /> },
  { key: "severity", label: "Severity", render: (row) => <StatusBadge status={row.severity || "MEDIUM"} /> },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "OPEN"} /> },
];

export default function QualityTab({ quality = {} }) {
  const cards = [
    { title: "Inspections", value: quality.inspections?.length || 0, icon: Shield, color: "blue" },
    { title: "Issues / defects", value: quality.issues?.length || 0, icon: AlertTriangle, color: quality.issues?.length ? "amber" : "slate" },
    { title: "Unresolved", value: quality.unresolvedCount || 0, icon: XCircle, color: quality.unresolvedCount ? "rose" : "slate" },
  ];

  return (
    <div className="space-y-5">
      <StatGrid items={cards} />
      <DataTable
        title="Quality inspections"
        columns={INSPECTION_COLUMNS}
        data={quality.inspections || []}
        hideToolbar
        emptyTitle="No inspections"
        emptyDescription="No quality inspections were recorded for this project."
      />
      <DataTable
        title="Issues & defects"
        columns={DEFECT_COLUMNS}
        data={quality.issues || []}
        hideToolbar
        emptyTitle="No defects"
        emptyDescription="No open issues or defects were found."
      />
    </div>
  );
}