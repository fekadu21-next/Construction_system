import React, { useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";
import { ISSUE_STATUS_EDIT, SEVERITIES } from "./constants.js";

export function ReviewReportModal({ report, submitting, onClose, onSubmit }) {
  const [decision, setDecision] = useState("APPROVED");
  const [comments, setComments] = useState("");

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Review progress report"
      subtitle={report?.reportTitle}
      submitLabel={decision === "APPROVED" ? "Approve report" : "Request revision"}
      submitting={submitting}
      maxWidth="max-w-lg"
      onSubmit={() => onSubmit({ decision, comments: comments.trim() })}
    >
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{report?.reportTitle || "Report"}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Submitted by {report?.siteEngineer?.fullName || "site engineer"}
        </p>
      </div>
      <FormField label="Decision" required>
        <select value={decision} onChange={(e) => setDecision(e.target.value)} className={`w-full ${FIELD} font-semibold`}>
          <option value="APPROVED">Approve</option>
          <option value="REVISION_REQUESTED">Request revision</option>
        </select>
      </FormField>
      <FormField
        label="Comments"
        required={decision === "REVISION_REQUESTED"}
        helperText="The site engineer sees these comments."
      >
        <textarea
          rows={3}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder={decision === "APPROVED" ? "Optional acknowledgement…" : "What needs to be corrected or clarified?"}
          className={`w-full ${FIELD}`}
        />
      </FormField>
    </CreateEditModal>
  );
}

export function IssueActionModal({ issue, submitting, onClose, onSubmit }) {
  const [values, setValues] = useState({
    status: issue?.status || "OPEN",
    severity: issue?.severity || "MEDIUM",
    targetDate: issue?.targetDate ? String(issue.targetDate).slice(0, 10) : "",
    pmDecision: issue?.pmDecision || "",
    correctiveAction: issue?.correctiveAction || "",
  });
  const set = (patch) => setValues((prev) => ({ ...prev, ...patch }));

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Update issue"
      subtitle={issue?.title}
      submitLabel="Save changes"
      submitting={submitting}
      maxWidth="max-w-lg"
      onSubmit={() => onSubmit(values)}
    >
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Status">
          <select value={values.status} onChange={(e) => set({ status: e.target.value })} className={`w-full ${FIELD}`}>
            {ISSUE_STATUS_EDIT.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Severity">
          <select value={values.severity} onChange={(e) => set({ severity: e.target.value })} className={`w-full ${FIELD}`}>
            {SEVERITIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <FormField label="Target resolution date">
        <input
          type="date"
          value={values.targetDate}
          onChange={(e) => set({ targetDate: e.target.value })}
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <FormField label="PM decision">
        <textarea
          rows={2}
          value={values.pmDecision}
          onChange={(e) => set({ pmDecision: e.target.value })}
          placeholder="Your decision on this issue…"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <FormField label="Corrective action required">
        <textarea
          rows={2}
          value={values.correctiveAction}
          onChange={(e) => set({ correctiveAction: e.target.value })}
          placeholder="What the site team must do…"
          className={`w-full ${FIELD}`}
        />
      </FormField>
    </CreateEditModal>
  );
}