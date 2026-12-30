import { useMemo, useState } from "react";
import { X, PlusCircle, AlertTriangle } from "lucide-react";
import { CATEGORY_META, formatCurrency } from "./budgetUtils.js";

const CATEGORY_KEYS = ["MATERIAL", "EQUIPMENT", "WORKFORCE", "OTHER", "CONTINGENCY"];

export default function BudgetSetModal({
  project,
  currency = "ETB",
  isDark,
  saving = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const [totalBudget, setTotalBudget] = useState("");
  const [allocations, setAllocations] = useState({
    MATERIAL: "",
    EQUIPMENT: "",
    WORKFORCE: "",
    OTHER: "",
    CONTINGENCY: "",
  });
  const [description, setDescription] = useState("");
  const [localError, setLocalError] = useState("");

  const total = Number(totalBudget || 0);
  const allocated = useMemo(
    () => CATEGORY_KEYS.reduce((sum, key) => sum + Number(allocations[key] || 0), 0),
    [allocations]
  );
  const unallocated = total - allocated;
  const allocationExceedsTotal = allocated > total + 0.001;

  const updateAllocation = (key, value) => {
    setAllocations((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
    if (!Number.isFinite(total) || total <= 0) {
      setLocalError("Total budget must be greater than zero.");
      return;
    }
    for (const key of CATEGORY_KEYS) {
      const value = Number(allocations[key] || 0);
      if (!Number.isFinite(value) || value < 0) {
        setLocalError(`${CATEGORY_META[key].label} allocation must be a non-negative number.`);
        return;
      }
    }
    if (allocationExceedsTotal) {
      setLocalError("Category allocations cannot exceed the total budget.");
      return;
    }
    onSubmit({
      totalBudget: total,
      allocations: Object.fromEntries(
        CATEGORY_KEYS.map((key) => [key, Number(allocations[key] || 0)])
      ),
      description: description.trim(),
    });
  };

  const labelClass = "block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5";
  const inputClass = `w-full rounded-xl border px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-white placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400"
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
              <PlusCircle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Set Project Budget</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Initial budget for {project?.projectName || project?.name || "this project"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className={labelClass}>Total Budget ({currency})</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={totalBudget}
              onChange={(event) => setTotalBudget(event.target.value)}
              placeholder="e.g. 5000000"
              className={inputClass}
              autoFocus
            />
          </div>

          <div className="space-y-2.5">
            <p className={labelClass}>Category Allocations</p>
            {CATEGORY_KEYS.map((key) => {
              const meta = CATEGORY_META[key];
              return (
                <div key={key} className="flex items-center gap-3">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <label className="flex-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {meta.label}
                    {key === "CONTINGENCY" && (
                      <span className="block text-[10px] font-medium text-slate-400">
                        Reserved for unforeseen costs
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={allocations[key]}
                    onChange={(event) => updateAllocation(key, event.target.value)}
                    placeholder="0"
                    className={`${inputClass} w-40 text-right`}
                  />
                </div>
              );
            })}
          </div>

          <div
            className={`rounded-xl border px-3.5 py-3 text-xs font-semibold ${
              allocationExceedsTotal
                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
                : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <span>Total Allocated</span>
              <span className="tabular-nums font-bold">{formatCurrency(allocated, currency)}</span>
            </div>
            <div className="flex items-center justify-between mt-1">
              <span>Unallocated</span>
              <span className="tabular-nums font-bold">
                {formatCurrency(Math.max(0, unallocated), currency)}
              </span>
            </div>
            {allocationExceedsTotal && (
              <p className="mt-1.5 text-[11px] font-bold">
                Allocations exceed the total budget by {formatCurrency(Math.abs(unallocated), currency)}.
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Description / Note</label>
            <textarea
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional note for the budget history..."
              className={inputClass}
            />
          </div>

          {(localError || error) && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{localError || error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors disabled:opacity-50 ${
                isDark
                  ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-sm shadow-emerald-600/25 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Budget"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
