// pages/project-manager/dashboard/ReviewReportModal.jsx
import React, { useState } from "react";
import { CreateEditModal, FormField, FIELD } from "../../../components/common/index.js";

export default function ReviewReportModal({ report, submitting, onClose, onSubmit }) {
  const [decision, setDecision] = useState("REVIEWED");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (decision === "FLAGGED" && !notes.trim()) {
      return setError("Add a note explaining what needs clarification.");
    }
    setError("");
    onSubmit({ decision, notes: notes.trim() });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Review site progress report"
      subtitle={`${report.projectName} · by ${report.submittedBy}`}
      submitLabel="Confirm review"
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-lg"
    >
      <FormField label="Outcome" required>
        <select value={decision} onChange={(e) => setDecision(e.target.value)} className={`${FIELD} w-full font-bold`}>
          <option value="REVIEWED">Acknowledge and mark reviewed</option>
          <option value="FLAGGED">Flag for technical clarification</option>
        </select>
      </FormField>

      <FormField label="Feedback" required={decision === "FLAGGED"}>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Technical feedback, milestone alignment or instructions for the engineer..."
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