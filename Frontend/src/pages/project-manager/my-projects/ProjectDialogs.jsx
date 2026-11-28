import React, { useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";

const STATUS_OPTIONS = [
  { value: "PLANNED", label: "Planned" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "DELAYED", label: "Delayed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const URGENCY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "EMERGENCY", label: "Emergency / critical" },
];

export function UpdateStatusModal({ isOpen, project, onClose, submitting, onSubmit }) {
  const [status, setStatus] = useState(project?.status || "IN_PROGRESS");
  const [reason, setReason] = useState("");

  return (
    <CreateEditModal
      isOpen={isOpen}
      onClose={onClose}
      title="Update project status"
      subtitle={project?.projectName || project?.name}
      submitLabel="Save status"
      submitting={submitting}
      maxWidth="max-w-md"
      onSubmit={() => onSubmit({ status, reason: reason.trim() })}
    >
      <FormField label="New status" required>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={`w-full ${FIELD} font-semibold`}>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Reason" helperText="Shared with the project history and the site engineer.">
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why is the status changing?"
          className={`w-full ${FIELD}`}
        />
      </FormField>
    </CreateEditModal>
  );
}

export function RequestEngineerModal({ isOpen, project, onClose, submitting, onSubmit }) {
  const [numberOfEngineers, setNumberOfEngineers] = useState(1);
  const [urgency, setUrgency] = useState("MEDIUM");
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);

  const submit = () => {
    if (!reason.trim()) {
      setError("Add a short reason so the General Manager can prioritise the request.");
      return;
    }
    onSubmit({
      numberOfEngineers: Math.min(10, Math.max(1, parseInt(numberOfEngineers, 10) || 1)),
      urgency,
      reason: reason.trim(),
    });
  };

  return (
    <CreateEditModal
      isOpen={isOpen}
      onClose={onClose}
      title="Request additional site engineer"
      subtitle={project?.projectName || project?.name}
      submitLabel="Submit request"
      submitting={submitting}
      maxWidth="max-w-md"
      onSubmit={submit}
    >
      <FormField label="Engineers needed" required>
        <input
          type="number"
          min="1"
          max="10"
          value={numberOfEngineers}
          onChange={(e) => setNumberOfEngineers(e.target.value)}
          className={`w-full ${FIELD} font-mono`}
        />
      </FormField>
      <FormField label="Urgency" required>
        <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className={`w-full ${FIELD} font-semibold`}>
          {URGENCY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Reason" required error={error}>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Explain why this project needs more site coverage…"
          className={`w-full ${FIELD}`}
        />
      </FormField>
    </CreateEditModal>
  );
}