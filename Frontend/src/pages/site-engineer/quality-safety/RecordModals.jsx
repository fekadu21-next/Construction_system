import React, { useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";
import { INSPECTION_STATUSES, INSPECTION_TYPES, ISSUE_CATEGORIES, SEVERITIES } from "./constants.js";

export function InspectionModal({ submitting, onClose, onSubmit }) {
  const [values, setValues] = useState({
    title: "",
    inspectionType: "ROUTINE",
    status: "PASSED",
    findings: "",
    correctiveActionRequired: false,
  });
  const [error, setError] = useState(null);
  const set = (patch) => setValues((prev) => ({ ...prev, ...patch }));

  const submit = () => {
    if (!values.title.trim()) {
      setError("Enter an inspection title.");
      return;
    }
    setError(null);
    onSubmit({ ...values, title: values.title.trim() });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Record quality inspection"
      submitLabel="Save inspection"
      submitting={submitting}
      onSubmit={submit}
    >
      <FormField label="Inspection title" required error={error}>
        <input
          type="text"
          value={values.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. Foundation rebar & concrete slump check"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Inspection type">
          <select value={values.inspectionType} onChange={(e) => set({ inspectionType: e.target.value })} className={`w-full ${FIELD}`}>
            {INSPECTION_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Result">
          <select value={values.status} onChange={(e) => set({ status: e.target.value })} className={`w-full ${FIELD}`}>
            {INSPECTION_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <FormField label="Findings & observations">
        <textarea
          rows={3}
          value={values.findings}
          onChange={(e) => set({ findings: e.target.value })}
          placeholder="Measurements, defects or observations from the inspection…"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={values.correctiveActionRequired}
          onChange={(e) => set({ correctiveActionRequired: e.target.checked })}
          className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500/40"
        />
        Corrective action required
      </label>
    </CreateEditModal>
  );
}

export function IssueModal({ submitting, onClose, onSubmit }) {
  const [values, setValues] = useState({
    title: "",
    category: "SAFETY",
    severity: "MEDIUM",
    location: "",
    description: "",
  });
  const [error, setError] = useState(null);
  const set = (patch) => setValues((prev) => ({ ...prev, ...patch }));

  const submit = () => {
    if (!values.title.trim() || !values.description.trim()) {
      setError("Add an issue title and description.");
      return;
    }
    setError(null);
    onSubmit({
      ...values,
      title: values.title.trim(),
      description: values.description.trim(),
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Report site issue / safety incident"
      submitLabel="Submit issue"
      submitting={submitting}
      onSubmit={submit}
    >
      <FormField label="Issue title" required error={error}>
        <input
          type="text"
          value={values.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. Missing guardrail on 2nd floor scaffolding"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Category">
          <select value={values.category} onChange={(e) => set({ category: e.target.value })} className={`w-full ${FIELD}`}>
            {ISSUE_CATEGORIES.map((option) => (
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
      <FormField label="Location on site">
        <input
          type="text"
          value={values.location}
          onChange={(e) => set({ location: e.target.value })}
          placeholder="e.g. Block B, Level 2"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <FormField label="Description" required>
        <textarea
          rows={3}
          value={values.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="Describe the issue, its impact and any immediate action taken…"
          className={`w-full ${FIELD}`}
        />
      </FormField>
    </CreateEditModal>
  );
}