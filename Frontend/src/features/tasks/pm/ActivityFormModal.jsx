import React, { useId, useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";
import { dateOnly, todayLocal } from "../../../lib/dates.js";
import { formatDate } from "../../../lib/format.js";
import { PRIORITY_OPTIONS } from "../constants.js";

/** activity = null creates. `load` is a Map of engineerId -> open activities. */
export default function ActivityFormModal({
  activity,
  milestones,
  assignees,
  load,
  defaultMilestoneId = "",
  submitting,
  onClose,
  onSubmit,
}) {
  const id = useId();
  const isEdit = Boolean(activity);
  const [form, setForm] = useState(() => ({
    name: activity?.name ?? "",
    milestoneId: activity?.milestoneId || defaultMilestoneId,
    assigneeId: activity?.assigneeId ?? "",
    startDate: dateOnly(activity?.startDate) ?? todayLocal(),
    dueDate: dateOnly(activity?.dueDate) ?? "",
    priority: activity?.priority ?? "MEDIUM",
    instructions: activity?.instructions ?? "",
  }));
  const [errors, setErrors] = useState({});
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const milestone = milestones.find((m) => m.id === form.milestoneId);
  const afterMilestone = Boolean(form.dueDate && milestone?.dueDate && form.dueDate > dateOnly(milestone.dueDate));

  const submit = () => {
    const found = {};
    if (!form.name.trim()) found.name = "Give the activity a name.";
    if (!form.milestoneId) found.milestoneId = "Every activity belongs to a milestone.";
    if (!form.assigneeId) found.assigneeId = "Assign a site engineer.";
    if (!form.startDate) found.startDate = "Choose the planned start.";
    if (!form.dueDate) found.dueDate = "Choose the due date.";
    else if (form.startDate && form.dueDate < form.startDate) found.dueDate = "The due date cannot be before the start.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    onSubmit({
      taskName: form.name.trim(),
      milestoneId: form.milestoneId,
      assignedToId: form.assigneeId,
      startDate: form.startDate,
      dueDate: form.dueDate,
      priority: form.priority,
      instructions: form.instructions.trim() || undefined,
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title={isEdit ? "Edit activity" : "New activity"}
      subtitle={isEdit ? activity.name : "A work item for one site engineer, under a milestone."}
      submitLabel={isEdit ? "Save changes" : "Create and assign"}
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-2xl"
    >
      <FormField label="Activity name" required error={errors.name} id={`${id}-name`}>
        <input id={`${id}-name`} type="text" value={form.name} onChange={set("name")} placeholder="e.g. Trench excavation and footing pour" className={`${FIELD} w-full font-semibold`} />
      </FormField>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <FormField label="Milestone" required error={errors.milestoneId} id={`${id}-milestone`}>
          <select id={`${id}-milestone`} value={form.milestoneId} onChange={set("milestoneId")} className={`${FIELD} w-full font-semibold`}>
            <option value="" disabled>Select a milestone</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </FormField>

        <FormField
          label="Site engineer"
          required
          error={errors.assigneeId}
          helperText={isEdit ? "Use Reassign to change the engineer." : undefined}
          id={`${id}-assignee`}
        >
          <select id={`${id}-assignee`} value={form.assigneeId} onChange={set("assigneeId")} disabled={isEdit} className={`${FIELD} w-full font-semibold disabled:opacity-60`}>
            <option value="" disabled>Select an engineer</option>
            {assignees.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName} · {load.get(u.id) ?? 0} open</option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <FormField label="Planned start" required error={errors.startDate} id={`${id}-start`}>
          <input id={`${id}-start`} type="date" value={form.startDate} onChange={set("startDate")} className={`${FIELD} w-full`} />
        </FormField>
        <FormField label="Due date" required error={errors.dueDate} id={`${id}-due`}>
          <input id={`${id}-due`} type="date" value={form.dueDate} onChange={set("dueDate")} className={`${FIELD} w-full`} />
          {afterMilestone && (
            <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
              Later than the milestone target ({formatDate(milestone.dueDate)}).
            </p>
          )}
        </FormField>
        <FormField label="Priority" id={`${id}-priority`}>
          <select id={`${id}-priority`} value={form.priority} onChange={set("priority")} className={`${FIELD} w-full font-semibold`}>
            {PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField label="Instructions for the engineer" id={`${id}-instructions`}>
        <textarea id={`${id}-instructions`} rows={3} value={form.instructions} onChange={set("instructions")} placeholder="Execution parameters, material references, standards to follow…" className={`${FIELD} w-full`} />
      </FormField>
    </CreateEditModal>
  );
}