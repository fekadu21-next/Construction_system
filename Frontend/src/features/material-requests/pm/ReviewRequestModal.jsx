import React, { useState } from "react";
import { CreateEditModal, FormField, FIELD } from "../../../components/common/index.js";
import { formatETB } from "../../../lib/format.js";

const DECISIONS = [
  { value: "APPROVE", label: "Approve full request" },
  { value: "PARTIAL_APPROVE", label: "Approve partially (set quantities)" },
  { value: "REQUEST_CHANGES", label: "Request changes from the engineer" },
  { value: "REJECT", label: "Reject requisition" },
];
const NOTES_REQUIRED = new Set(["REQUEST_CHANGES", "REJECT"]);

export default function ReviewRequestModal({ request, initialDecision = "APPROVE", submitting, onClose, onSubmit }) {
  const [decision, setDecision] = useState(initialDecision);
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(request.items.map((item) => [item.id, String(item.quantity)]))
  );
  const [error, setError] = useState("");

  // Partial approval needs line items to set quantities on.
  const options = request.items.length ? DECISIONS : DECISIONS.filter((d) => d.value !== "PARTIAL_APPROVE");

  const submit = () => {
    if (NOTES_REQUIRED.has(decision) && !notes.trim()) {
      return setError("Please explain your decision so the engineer knows why.");
    }

    let approvedItems;
    if (decision === "PARTIAL_APPROVE") {
      approvedItems = request.items.map((item) => ({ id: item.id, approvedQuantity: Number(quantities[item.id]) }));
      const invalid = approvedItems.some(
        (a, i) => Number.isNaN(a.approvedQuantity) || a.approvedQuantity < 0 || a.approvedQuantity > request.items[i].quantity
      );
      if (invalid || approvedItems.every((a) => a.approvedQuantity === 0)) {
        return setError("Each quantity must be between 0 and the requested amount, and at least one must be above 0.");
      }
    }

    setError("");
    onSubmit({ decision, notes: notes.trim(), approvedItems });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Review material requisition"
      subtitle={`Request #${request.number} · ${request.projectName}`}
      submitLabel="Submit decision"
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-xl"
    >
      <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-semibold text-slate-900 dark:text-white">{request.summary || "No item summary."}</p>
        {request.justification && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Reason: {request.justification}</p>
        )}
        {request.estimatedCost != null && (
          <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Estimated cost: {formatETB(request.estimatedCost)}
          </p>
        )}
      </div>

      <FormField label="Decision" required>
        <select value={decision} onChange={(e) => setDecision(e.target.value)} className={`${FIELD} w-full font-bold`}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FormField>

      {decision === "PARTIAL_APPROVE" && (
        <fieldset className="space-y-2">
          {request.items.map((item) => (
            <label
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800"
            >
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-900 dark:text-white">{item.name}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  Requested: {item.quantity} {item.unit}
                </span>
              </span>
              <input
                type="number"
                min="0"
                max={item.quantity}
                step="any"
                value={quantities[item.id]}
                onChange={(e) => setQuantities((q) => ({ ...q, [item.id]: e.target.value }))}
                aria-label={`Approved quantity for ${item.name}`}
                className={`${FIELD} w-28 font-mono`}
              />
            </label>
          ))}
        </fieldset>
      )}

      <FormField label="Remarks" required={NOTES_REQUIRED.has(decision)}>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Delivery instructions, supplier requirements or the reason for your decision..."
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