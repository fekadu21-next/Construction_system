import React from "react";
import { ExternalLink } from "lucide-react";
import { DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const DOCUMENT_COLUMNS = [
  { key: "title", label: "Document", render: (row) => <span className="text-sm font-bold">{row.title}</span> },
  { key: "category", label: "Category", render: (row) => <StatusBadge status={row.category || "OTHER"} /> },
  { key: "uploadedBy", label: "Uploaded by", render: (row) => row.uploadedBy?.fullName || "—" },
  { key: "createdAt", label: "Date", render: (row) => formatDate(row.createdAt) },
  { key: "reviewStatus", label: "Status", render: (row) => <StatusBadge status={row.reviewStatus || "PENDING"} /> },
  {
    key: "actions",
    label: "",
    render: (row) =>
      row.fileUrl ? (
        <a
          href={row.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
        >
          View <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      ) : null,
  },
];

export default function DocumentsTab({ documents = [] }) {
  return (
    <DataTable
      title="Handover documents"
      subtitle="Final drawings, certificates, O&M manuals and other handover files."
      columns={DOCUMENT_COLUMNS}
      data={documents}
      emptyTitle="No handover documents"
      emptyDescription="Upload handover documents from the project documents area before closing."
    />
  );
}