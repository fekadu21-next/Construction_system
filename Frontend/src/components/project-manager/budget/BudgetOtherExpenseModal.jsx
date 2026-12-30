import { useState } from "react";
import { X, ReceiptText, AlertTriangle, Paperclip, Trash2 } from "lucide-react";
import { formatCurrency, toDateInputValue } from "./budgetUtils.js";

const EXPENSE_TYPES = [
  { value: "MISCELLANEOUS", label: "Miscellaneous" },
  { value: "PERMIT_FEE", label: "Permit / Regulatory Fee" },
  { value: "LABOR_ALLOWANCE", label: "Allowance" },
  { value: "TRANSPORT", label: "Transport / Haulage" },
  { value: "UTILITY", label: "Utilities" },
  { value: "INSURANCE", label: "Insurance" },
  { value: "PROFESSIONAL_SERVICE", label: "Professional Service" },
  { value: "OTHER_EXPENSE", label: "Other Expense" },
];

const MAX_RECEIPT_BYTES = 1.5 * 1024 * 1024;

export default function BudgetOtherExpenseModal({
  mode = "add",
  expense = null,
  project,
  activities = [],
  currency = "ETB",
  isDark,
  saving = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const isEdit = mode === "edit";
  const [title, setTitle] = useState(expense?.name || expense?.description || "");
  const [expenseType, setExpenseType] = useState(
    String(expense?.expenseType || "MISCELLANEOUS").toUpperCase()
  );
  const [amount, setAmount] = useState(expense?.amount ? String(expense.amount) : "");
  const [expenseDate, setExpenseDate] = useState(
    toDateInputValue(expense?.date || new Date())
  );
  const [activityId, setActivityId] = useState(expense?.activityId || "");
  const [description, setDescription] = useState(expense?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(expense?.receiptUrl || "");
  const [receiptName, setReceiptName] = useState(expense?.receiptUrl ? "Attached receipt" : "");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  const inputClass = `w-full rounded-xl border px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-white placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400"
  }`;
  const labelClass = "block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5";

  const handleReceiptChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_RECEIPT_BYTES) {
      setLocalError("Receipt file is too large. Please attach an image or PDF under 1.5 MB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptUrl(typeof reader.result === "string" ? reader.result : "");
      setReceiptName(file.name);
      setLocalError("");
    };
    reader.onerror = () => setLocalError("Unable to read the selected receipt file.");
    reader.readAsDataURL(file);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
    if (title.trim().length < 2) {
      setLocalError("Expense title must be at least 2 characters.");
      return;
    }
    const amountNum = Number(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setLocalError("Expense amount must be greater than zero.");
      return;
    }
    if (!expenseDate) {
      setLocalError("Select an expense date.");
      return;
    }
    if (isEdit && !reason.trim()) {
      setLocalError("A reason is required to edit an expense.");
      return;
    }
    onSubmit({
      title: title.trim(),
      expenseType,
      amount: amountNum,
      expenseDate,
      activityId: activityId || null,
      description: description.trim() || null,
      receiptUrl: receiptUrl || null,
      ...(isEdit ? { reason: reason.trim() } : {}),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEdit ? "Edit Other Expense" : "Add Other Expense"}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Manual expense for the Other category Â· {project?.projectName || project?.name || "Project"}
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
          {expense?.expenseId && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Expense ID</span>
              <span className="font-mono">{expense.expenseId}</span>
            </div>
          )}

          <div>
            <label className={labelClass}>Expense Title</label>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Municipal building permit fee"
              className={inputClass}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Expense Type</label>
              <select
                value={expenseType}
                onChange={(event) => setExpenseType(event.target.value)}
                className={inputClass}
              >
                {EXPENSE_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
                {!EXPENSE_TYPES.some((item) => item.value === expenseType) && (
                  <option value={expenseType}>{expenseType}</option>
                )}
              </select>
            </div>
            <div>
              <label className={labelClass}>Amount ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
                className={`${inputClass} text-right`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Expense Date</label>
              <input
                type="date"
                value={expenseDate}
                onChange={(event) => setExpenseDate(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Related Activity (Optional)</label>
              <select
                value={activityId}
                onChange={(event) => setActivityId(event.target.value)}
                className={inputClass}
              >
                <option value="">No specific activity</option>
                {activities.map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Description (Optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Additional details about this expense..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Receipt Attachment (Optional)</label>
            {receiptUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5">
                <a
                  href={receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline truncate"
                >
                  <Paperclip className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{receiptName || "View receipt"}</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptUrl("");
                    setReceiptName("");
                  }}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  title="Remove receipt"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label
                className={`flex items-center justify-center gap-2 rounded-xl border border-dashed px-3.5 py-3 cursor-pointer text-xs font-semibold transition-colors ${
                  isDark
                    ? "border-slate-700 text-slate-400 hover:bg-slate-800/60"
                    : "border-slate-300 text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Attach image or PDF (max 1.5 MB)</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleReceiptChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {isEdit && (
            <div>
              <label className={labelClass}>Reason for Change (required)</label>
              <textarea
                rows={2}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Explain why this expense is being edited..."
                className={inputClass}
              />
            </div>
          )}

          {isEdit && expense?.amount && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Current amount: {formatCurrency(expense.amount, currency)}
            </p>
          )}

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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-sm shadow-amber-500/25 disabled:opacity-50"
            >
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Record Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
