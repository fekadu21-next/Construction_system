import React, { useId, useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";
import { dateOnly } from "../../../lib/dates.js";
import { PRIORITY_OPTIONS } from "../../tasks/constants.js";

/** milestone = null creates, otherwise edits. */
export default function MilestoneFormModal({ milestone, submitting, onClose, onSubmit }) {
  const id = useId();
  const [form, setForm] = useState(() => ({
    name: milestone?.name ?? "",
    dueDate: dateOnly(milestone?.dueDate) ?? "",
    priority: milestone?.priority ?? "MEDIUM",
    criteria: milestone?.criteria ?? "",
    description: milestone?.description ?? "",
  }));
  const [errors, setErrors] = useState({});
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = () => {
    const found = {};
    if (!form.name.trim()) found.name = "Give the milestone a name.";
    if (!form.dueDate) found.dueDate = "Choose the target date.";
    if (!form.criteria.trim()) found.criteria = "Say how completion will be verified.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    onSubmit({
      milestoneName: form.name.trim(),
      dueDate: form.dueDate,
      priority: form.priority,
      completionCriteria: form.criteria.trim(),
      description: form.description.trim() || undefined,
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title={milestone ? "Edit milestone" : "New milestone"}
      subtitle="A checkpoint with a target date and clear completion criteria."
      submitLabel={milestone ? "Save changes" : "Create milestone"}
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-xl"
    >
      <FormField label="Milestone name" required error={errors.name} id={`${id}-name`}>
        <input id={`${id}-name`} type="text" value={form.name} onChange={set("name")} placeholder="e.g. Substructure complete and cured" className={`${FIELD} w-full font-semibold`} />
      </FormField>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <FormField label="Target completion date" required error={errors.dueDate} id={`${id}-due`}>
          <input id={`${id}-due`} type="date" value={form.dueDate} onChange={set("dueDate")} className={`${FIELD} w-full`} />
        </FormField>
        <FormField label="Priority" id={`${id}-priority`}>
          <select id={`${id}-priority`} value={form.priority} onChange={set("priority")} className={`${FIELD} w-full font-semibold`}>
            {PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField label="Completion criteria" required error={errors.criteria} id={`${id}-criteria`}>
        <textarea id={`${id}-criteria`} rows={3} value={form.criteria} onChange={set("criteria")} placeholder="How will you verify it? e.g. Lab concrete tests of 30 MPa or more, signed off" className={`${FIELD} w-full`} />
      </FormField>

      <FormField label="Description" id={`${id}-description`}>
        <textarea id={`${id}-description`} rows={2} value={form.description} onChange={set("description")} placeholder="Scope or deliverables (optional)" className={`${FIELD} w-full`} />
      </FormField>
    </CreateEditModal>
  );
}