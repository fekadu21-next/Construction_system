import React from "react";
import { AlertTriangle, CheckCircle2, DollarSign, Layers, Plus, Receipt } from "lucide-react";
import { DataTable, StatisticsCard, StatusBadge } from "../../../components/common/index.js";

const EXPENSE_CATEGORIES = ["LABOR", "MATERIALS", "EQUIPMENT", "TRANSPORTATION", "SUBCONTRACTOR", "OVERHEAD", "OTHER"];

export default function ExpenseMonitoringTab({
  expenseData,
  isClosed,
  fmtMoney,
  search,
  onSearch,
  categoryFilter,
  onCategoryFilter,
  onOpenRecord,
}) {
  if (!expenseData) return null;

  const columns = [
    { key: "referenceNumber", label: "Reference", render: (e) => <span className="font-mono text-xs">{e.referenceNumber || "—"}</span> },
    { key: "expenseDate", label: "Date", render: (e) => new Date(e.expenseDate).toLocaleDateString() },
    { key: "category", label: "Category", render: (e) => <StatusBadge status={e.category} /> },
    { key: "description", label: "Description" },
    { key: "amount", label: "Amount", render: (e) => <span className="font-bold">{fmtMoney(e.amount)}</span> },
    { key: "recordedBy", label: "Recorded By", render: (e) => e.recordedBy?.fullName || "System" },
    { key: "approvalStatus", label: "Status", render: (e) => <StatusBadge status={e.approvalStatus || e.status} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatisticsCard title="Approved Budget" value={fmtMoney(expenseData.summary.approvedBudget)} icon={DollarSign} color="blue" />
        <StatisticsCard title="Actual Expenses" value={fmtMoney(expenseData.summary.actualExpenses)} icon={Receipt} color="rose" />
        <StatisticsCard title="Committed (POs)" value={fmtMoney(expenseData.summary.committedCosts)} icon={Layers} color="amber" />
        <StatisticsCard title="Remaining Budget" value={fmtMoney(expenseData.summary.remainingBudget)} icon={CheckCircle2} color="emerald" />
        <StatisticsCard
          title="Budget Variance"
          value={fmtMoney(expenseData.summary.variance)}
          icon={AlertTriangle}
          color={expenseData.summary.variance >= 0 ? "emerald" : "rose"}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="text-base font-bold mb-3">Cost Category Breakdown (Allocated vs Actual)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {expenseData.categoryBreakdown.map((c) => {
            const pct = c.allocated > 0 ? Math.min(100, Math.round((c.actual / c.allocated) * 100)) : 0;
            return (
              <div key={c.category} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span>{c.category}</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-1.5">
                  <div className={`h-full ${c.actual > c.allocated && c.allocated > 0 ? "bg-rose-500" : "bg-blue-500"}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Actual: {fmtMoney(c.actual)} / {fmtMoney(c.allocated)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search expenses..."
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            >
              <option value="ALL">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          {!isClosed && (
            <button
              onClick={onOpenRecord}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Record Expense
            </button>
          )}
        </div>

        <DataTable columns={columns} data={expenseData.expenses || []} emptyTitle="No expenses recorded" emptyDescription="No expenses have been recorded for this project yet." />
      </div>
    </div>
  );
}
