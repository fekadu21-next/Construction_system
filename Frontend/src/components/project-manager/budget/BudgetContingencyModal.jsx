import { useMemo, useState } from "react";
import { X, ArrowRightLeft, AlertTriangle } from "lucide-react";
import { CATEGORY_META, formatCurrency } from "./budgetUtils.js";

const DESTINATIONS = ["MATERIAL", "EQUIPMENT", "WORKFORCE", "OTHER"];

export default function BudgetContingencyModal({
  project,
  availableContingency = 0,
  allocations = {},
  currency = "ETB",
  isDark,
  saving = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const [toCategory, setToCategory] = useState("MATERIAL");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  const amountNum = Number(amount || 0);
  const remainingContingency = useMemo(
    () => Number(availableContingency || 0) - (Number.isFinite(amountNum) && amountNum > 0 ? amountNum : 0),
    [availableContingency, amountNum]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setLocalError("Transfer amount must be greater than zero.");
      return;
    }
    if (amountNum > Number(availableContingency || 0) + 0.001) {
      setLocalError(
        `Transfer amount exceeds available contingency (${formatCurrency(availableContingency, currency)}).`
      );
      return;
    }
    if (!reason.trim()) {
      setLocalError("A reason is required for contingency transfers.");
      return;
    }
    onSubmit({
      projectId: project?.id,
      toCategory,
      amount: amountNum,
      reason: reason.trim(),
    });
  };

  const labelClass = "block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5";
  const inputClass = `w-full rounded-xl border px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-white placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400"
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div
        className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Transfer Contingency</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Move reserved funds to an active budget category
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
          <div className="rounded-xl border border-pink-200 dark:border-pink-900/50 bg-pink-50 dark:bg-pink-950/30 px-3.5 py-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-300">
                Available Contingency
              </p>
              <p className="text-lg font-black tabular-nums text-pink-700 dark:text-pink-200">
                {formatCurrency(availableContingency, currency)}
              </p>
            </div>
            <span className="text-[10px] font-semibold text-pink-600/80 dark:text-pink-300/80 max-w-[150px] text-right">
              Total project budget stays unchanged
            </span>
          </div>

          <div>
            <label className={labelClass}>Destination Category</label>
            <select
              value={toCategory}
              onChange={(event) => setToCategory(event.target.value)}
              className={inputClass}
            >
              {DESTINATIONS.map((key) => (
                <option key={key} value={key}>
                  {CATEGORY_META[key].label} — current {formatCurrency(allocations[key] || 0, currency)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Transfer Amount ({currency})</label>
            <input
              type="number"
              min="0"
              step="0.01"
              max={availableContingency}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
              className={`${inputClass} text-right`}
              autoFocus
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-3 space-y-1.5 text-xs font-semibold">
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
              <span>New Contingency Balance</span>
              <span
                className={`tabular-nums font-bold ${
                  remainingContingency < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-900 dark:text-white"
                }`}
              >
                {formatCurrency(Math.max(0, remainingContingency), currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
              <span>New {CATEGORY_META[toCategory].label} Budget</span>
              <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                {formatCurrency(
                  Number(allocations[toCategory] || 0) +
                    (Number.isFinite(amountNum) && amountNum > 0 ? amountNum : 0),
                  currency
                )}
              </span>
            </div>
          </div>

          <div>
            <label className={labelClass}>Reason (required)</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why contingency is being released..."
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 shadow-sm shadow-violet-600/25 disabled:opacity-50"
            >
              {saving ? "Transferring..." : "Transfer Funds"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
