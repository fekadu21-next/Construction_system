import React from "react";
import { CreateEditModal, DetailDrawer, FormField } from "../../../components/common/index.js";

const DOC_CATEGORIES = ["BOQ", "DRAWING", "SPECIFICATION", "SUPPORTING", "OTHER"];
const EXPENSE_CATEGORIES = ["LABOR", "MATERIALS", "EQUIPMENT", "TRANSPORTATION", "SUBCONTRACTOR", "OVERHEAD", "OTHER"];

export function ProjectInfoModal({ state, setState, currency, loading, onClose, onSubmit }) {
  return (
    <CreateEditModal isOpen={state.isOpen} onClose={onClose} title="Update Project Scope & Client Info" onSubmit={onSubmit} loading={loading}>
      <div className="space-y-3">
        <FormField label="Client Name">
          <input
            value={state.clientName}
            onChange={(e) => setState((p) => ({ ...p, clientName: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
        <FormField label={`Contract Value (${currency})`}>
          <input
            type="number"
            min="0"
            step="0.01"
            value={state.contractValue}
            onChange={(e) => setState((p) => ({ ...p, contractValue: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
        <FormField label="Scope Summary">
          <textarea
            rows={3}
            value={state.scopeSummary}
            onChange={(e) => setState((p) => ({ ...p, scopeSummary: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function DocumentModal({ state, setState, loading, onClose, onSubmit }) {
  return (
    <CreateEditModal isOpen={state.isOpen} onClose={onClose} title="Add Planning Document" onSubmit={onSubmit} loading={loading}>
      <div className="space-y-3">
        <FormField label="Document Title" required>
          <input
            required
            value={state.title}
            onChange={(e) => setState((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Structural BOQ Rev 1"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
        <FormField label="Category" required>
          <select
            value={state.category}
            onChange={(e) => setState((p) => ({ ...p, category: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          >
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="File URL / Reference" required>
          <input
            required
            value={state.fileUrl}
            onChange={(e) => setState((p) => ({ ...p, fileUrl: e.target.value }))}
            placeholder="https://... or /uploads/..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
        <FormField label="Version">
          <input
            value={state.version}
            onChange={(e) => setState((p) => ({ ...p, version: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function ResourcePlanModal({ state, setState, currency, loading, onClose, onSubmit }) {
  return (
    <CreateEditModal
      isOpen={state.isOpen}
      onClose={onClose}
      title={state.isEdit ? "Revise Resource Requirement" : "Add Resource Requirement"}
      onSubmit={onSubmit}
      loading={loading}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Category" required>
            <select
              disabled={state.isEdit}
              value={state.category}
              onChange={(e) => setState((p) => ({ ...p, category: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            >
              <option value="LABOR">Labor</option>
              <option value="MATERIAL">Material</option>
              <option value="EQUIPMENT">Equipment</option>
              <option value="OTHER">Other Cost</option>
            </select>
          </FormField>
          <FormField label="Name / Trade / Type" required>
            <input
              required
              value={state.name}
              onChange={(e) => setState((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Masons, Portland Cement, Excavator"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        </div>
        <FormField label="Specification / Sub-category">
          <input
            value={state.specification}
            onChange={(e) => setState((p) => ({ ...p, specification: e.target.value }))}
            placeholder="Grade 42.5N, 20-ton crawler, etc."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
        <div className="grid grid-cols-3 gap-3">
          <FormField label="Quantity" required>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={state.plannedQuantity}
              onChange={(e) => setState((p) => ({ ...p, plannedQuantity: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label="Unit" required>
            <input
              required
              value={state.unit}
              onChange={(e) => setState((p) => ({ ...p, unit: e.target.value }))}
              placeholder="bags, m3, workers"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label={`Unit Rate (${currency})`} required>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={state.estimatedUnitRate}
              onChange={(e) => setState((p) => ({ ...p, estimatedUnitRate: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        </div>
        {(state.category === "LABOR" || state.category === "EQUIPMENT") && (
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Expected Duration (Days)">
              <input
                type="number"
                min="1"
                value={state.expectedDuration}
                onChange={(e) => setState((p) => ({ ...p, expectedDuration: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
            {state.category === "EQUIPMENT" && (
              <FormField label="Ownership">
                <select
                  value={state.ownershipType}
                  onChange={(e) => setState((p) => ({ ...p, ownershipType: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                >
                  <option value="OWNED">Owned</option>
                  <option value="RENTED">Rented</option>
                  <option value="LEASED">Leased</option>
                  <option value="SUBCONTRACTOR">Subcontractor-Provided</option>
                </select>
              </FormField>
            )}
          </div>
        )}
        {state.isEdit && (
          <FormField label="Revision Reason" required>
            <input
              required
              value={state.revisionReason}
              onChange={(e) => setState((p) => ({ ...p, revisionReason: e.target.value }))}
              placeholder="Reason for revising baseline estimate"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        )}
      </div>
    </CreateEditModal>
  );
}

export function PlanningExpenseModal({ state, setState, currency, loading, onClose, onSubmit }) {
  return (
    <CreateEditModal isOpen={state.isOpen} onClose={onClose} title="Record Project Expense" onSubmit={onSubmit} loading={loading}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Category" required>
            <select
              value={state.category}
              onChange={(e) => setState((p) => ({ ...p, category: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Expense Date" required>
            <input
              type="date"
              required
              value={state.expenseDate}
              onChange={(e) => setState((p) => ({ ...p, expenseDate: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        </div>
        <FormField label="Description" required>
          <input
            required
            value={state.description}
            onChange={(e) => setState((p) => ({ ...p, description: e.target.value }))}
            placeholder="Expense description"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label={`Amount (${currency})`} required>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={state.amount}
              onChange={(e) => setState((p) => ({ ...p, amount: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label="Reference / Receipt No.">
            <input
              value={state.referenceNumber}
              onChange={(e) => setState((p) => ({ ...p, referenceNumber: e.target.value }))}
              placeholder="INV-2026-001"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        </div>
      </div>
    </CreateEditModal>
  );
}

export function ResourceHistoryDrawer({ resource, fmtMoney, onClose }) {
  return (
    <DetailDrawer isOpen={Boolean(resource)} onClose={onClose} title={resource ? `Revision History: ${resource.name}` : ""}>
      {resource && (
        <div className="space-y-3">
          {(Array.isArray(resource.revisionHistory) ? resource.revisionHistory : []).map((h, i) => (
            <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm">
              <div className="flex justify-between font-bold">
                <span>
                  v{h.version} — {h.action}
                </span>
                <span>{fmtMoney(h.estimatedTotalCost)}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{h.reason}</p>
              <p className="text-[11px] text-slate-400 mt-1">{new Date(h.changedAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </DetailDrawer>
  );
}
