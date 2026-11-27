// pages/site-engineer/dashboard/UpdateTaskModal.jsx
import React, { useState } from "react";
import { CreateEditModal, FormField, FIELD } from "../../../components/common/index.js";

const STATUS_OPTIONS = [
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "UNDER_REVIEW", label: "Under review (ready for PM sign-off)" },
  { value: "BLOCKED", label: "Blocked (site blocker)" },
];

export default function UpdateTaskModal({ task, submitting, onClose, onSubmit }) {
  const [progress, setProgress] = useState(task.progress);
  const [status, setStatus] = useState(
    STATUS_OPTIONS.some((o) => o.value === task.status) ? task.status : "IN_PROGRESS"
  );
  const [notes, setNotes] = useState(task.notes);
  const [issues, setIssues] = useState(task.issues);
  const [error, setError] = useState("");

  const changeProgress = (value) => {
    setProgress(value);
    // Reaching 100% moves the task to review, and the dropdown shows it.
    if (value === 100 && status === "IN_PROGRESS") setStatus("UNDER_REVIEW");
  };

  const submit = () => {
    if (status === "BLOCKED" && !issues.trim()) return setError("Describe what is blocking this task.");
    setError("");
    onSubmit({
      progressPercent: progress,
      status,
      notes: notes.trim() || undefined,
      issues: issues.trim() || undefined,
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Update task progress"
      subtitle={task.name}
      submitLabel="Save progress"
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-xl"
    >
      <FormField label="Progress" required>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => changeProgress(Number(e.target.value))}
            aria-label="Progress percentage"
            className="flex-1 accent-blue-600"
          />
          <span className="w-12 text-right font-mono text-sm font-black text-blue-600 dark:text-cyan-400">
            {progress}%
          </span>
        </div>
      </FormField>

      <FormField label="Status" required>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${FIELD} w-full font-bold`}>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FormField>

      <FormField label="Work completed">
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Describe the work done on site..."
          className={`${FIELD} w-full`}
        />
      </FormField>

      <FormField label="Issues or delays" required={status === "BLOCKED"}>
        <textarea
          rows={2}
          value={issues}
          onChange={(e) => setIssues(e.target.value)}
          placeholder="Engineering bottlenecks, material delays or weather disruptions..."
          className={`${FIELD} w-full`}
        />
      </FormField>

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </CreateEditModal>
  );
}