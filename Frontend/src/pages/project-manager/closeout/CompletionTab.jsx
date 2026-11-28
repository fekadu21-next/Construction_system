import React from "react";
import { AlertTriangle, Calendar, CheckCircle2, ClipboardCheck } from "lucide-react";
import { DataTable, StatGrid, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const MILESTONE_COLUMNS = [
  { key: "milestoneName", label: "Milestone", render: (row) => <span className="text-sm font-bold">{row.milestoneName}</span> },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
  { key: "progressPercent", label: "Progress", render: (row) => `${row.progressPercent || 0}%` },
  { key: "dueDate", label: "Due", render: (row) => formatDate(row.dueDate) },
];

const ACTIVITY_COLUMNS = [
  { key: "taskName", label: "Activity", render: (row) => <span className="text-sm font-bold">{row.taskName}</span> },
  { key: "milestone", label: "Milestone", render: (row) => row.milestone?.milestoneName || "—" },
  { key: "assignedTo", label: "Assigned to", render: (row) => row.assignedTo?.fullName || "—" },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
  { key: "progressPercent", label: "Progress", render: (row) => `${row.progressPercent || 0}%` },
];

export default function CompletionTab({ review = {} }) {
  const cards = [
    { title: "Activities", value: review.totalActivities || 0, icon: ClipboardCheck, color: "blue" },
    { title: "Completed", value: review.completedActivities || 0, icon: CheckCircle2, color: "emerald" },
    { title: "Incomplete", value: review.incompleteActivities?.length || 0, icon: AlertTriangle, color: review.incompleteActivities?.length ? "amber" : "slate" },
    { title: "Milestones", value: review.milestones?.length || 0, icon: Calendar, color: "blue" },
  ];

  return (
    <div className="space-y-5">
      <StatGrid items={cards} />
      <DataTable
        title="Milestones"
        columns={MILESTONE_COLUMNS}
        data={review.milestones || []}
        hideToolbar
        emptyTitle="No milestones"
        emptyDescription="This project has no milestones recorded."
      />
      <DataTable
        title="Incomplete activities"
        subtitle="These must be completed or formally closed before the project can close."
        columns={ACTIVITY_COLUMNS}
        data={review.incompleteActivities || []}
        hideToolbar
        emptyTitle="All activities complete"
        emptyDescription="Every activity is completed."
      />
    </div>
  );
}