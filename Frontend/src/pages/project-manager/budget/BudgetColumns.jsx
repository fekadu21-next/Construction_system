import React from "react";
import { Eye } from "lucide-react";
import { Button, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const etb = (value) => `ETB ${Number(value || 0).toLocaleString()}`;

export function budgetColumns({ onRequestAdjustment }) {
  return [
    {
      key: "name",
      label: "Project",
      sortable: true,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{row.name || row.projectName}</div>
          <div className="font-mono text-[11px] text-slate-400">{row.code || row.projectCode}</div>
        </div>
      ),
    },
    {
      key: "plannedBudget",
      label: "Allocated budget",
      sortable: true,
      align: "right",
      render: (row) => <span className="font-mono text-xs font-bold">{etb(row.plannedBudget || row.budget)}</span>,
    },
    {
      key: "actualExpenses",
      label: "Actual expenses",
      sortable: true,
      sortKey: "actualExpenditure",
      align: "right",
      render: (row) => <span className="font-mono text-xs font-semibold">{etb(row.actualExpenditure)}</span>,
    },
    {
      key: "remainingBudget",
      label: "Remaining",
      sortable: true,
      align: "right",
      render: (row) => {
        const remaining = Number(
          row.remainingBudget ?? Number(row.plannedBudget || 0) - Number(row.actualExpenditure || 0)
        );
        return (
          <span className={`font-mono text-xs font-bold ${remaining <= 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {etb(remaining)}
          </span>
        );
      },
    },
    {
      key: "utilization",
      label: "Utilization",
      sortable: true,
      render: (row) => {
        const util = row.utilization ?? 0;
        const barClass = util > 100 ? "bg-rose-500" : util > 85 ? "bg-amber-500" : "bg-blue-600";
        return (
          <div className="w-28 space-y-1">
            <div className="text-[11px] font-bold">{util}%</div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${barClass}`} style={{ width: `${Math.min(100, Math.max(0, util))}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        const util = row.utilization ?? 0;
        return <StatusBadge status={util > 100 ? "OVER_BUDGET" : util > 85 ? "BUDGET_WARNING" : "HEALTHY"} />;
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <Button size="sm" variant="outline" onClick={() => onRequestAdjustment(row)}>
          Request adjustment
        </Button>
      ),
    },
  ];
}

export function expenseColumns({ onView }) {
  return [
    {
      key: "id",
      label: "Expense ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.id?.substring(0, 8).toUpperCase() || "EXP-01"}
        </span>
      ),
    },
    { key: "project", label: "Project", render: (row) => row.project?.projectName || "Construction project" },
    { key: "category", label: "Category", render: (row) => row.category?.replace(/_/g, " ") || "GENERAL" },
    {
      key: "amount",
      label: "Amount",
      align: "right",
      sortable: true,
      render: (row) => <span className="font-mono text-xs font-bold">{etb(row.amount)}</span>,
    },
    { key: "date", label: "Date", sortable: true, sortKey: "expenseDate", render: (row) => formatDate(row.expenseDate) },
    { key: "recordedBy", label: "Recorded by", render: (row) => row.recordedBy?.fullName || "Site project team" },
    { key: "status", label: "Approval", sortable: true, render: (row) => <StatusBadge status={row.approvalStatus || row.status || "APPROVED"} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(row)} aria-label="View expense" />
      ),
    },
  ];
}