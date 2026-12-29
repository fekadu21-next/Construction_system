import { useMemo, useState } from "react";
import { X, SlidersHorizontal, AlertTriangle, ArrowUp, ArrowDown, Repeat2 } from "lucide-react";
import { CATEGORY_META, formatCurrency } from "./budgetUtils.js";

const CATEGORY_KEYS = ["MATERIAL", "EQUIPMENT", "WORKFORCE", "OTHER", "CONTINGENCY"];
const MODES = [
  { key: "INCREASE", label: "Increase", icon: ArrowUp, hint: "Add funds to a category and total budget" },
  { key: "DECREASE", label: "Decrease", icon: ArrowDown, hint: "Reduce a category and total budget" },
  { key: "REALLOCATE", label: "Reallocate", icon: Repeat2, hint: "Move funds between categories; total unchanged" },
];

export default function BudgetAdjustModal({
  project,
  allocations = {},
  actualByCategory = {},
  totalBudget = 0,
  totalActualExpenses = 0,
  currency = "ETB",
  isDark,
  saving = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const [mode, setMode] = useState("INCREASE");
  const [category, setCategory] = useState("MATERIAL");
  const [toCategory, setToCategory] = useState("EQUIPMENT");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  const amountNum = Number(amount || 0);
  const currentCategoryBudget = Number(allocations[category] || 0);
  const currentCategoryActual = Number(actualByCategory[category] || 0);

  const preview = useMemo(() => {
    const value = Number.isFinite(amountNum) && amountNum > 0 ? amountNum : 0;
    let newCategoryBudget = currentCategoryBudget;
    let newTotalBudget = Number(totalBudget || 0);
    let destinationNewBudget = null;

    if (mode === "INCREASE") {
      newCategoryBudget = currentCategoryBudget + value;
      newTotalBudget = Number(totalBudget || 0) + value;
    } else if (mode === "DECREASE") {
      newCategoryBudget = Math.max(0, currentCategoryBudget - value);
      newTotalBudget = Math.max(0, Number(totalBudget || 0) - value);
    } else {
      newCategoryBudget = Math.max(0, currentCategoryBudget - value);
      destinationNewBudget = Number(allocations[toCategory] || 0) + value;
    }
    return { newCategoryBudget, newTotalBudget, destinationNewBudget };
  }, [mode, amountNum, currentCategoryBudget, totalBudget, allocations, toCategory]);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setLocalError("");
    if (nextMode === "REALLOCATE") {
      const fallbackDestination = CATEGORY_KEYS.find((key) => key !== category) || "EQUIPMENT";
      setToCategory(fallbackDestination);
    }
  };

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    if (nextCategory === toCategory) {
      const fallback = CATEGORY_KEYS.find((key) => key !== nextCategory) || "EQUIPMENT";
      setToCategory(fallback);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setLocalError("Adjustment amount must be greater than zero.");
      return;
    }
    if (!reason.trim()) {
      setLocalError("A reason is required for budget adjustments.");
      return;
    }
    if (mode !== "INCREASE") {
      if (amountNum > currentCategoryBudget + 0.001) {
        setLocalError(
          `Cannot ${mode === "DECREASE" ? "decrease" : "reallocate"} more than the ${CATEGORY_META[category].label} budget (${formatCurrency(currentCategoryBudget, currency)}).`
        );
        return;
      }
      if (preview.newCategoryBudget < currentCategoryActual - 0.01) {
        setLocalError(
          `${CATEGORY_META[category].label} budget cannot go below its actual expenses (${formatCurrency(currentCategoryActual, currency)}).`
        );
        return;
      }
      if (mode === "DECREASE" && preview.newTotalBudget < Number(totalActualExpenses || 0) - 0.01) {
        setLocalError(
          `Total budget cannot be reduced below total actual expenses (${formatCurrency(totalActualExpenses, currency)}).`
        );
        return;
      }
    }
    if (mode === "REALLOCATE" && category === toCategory) {
      setLocalError("Source and destination categories must be different.");
      return;
    }

    onSubmit({
      projectId: project?.id,
      mode,
      category,
      toCategory: mode === "REALLOCATE" ? toCategory : undefined,
      amount: amountNum,
      reason: reason.trim(),
    });
  };

  const labelClass = "block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5";
  const inputClass = `w-full rounded-xl border px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-white placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400"
  }`;
  const readOnlyClass = `w-full rounded-xl border px-3 py-2.5 text-sm font-bold tabular-nums ${
    isDark
      ? "bg-slate-800/60 border-slate-700 text-slate-200"
      : "bg-slate-50 border-slate-200 text-slate-700"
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
            <div className="h-8 w-8 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-300 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Adjust Budget</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {project?.projectName || project?.name || "Project"} budget modification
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
          <div className="grid grid-cols-3 gap-2">
            {MODES.map(({ key, label, icon: Icon, hint }) => {
              const active = mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleModeChange(key)}
                  title={hint}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-bold transition-colors ${
                    active
                      ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-700"
                      : isDark
                      ? "border-slate-700 text-slate-400 hover:bg-slate-800"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-2">
            {MODES.find((item) => item.key === mode)?.hint}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>
                {mode === "REALLOCATE" ? "From Category" : "Category"}
              </label>
              <select
                value={category}
                onChange={(event) => handleCategoryChange(event.target.value)}
                className={inputClass}
              >
                {CATEGORY_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_META[key].label}
                  </option>
                ))}
              </select>
            </div>
            {mode === "REALLOCATE" ? (
              <div>
                <label className={labelClass}>To Category</label>
                <select
                  value={toCategory}
                  onChange={(event) => setToCategory(event.target.value)}
                  className={inputClass}
                >
                  {CATEGORY_KEYS.filter((key) => key !== category).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_META[key].label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className={labelClass}>Adjustment Amount ({currency})</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  className={`${inputClass} text-right`}
                  autoFocus
                />
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Current Budget</label>
            <div className={`${readOnlyClass} flex items-center justify-between`}>
              <span>{CATEGORY_META[category].label}</span>
              <span>{formatCurrency(currentCategoryBudget, currency)}</span>
            </div>
            <p className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Actual expenses in this category: {formatCurrency(currentCategoryActual, currency)}
            </p>
          </div>

          {mode === "REALLOCATE" && (
            <div>
              <label className={labelClass}>Amount to Move ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
                className={`${inputClass} text-right`}
                autoFocus
              />
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-3 space-y-1.5 text-xs font-semibold">
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
              <span>
                New {CATEGORY_META[category].label} Budget
              </span>
              <span
                className={`tabular-nums font-bold ${
                  preview.newCategoryBudget < currentCategoryActual - 0.01
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-900 dark:text-white"
                }`}
              >
                {formatCurrency(preview.newCategoryBudget, currency)}
              </span>
            </div>
            {mode === "REALLOCATE" && (
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                <span>New {CATEGORY_META[toCategory].label} Budget</span>
                <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                  {formatCurrency(preview.destinationNewBudget, currency)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
              <span>New Total Budget</span>
              <span
                className={`tabular-nums font-bold ${
                  preview.newTotalBudget < Number(totalActualExpenses || 0) - 0.01
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-900 dark:text-white"
                }`}
              >
                {formatCurrency(preview.newTotalBudget, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px]">
              <span>Total Actual Expenses</span>
              <span className="tabular-nums">{formatCurrency(totalActualExpenses, currency)}</span>
            </div>
          </div>

          <div>
            <label className={labelClass}>Reason (required)</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this budget adjustment is needed..."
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-sm shadow-blue-600/25 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Apply Adjustment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
