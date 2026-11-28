import React from "react";
import { CheckCircle2, Eye } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const isPending = (status) => status === "PENDING_REVIEW" || status === "PENDING";

const COLUMNS = ({ onView, onReview }) => [
  {
    key: "reportTitle",
    label: "Report",
    render: (row) => <span className="text-sm font-bold">{row.reportTitle || "Untitled report"}</span>,
  },
  { key: "reportType", label: "Type", render: (row) => <StatusBadge status={row.reportType || "WEEKLY"} /> },
  {
    key: "period",
    label: "Period",
    render: (row) => `${formatDate(row.periodStart)} → ${formatDate(row.periodEnd)}`,
  },
  { key: "siteEngineer", label: "Submitted by", render: (row) => row.siteEngineer?.fullName || "—" },
  {
    key: "reviewStatus",
    label: "Status",
    render: (row) => <StatusBadge status={row.reviewStatus || "PENDING_REVIEW"} />,
  },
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
          aria-label={`View ${row.reportTitle || "report"}`}
          title="View report"
          onClick={() => onView(row)}
        />
        {isPending(row.reviewStatus) && (
          <Button
            size="sm"
            variant="success"
            icon={CheckCircle2}
            aria-label={`Review ${row.reportTitle || "report"}`}
            title="Review report"
            onClick={() => onReview(row)}
          />
        )}
      </div>
    ),
  },
];

export default function ReportsTab({ reports, loading, error, onRetry, filter, onFilterChange, onView, onReview }) {
  return (
    <DataTable
      title="Weekly & monthly reports"
      subtitle="Progress reports submitted by site engineers, waiting for your review."
      columns={COLUMNS({ onView, onReview })}
      data={reports}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search reports…"
      searchFields={["reportTitle", "siteEngineer.fullName"]}
      filters={[
        {
          id: "type",
          label: "Type",
          value: filter,
          options: [
            { value: "ALL", label: "All types" },
            { value: "WEEKLY", label: "Weekly" },
            { value: "MONTHLY", label: "Monthly" },
          ],
          onChange: onFilterChange,
        },
      ]}
      emptyTitle="No reports submitted"
      emptyDescription="Site engineers have not submitted weekly or monthly reports yet."
    />
  );
}