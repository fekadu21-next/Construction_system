import React, { useId, useState } from "react";
import { CreateEditModal, FIELD, FormField, SummaryLine } from "../../../components/common/index.js";

export default function ReassignModal({ activity, assignees, load, submitting, onClose, onSubmit }) {
  const id = useId();
  const [assigneeId, setAssigneeId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const options = assignees.filter((u) => u.id !== activity.assigneeId);

  const submit = () => {
    if (!assigneeId) return setError("Choose the new site engineer.");
    setError("");
    onSubmit({ assigneeId, reason: reason.trim() });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Reassign activity"
      subtitle={activity.name}
      submitLabel="Reassign"
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-lg"
    >
      <div className="space-y-1 rounded-lg border border-slate-200/80 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
        <SummaryLine label="Current engineer">{activity.assigneeName || "Unassigned"}</SummaryLine>
        {activity.stage === "REJECTED" && activity.reviewNotes && (
          <SummaryLine label="Rejection reason">{activity.reviewNotes}</SummaryLine>
        )}
      </div>

      <FormField label="New site engineer" required error={error} id={`${id}-engineer`}>
        <select id={`${id}-engineer`} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={`${FIELD} w-full font-semibold`}>
          <option value="" disabled>Select an engineer</option>
          {options.map((u) => (
            <option key={u.id} value={u.id}>{u.fullName} · {load.get(u.id) ?? 0} open</option>
          ))}
        </select>
      </FormField>

      <FormField label="Reason" id={`${id}-reason`}>
        <textarea id={`${id}-reason`} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Site coverage or workload adjustment" className={`${FIELD} w-full`} />
      </FormField>
    </CreateEditModal>
  );
}