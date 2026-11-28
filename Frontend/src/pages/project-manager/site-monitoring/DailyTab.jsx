import React from "react";
import { Eye } from "lucide-react";
import { Button, DataTable, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const COLUMNS = (onView) => [
  { key: "activityDate", label: "Date", sortKey: "activityDate", render: (row) => formatDate(row.activityDate) },
  {
    key: "siteEngineer",
    label: "Reported by",
    render: (row) => row.siteEngineer?.fullName || row.createdBy?.fullName || "—",
  },
  { key: "weather", label: "Weather", render: (row) => <StatusBadge status={row.weather || "UNKNOWN"} /> },
  {
    key: "workCompleted",
    label: "Work completed",
    render: (row) => <span className="line-clamp-2 text-xs">{row.workCompleted || "—"}</span>,
  },
  {
    key: "photos",
    label: "Photos",
    align: "center",
    render: (row) => (Array.isArray(row.photos) ? row.photos.length : 0),
  },
  {
    key: "actions",
    label: "Actions",
    align: "right",
    render: (row) => (
      <Button
        size="sm"
        variant="outline"
        icon={Eye}
        aria-label={`View daily record for ${formatDate(row.activityDate)}`}
        title="View record"
        onClick={() => onView(row)}
      />
    ),
  },
];

export default function DailyTab({ records, loading, error, onRetry, onView }) {
  return (
    <DataTable
      title="Daily site records"
      subtitle="Field diaries submitted by site engineers."
      columns={COLUMNS(onView)}
      data={records}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder="Search by work done or engineer…"
      searchFields={["workCompleted", "siteEngineer.fullName", "createdBy.fullName"]}
      emptyTitle="No daily records"
      emptyDescription="Site engineers have not submitted daily records for this project yet."
    />
  );
}