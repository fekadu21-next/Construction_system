import React, { useMemo, useState } from "react";
import { Edit2, Eye, ShieldCheck, Trash2 } from "lucide-react";
import { Button, DataTable } from "../../../components/common/index.js";
import { buildMilestoneColumns } from "../../../features/milestones/components/milestoneColumns.jsx";
import { PRIORITY_FILTER_OPTIONS } from "../../../features/tasks/constants.js";
import { canDeleteMilestone } from "../../../lib/schedule.js";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "PENDING_VERIFICATION", label: "Pending verification" },
  { value: "BEHIND_SCHEDULE", label: "Behind schedule" },
  { value: "COMPLETED", label: "Completed" },
];
const SEARCH_FIELDS = ["name", "criteria"];

export default function MilestonesTab({ milestones, perMilestone, actions }) {
  const [status, setStatus] = useState("ALL");
  const [priority, setPriority] = useState("ALL");

  const rows = useMemo(
    () =>
      milestones.filter(
        (m) => (status === "ALL" || m.effectiveStatus === status) && (priority === "ALL" || m.priority === priority)
      ),
    [milestones, status, priority]
  );

  const renderActions = (m) => {
    const removable = canDeleteMilestone(perMilestone.get(m.id)?.total ?? 0);
    return (
      <>
        <Button variant="outline" size="sm" icon={Eye} aria-label={`View ${m.name}`} onClick={() => actions.view(m)} />
        {m.effectiveStatus === "PENDING_VERIFICATION" && (
          <Button variant="success" size="sm" icon={ShieldCheck} onClick={() => actions.verify(m)}>
            Verify
          </Button>
        )}
        <Button variant="outline" size="sm" icon={Edit2} aria-label={`Edit ${m.name}`} onClick={() => actions.edit(m)} />
        <Button
          variant="outline-danger"
          size="sm"
          icon={Trash2}
          aria-label={`Delete ${m.name}`}
          disabled={!removable}
          title={removable ? undefined : "Remove or move its activities first"}
          onClick={() => actions.remove(m)}
        />
      </>
    );
  };

  return (
    <DataTable
      title="Milestones"
      columns={buildMilestoneColumns({ perMilestone, renderActions })}
      data={rows}
      searchPlaceholder="Search milestones by name or criteria..."
      searchFields={SEARCH_FIELDS}
      defaultSortKey="dueDate"
      onRowClick={actions.view}
      emptyTitle="No milestones found"
      emptyDescription="Milestones are the project's checkpoints. Use New milestone to add the first one."
      filters={[
        { id: "status", label: "Status", value: status, options: STATUS_OPTIONS, onChange: setStatus },
        { id: "priority", label: "Priority", value: priority, options: PRIORITY_FILTER_OPTIONS, onChange: setPriority },
      ]}
    />
  );
}