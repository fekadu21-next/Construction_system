import { useState } from "react";
import { AlertTriangle, PlusCircle, Repeat2, X } from "lucide-react";
import { CATEGORY_META, formatCurrency } from "./budgetUtils.js";

const CATEGORY_ROWS = Object.entries(CATEGORY_META);

function buildInitialAmounts(prefill = {}) {
  return Object.fromEntries(
    CATEGORY_ROWS.map(([key]) => [key, prefill[key] ? String(prefill[key]) : ""])
  );
}

export default function BudgetAllocationModal({
  mode = "ALLOCATE",
  project,
  initialAmounts,
  currentTotal = 0,
  actualExpenses = 0,
  currency = "ETB",
  isDark,
  saving = false,
  error = "",
  onClose,
  onSave,
}) {
  const isReallocation = mode === "REALLOCATE";
  const [amounts, setAmounts] = useState(() => buildInitialAmounts(initialAmounts));
  const [note, setNote] = useState("");

  const total = Object.values(amounts).reduce(
    (sum, value) => sum + (Number(value) || 0),
    0
  );
  const canSubmit = total > 0 && !saving;

  const handleAmountChange = (key, value) => {
    const cleaned = value.replace(/[^0-9.]/g, "");
    setAmounts((current) => ({ ...current, [key]: cleaned }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    const payload = Object.fromEntries(
      CATEGORY_ROWS.map(([key]) => [key, Number(amounts[key]) || 0])
    );
    onSave(payload, note.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span
              className={`h-10 w-10 rounded-xl flex items-center justify-center text-white shadow-sm ${
                isReallocation
                  ? "bg-gradient-to-tr from-indigo-600 to-blue-500 shadow-indigo-600/30"
                  : "bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-emerald-600/30"
              }`}
            >
              {isReallocation ? <Repeat2 className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
            </span>
            <div>
              <h3 className="text-base font-bold">
                {isReallocation ? "Reallocate Project Budget" : "Allocate Project Budget"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {project?.name || project?.projectName || "Project"}
                {project?.code || project?.projectCode ? ` · ${project.code || project.projectCode}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close allocation dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isReallocation
              ? "Adjust the approved amount for each category. Saving records a new revision and keeps the previous allocation in history."
              : "Set an approved amount for each category. Categories left at zero receive no allocation."}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CATEGORY_ROWS.map(([key, meta]) => (
              <label key={key} className="block">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
                  {meta.label}
                </span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 pointer-events-none">
                    {currency}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={amounts[key]}
                    onChange={(event) => handleAmountChange(key, event.target.value)}
                    placeholder="0"
                    className={`w-full pl-12 pr-3 py-2 rounded-xl border text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      isDark
                        ? "bg-slate-900/80 border-slate-700 text-white placeholder-slate-600"
                        : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
                    }`}
                  />
                </div>
              </label>
            ))}
          </div>

          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              {isReallocation ? "Reason for reallocation (optional)" : "Allocation note (optional)"}
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={
                isReallocation
                  ? "e.g. additional materials for the foundation review"
                  : "e.g. baseline allocation approved for site mobilisation"
              }
              className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark
                  ? "bg-slate-900/80 border-slate-700 text-white placeholder-slate-600"
                  : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
              }`}
            />
          </label>

          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border ${
              isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isReallocation ? (
                <span>
                  Current allocation:{" "}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {formatCurrency(currentTotal, currency)}
                  </strong>
                  {" · "}Actual spend:{" "}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {formatCurrency(actualExpenses, currency)}
                  </strong>
                </span>
              ) : (
                <span>Approved actual spend to date: {formatCurrency(actualExpenses, currency)}</span>
              )}
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">New total</span>
              <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(total, currency)}
              </p>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 p-5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              isDark ? "bg-slate-800 text-slate-200 hover:bg-slate-700" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className={`px-5 py-2 rounded-xl text-white text-xs font-bold shadow-sm transition-all ${
              canSubmit
                ? isReallocation
                  ? "bg-indigo-600 hover:bg-indigo-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
                : "bg-slate-400 dark:bg-slate-700 cursor-not-allowed"
            }`}
          >
            {saving
              ? "Saving..."
              : isReallocation
              ? "Save Reallocation"
              : "Allocate Budget"}
          </button>
        </div>
      </form>
    </div>
  );
}
