import React, { useState } from "react";
import CreateEditModal from "./CreateEditModal.jsx";
import FormField from "./FormField.jsx";
import { FIELD } from "./surface.js";

const ACTIVE = {
  success: "bg-emerald-600 border-emerald-600 text-white",
  warning: "bg-amber-600 border-amber-600 text-white",
  danger: "bg-rose-600 border-rose-600 text-white",
  primary: "bg-blue-600 border-blue-600 text-white",
};
const IDLE =
  "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800";

export function SummaryLine({ label, children }) {
  return (
    <p>
      <span className="font-bold text-slate-800 dark:text-slate-200">{label}: </span>
      <span className="text-slate-600 dark:text-slate-400">{children}</span>
    </p>
  );
}

/**
 * decisions: [{ value, label, tone }]; omit for a notes-only dialog.
 * notesRequired and submitLabel may be a value or a function of the chosen decision.
 */
export default function DecisionModal({
  title,
  subtitle,
  summary,
  decisions,
  notesLabel = "Notes",
  notesPlaceholder,
  notesRequired = false,
  submitLabel = "Confirm",
  submitting = false,
  maxWidth = "max-w-lg",
  onClose,
  onSubmit,
}) {
  const [decision, setDecision] = useState(decisions?.[0]?.value ?? null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const resolve = (v) => (typeof v === "function" ? v(decision) : v);
  const required = resolve(notesRequired);

  const submit = () => {
    if (required && !notes.trim()) return setError(`Please fill in “${notesLabel}”.`);
    setError("");
    onSubmit({ decision, notes: notes.trim() });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      submitLabel={resolve(submitLabel)}
      submitting={submitting}
      onSubmit={submit}
      maxWidth={maxWidth}
    >
      {summary && (
        <div className="space-y-1 rounded-lg border border-slate-200/80 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
          {summary}
        </div>
      )}

      {decisions && (
        <FormField label="Decision" required>
          <div role="radiogroup" aria-label="Decision" className="flex gap-2.5">
            {decisions.map((d) => (
              <button
                key={d.value}
                type="button"
                role="radio"
                aria-checked={decision === d.value}
                onClick={() => setDecision(d.value)}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                  decision === d.value ? ACTIVE[d.tone ?? "primary"] : IDLE
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </FormField>
      )}

      <FormField label={notesLabel} required={required}>
        <textarea
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={notesPlaceholder}
          aria-label={notesLabel}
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