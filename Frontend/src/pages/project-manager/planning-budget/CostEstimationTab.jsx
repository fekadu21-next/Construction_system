import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, DollarSign, Layers, Save } from "lucide-react";
import { FormField, StatisticsCard } from "../../../components/common/index.js";

export default function CostEstimationTab({ budgetSummary, allocForm, setAllocForm, isClosed, saving, fmtMoney, onSave }) {
  const totalAllocatedInput = useMemo(
    () =>
      Number(allocForm.laborBudget || 0) +
      Number(allocForm.materialsBudget || 0) +
      Number(allocForm.equipmentBudget || 0) +
      Number(allocForm.transportationBudget || 0) +
      Number(allocForm.subcontractorBudget || 0) +
      Number(allocForm.overheadBudget || 0) +
      Number(allocForm.otherBudget || 0) +
      Number(allocForm.contingencyReserve || 0),
    [allocForm]
  );

  if (!budgetSummary) return null;

  const approvedLimit = budgetSummary.project.approvedProjectBudget || 0;
  const exceedsBudget = totalAllocatedInput > approvedLimit + 0.01;

  const fields = [
    { key: "laborBudget", label: `Labor (Est: ${fmtMoney(budgetSummary.estimatedCosts.laborCost)})` },
    { key: "materialsBudget", label: `Materials (Est: ${fmtMoney(budgetSummary.estimatedCosts.materialCost)})` },
    { key: "equipmentBudget", label: `Equipment (Est: ${fmtMoney(budgetSummary.estimatedCosts.equipmentCost)})` },
    { key: "transportationBudget", label: "Transportation" },
    { key: "subcontractorBudget", label: "Subcontractors" },
    { key: "overheadBudget", label: "Indirect / Overhead" },
    { key: "otherBudget", label: `Other Direct (Est: ${fmtMoney(budgetSummary.estimatedCosts.otherDirectCost)})` },
    { key: "contingencyReserve", label: "Contingency Reserve" },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!exceedsBudget) onSave();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatisticsCard title="Approved Budget" value={fmtMoney(approvedLimit)} icon={DollarSign} color="blue" />
        <StatisticsCard title="Est. Cost (from Plan)" value={fmtMoney(budgetSummary.estimatedCosts.totalEstimatedCost)} icon={Layers} color="indigo" />
        <StatisticsCard title="Total Allocated" value={fmtMoney(budgetSummary.totalAllocated)} icon={CheckCircle2} color="emerald" />
        <StatisticsCard title="Unallocated Buffer" value={fmtMoney(budgetSummary.unallocatedBudget)} icon={AlertTriangle} color="amber" />
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">Budget Category Allocations</h3>
            <p className="text-xs text-slate-500">
              Resource plan estimates are distinct from financial allocations. Saving creates a new preserved budget version.
            </p>
          </div>
          <div className={`text-sm font-bold ${exceedsBudget ? "text-rose-600" : "text-emerald-600"}`}>
            Allocated: {fmtMoney(totalAllocatedInput)} / {fmtMoney(approvedLimit)}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {fields.map((f) => (
            <FormField key={f.key} label={f.label}>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={isClosed}
                value={allocForm[f.key]}
                onChange={(e) => setAllocForm((p) => ({ ...p, [f.key]: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
          ))}
        </div>

        {!isClosed && (
          <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
            <div className="flex-1 min-w-[240px]">
              <FormField label="Allocation / Revision Note">
                <input
                  value={allocForm.reason}
                  onChange={(e) => setAllocForm((p) => ({ ...p, reason: e.target.value }))}
                  placeholder="e.g. Initial baseline allocation"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </FormField>
            </div>
            <button
              type="submit"
              disabled={saving || exceedsBudget}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Budget Allocation"}
            </button>
          </div>
        )}
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="text-base font-bold mb-3">Preserved Budget Versions & Revision History</h3>
        {budgetSummary.revisions?.length === 0 ? (
          <p className="text-sm text-slate-500">No budget versions recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {budgetSummary.revisions.map((rev) => (
              <div key={rev.id} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
                <div>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-600 mr-2">
                    v{rev.version || 1}
                  </span>
                  <span className="font-semibold">{rev.reason}</span>
                  <p className="text-xs text-slate-500 mt-0.5">{new Date(rev.revisionDate).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{fmtMoney(rev.revisedBudget)}</p>
                  <p className="text-xs text-slate-500">Prev: {fmtMoney(rev.previousBudget)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
