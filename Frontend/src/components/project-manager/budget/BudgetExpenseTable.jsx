import { useMemo, useState } from "react";
import {
  ReceiptText,
  Search,
  Filter,
  Pencil,
  Undo2,
  Lock,
  Paperclip,
} from "lucide-react";
import {
  formatCurrency,
  formatDate,
  getApprovalBadge,
  getCategoryMeta,
} from "./budgetUtils.js";

const CATEGORY_FILTERS = [
  { value: "ALL", label: "All Categories" },
  { value: "MATERIAL", label: "Material" },
  { value: "EQUIPMENT", label: "Equipment" },
  { value: "WORKFORCE", label: "Workforce" },
  { value: "OTHER", label: "Other" },
];

export default function BudgetExpenseTable({
  expenses = [],
  total = 0,
  currency = "ETB",
  isDark,
  onEdit,
  onReverse,
  onAddOtherExpense,
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return expenses.filter((expense) => {
      if (category !== "ALL" && String(expense.categoryKey).toUpperCase() !== category) {
        return false;
      }
      if (startDate || endDate) {
        const dateValue = expense.date ? new Date(expense.date) : null;
        if (!dateValue || Number.isNaN(dateValue.getTime())) return false;
        if (startDate) {
          const start = new Date(`${startDate}T00:00:00`);
          if (dateValue < start) return false;
        }
        if (endDate) {
          const end = new Date(`${endDate}T23:59:59.999`);
          if (dateValue > end) return false;
        }
      }
      if (!query) return true;
      return [expense.expenseId, expense.name, expense.categoryLabel, expense.relatedActivity, expense.source]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [expenses, search, category, startDate, endDate]);

  const inputClass = `rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-700 placeholder:text-slate-400 shadow-xs"
  }`;

  return (
    <div
      className={`rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <ReceiptText className="w-4 h-4 text-teal-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Expenses</h2>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {filtered.length === total ? `${total}` : `${filtered.length} of ${total}`}{" "}
            {total === 1 ? "record" : "records"}
          </span>
        </div>
        {onAddOtherExpense && (
          <button
            type="button"
            onClick={onAddOtherExpense}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 dark:text-amber-300 dark:bg-amber-950/60 dark:hover:bg-amber-900/50 transition-colors self-start lg:self-auto"
          >
            + Add Other Expense
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-slate-100 dark:border-slate-800">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search expense, activity, source..."
            className={`${inputClass} w-full pl-8`}
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filter by category"
            className={`${inputClass} pl-8 pr-7 appearance-none`}
          >
            {CATEGORY_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <input
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          aria-label="From date"
          className={inputClass}
        />
        <span className="text-[10px] font-bold text-slate-400">to</span>
        <input
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          aria-label="To date"
          className={inputClass}
        />
        {(search || category !== "ALL" || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("ALL");
              setStartDate("");
              setEndDate("");
            }}
            className="text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-14 px-4">
          <ReceiptText className="w-6 h-6 text-slate-400 mb-2" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {expenses.length === 0 ? "No expenses recorded" : "No matching expenses"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
            {expenses.length === 0
              ? "Confirmed purchases, equipment costs, approved worklogs and manual Other expenses will appear here automatically."
              : "Try adjusting your search, category, or date filters."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto [scrollbar-width:thin]">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead
              className={`sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider ${
                isDark ? "bg-slate-900/95 text-slate-400" : "bg-slate-50 text-slate-500"
              }`}
            >
              <tr>
                <th className="px-4 py-3">Expense ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Related Activity</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((expense) => {
                const meta = getCategoryMeta(expense.categoryKey);
                const reversed = String(expense.status || "").toUpperCase() === "REVERSED";
                return (
                  <tr
                    key={expense.id}
                    className={`transition-colors ${
                      reversed
                        ? "opacity-55"
                        : "hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {expense.expenseId || "â€”"}
                    </td>
                    <td className="px-4 py-3 max-w-[260px]">
                      <span
                        className={`block truncate text-xs font-semibold ${
                          reversed
                            ? "line-through text-slate-500 dark:text-slate-400"
                            : "text-slate-800 dark:text-slate-100"
                        }`}
                        title={expense.name || expense.description || "â€”"}
                      >
                        {expense.name || expense.description || "â€”"}
                      </span>
                      {expense.notes && (
                        <span
                          className="block truncate text-[10px] font-medium text-slate-400 dark:text-slate-500"
                          title={expense.notes}
                        >
                          {expense.notes}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        {expense.categoryLabel || meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 max-w-[160px] truncate">
                      {expense.relatedActivity || "â€”"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(expense.amount, expense.currency || currency)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {formatDate(expense.date)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {!expense.isManual && <Lock className="w-2.5 h-2.5" />}
                          {expense.source || "Expense"}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${getApprovalBadge(
                            expense.status
                          )}`}
                        >
                          {String(expense.status || "APPROVED").replaceAll("_", " ")}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      {reversed ? (
                        <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          Reversed
                        </span>
                      ) : expense.isManual && expense.editable ? (
                        <div className="inline-flex items-center gap-1.5">
                          {expense.receiptUrl && (
                            <a
                              href={expense.receiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="View receipt"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onEdit?.(expense)}
                            title="Edit expense"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold text-teal-600 bg-teal-50 hover:bg-teal-100 dark:text-teal-300 dark:bg-teal-950/50 dark:hover:bg-teal-900/50"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onReverse?.(expense)}
                            title="Reverse expense"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 dark:text-rose-300 dark:bg-rose-950/50 dark:hover:bg-rose-900/50"
                          >
                            <Undo2 className="w-3 h-3" />
                            Reverse
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          <Lock className="w-3 h-3" />
                          Auto
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
