import { useState } from "react";
import { X, Undo2, AlertTriangle } from "lucide-react";
import { formatCurrency } from "./budgetUtils.js";

export default function BudgetReasonModal({
  title = "Reverse Expense",
  description = "",
  confirmLabel = "Confirm",
  amount = null,
  currency = "ETB",
  isDark,
  saving = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  const inputClass = `w-full rounded-xl border px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-white placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400"
  }`;

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
    if (!reason.trim()) {
      setLocalError("A reason is required.");
      return;
    }
    onSubmit(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center">
              <Undo2 className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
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
          {description && (
            <p className="text-xs text-slate-600 dark:text-slate-300">{description}</p>
          )}
          {amount !== null && amount !== undefined && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>Expense amount</span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(amount, currency)}
              </span>
            </div>
          )}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Reason (required)
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this expense is being reversed..."
              className={inputClass}
              autoFocus
            />
          </div>

          {(localError || error) && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{localError || error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm shadow-rose-600/25 disabled:opacity-50"
            >
              {saving ? "Processing..." : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
