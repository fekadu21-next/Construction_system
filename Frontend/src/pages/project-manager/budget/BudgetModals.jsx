import React from "react";
import { CreateEditModal, DetailDrawer, FormField, StatusBadge } from "../../../components/common/index.js";
import { formatDate, formatETB } from "../../../lib/format.js";

export function ExpenseFormModal({ state, setState, projects, submitting, onClose, onSubmit }) {
  return (
    <CreateEditModal
      isOpen={state.isOpen}
      onClose={onClose}
      title="Record Expense"
      submitLabel="Record expense"
      submitting={submitting}
      onSubmit={onSubmit}
    >
      <div className="space-y-3">
        <FormField label="Project" required>
          <select
            value={state.projectId}
            onChange={(e) => setState((prev) => ({ ...prev, projectId: e.target.value }))}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
          >
            <option value="">Select Project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Description" required>
          <input
            type="text"
            value={state.description}
            onChange={(e) => setState((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Expense description..."
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Category" required>
            <select
              value={state.category}
              onChange={(e) => setState((prev) => ({ ...prev, category: e.target.value }))}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="MATERIALS">Materials</option>
              <option value="LABOR">Labor</option>
              <option value="EQUIPMENT">Equipment</option>
              <option value="TRANSPORTATION">Transportation</option>
              <option value="OTHER">Other</option>
            </select>
          </FormField>

          <FormField label="Amount (ETB)" required>
            <input
              type="number"
              step="any"
              min="0.01"
              value={state.amount}
              onChange={(e) => setState((prev) => ({ ...prev, amount: e.target.value }))}
              placeholder="0.00"
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
          </FormField>
        </div>

        <FormField label="Expense Date" required>
          <input
            type="date"
            value={state.expenseDate}
            onChange={(e) => setState((prev) => ({ ...prev, expenseDate: e.target.value }))}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </FormField>

        <FormField label="Notes">
          <textarea
            rows={2}
            value={state.notes}
            onChange={(e) => setState((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Invoice reference or notes..."
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function BudgetAdjustmentModal({ state, setState, submitting, onClose, onSubmit }) {
  return (
    <CreateEditModal
      isOpen={state.isOpen}
      onClose={onClose}
      title="Request Budget Adjustment"
      submitLabel="Submit request"
      submitting={submitting}
      onSubmit={onSubmit}
    >
      <div className="space-y-3">
        <FormField label="Current Budget">
          <input
            type="text"
            readOnly
            value={formatETB(state.currentBudget)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold cursor-not-allowed"
          />
        </FormField>

        <FormField label="Requested New Budget (ETB)" required>
          <input
            type="number"
            step="any"
            min="1"
            value={state.requestedNewBudget}
            onChange={(e) => setState((prev) => ({ ...prev, requestedNewBudget: e.target.value }))}
            placeholder="Enter new proposed budget"
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
          />
        </FormField>

        {state.requestedNewBudget && (
          <div className="p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-xs font-semibold flex justify-between">
            <span className="text-slate-600 dark:text-slate-400">Adjustment Amount:</span>
            <span className="font-mono text-blue-700 dark:text-cyan-400 font-bold">
              {formatETB(Number(state.requestedNewBudget) - Number(state.currentBudget))}
            </span>
          </div>
        )}

        <FormField label="Reason & Justification" required>
          <textarea
            rows={3}
            value={state.reason}
            onChange={(e) => setState((prev) => ({ ...prev, reason: e.target.value }))}
            placeholder="Explain scope changes or variations..."
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function ExpenseDetailDrawer({ expense, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(expense)}
      onClose={onClose}
      title={expense?.description || "Expense Voucher Details"}
      subtitle={`Voucher ID: ${expense?.id?.substring(0, 8)}`}
      badge={<StatusBadge status={expense?.approvalStatus || expense?.status} />}
    >
      {expense && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
            <div>
              <span className="text-[11px] text-slate-400 block">Amount</span>
              <span className="font-mono text-base font-black text-slate-900 dark:text-white">
                {formatETB(expense.amount)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Category</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{expense.category}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Date</span>
              <span className="text-xs text-slate-700 dark:text-slate-300">
                {formatDate(expense.expenseDate)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Project</span>
              <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">
                {expense.project?.projectName || "Construction Project"}
              </span>
            </div>
          </div>

          {expense.notes && (
            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Notes</h5>
              <p className="text-slate-600 dark:text-slate-400 text-xs">{expense.notes}</p>
            </div>
          )}
        </div>
      )}
    </DetailDrawer>
  );
}
