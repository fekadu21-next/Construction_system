import React, { useMemo, useState } from "react";
import { CheckCircle2, Edit2, Eye, Trash2, UserCheck } from "lucide-react";
import { Button, DataTable } from "../../../components/common/index.js";
import { buildTaskColumns } from "../../../features/tasks/components/taskColumns.jsx";
import { PRIORITY_FILTER_OPTIONS } from "../../../features/tasks/constants.js";
import {
  canDeleteActivity,
  canEditActivity,
  canReassignActivity,
  canReviewActivity,
  isActivityOverdue,
} from "../../../lib/schedule.js";

const STAGE_FILTERS = {
  ALL: () => true,
  NEEDS_ACTION: (a) => a.stage === "UNDER_REVIEW" || a.stage === "REJECTED",
  OVERDUE: isActivityOverdue,
  PENDING_ACCEPTANCE: (a) => a.stage === "PENDING_ACCEPTANCE",
  IN_PROGRESS: (a) => a.stage === "ACCEPTED" || a.stage === "IN_PROGRESS",
  REVISION_REQUESTED: (a) => a.stage === "REVISION_REQUESTED",
  COMPLETED: (a) => a.stage === "COMPLETED",
};
const STAGE_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "NEEDS_ACTION", label: "Needs my action" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "PENDING_ACCEPTANCE", label: "Pending acceptance" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "REVISION_REQUESTED", label: "Revision requested" },
  { value: "COMPLETED", label: "Completed" },
];
const SEARCH_FIELDS = ["name", "milestoneName", "assigneeName"];

/** `stage` is controlled by the page so the KPI cards can set it. */
export default function ActivitiesTab({ activities, milestones, assignees, stage, onStageChange, actions }) {
  const [milestoneId, setMilestoneId] = useState("ALL");
  const [assigneeId, setAssigneeId] = useState("ALL");
  const [priority, setPriority] = useState("ALL");

  const rows = useMemo(
    () =>
      activities.filter(
        (a) =>
          STAGE_FILTERS[stage](a) &&
          (milestoneId === "ALL" || a.milestoneId === milestoneId) &&
          (assigneeId === "ALL" || a.assigneeId === assigneeId) &&
          (priority === "ALL" || a.priority === priority)
      ),
    [activities, stage, milestoneId, assigneeId, priority]
  );

  const renderActions = (a) => (
    <>
      <Button variant="outline" size="sm" icon={Eye} aria-label={`View ${a.name}`} onClick={() => actions.view(a)} />
      {canReviewActivity(a) && (
        <Button size="sm" icon={CheckCircle2} onClick={() => actions.review(a)}>
          Review
        </Button>
      )}
      {a.stage === "REJECTED" && (
        <Button size="sm" icon={UserCheck} onClick={() => actions.reassign(a)}>
          Reassign
        </Button>
      )}
      {canEditActivity(a) && (
        <Button variant="outline" size="sm" icon={Edit2} aria-label={`Edit ${a.name}`} onClick={() => actions.edit(a)} />
      )}
      {canReassignActivity(a) && a.stage !== "REJECTED" && a.stage !== "UNDER_REVIEW" && (
        <Button variant="outline" size="sm" icon={UserCheck} aria-label={`Reassign ${a.name}`} onClick={() => actions.reassign(a)} />
      )}
      {canDeleteActivity(a) && (
        <Button variant="outline-danger" size="sm" icon={Trash2} aria-label={`Delete ${a.name}`} onClick={() => actions.remove(a)} />
      )}
    </>
  );

  return (
    <DataTable
      title="Activities"
      columns={buildTaskColumns({ role: "pm", renderActions })}
      data={rows}
      searchPlaceholder="Search activities, milestones, engineers..."
      searchFields={SEARCH_FIELDS}
      defaultSortKey="dueDate"
      onRowClick={actions.view}
      emptyTitle="No activities found"
      emptyDescription="Activities are the work items under a milestone. Use New activity to add one, or adjust the filters."
      filters={[
        { id: "stage", label: "Status", value: stage, options: STAGE_OPTIONS, onChange: onStageChange },
        {
          id: "milestone",
          label: "Milestone",
          value: milestoneId,
          options: [{ value: "ALL", label: "All milestones" }, ...milestones.map((m) => ({ value: m.id, label: m.name }))],
          onChange: setMilestoneId,
        },
        {
          id: "assignee",
          label: "Engineer",
          value: assigneeId,
          options: [{ value: "ALL", label: "All engineers" }, ...assignees.map((u) => ({ value: u.id, label: u.fullName }))],
          onChange: setAssigneeId,
        },
        { id: "priority", label: "Priority", value: priority, options: PRIORITY_FILTER_OPTIONS, onChange: setPriority },
      ]}
    />
  );
}