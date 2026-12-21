import React, { useState } from "react";
import { AlertTriangle, DollarSign, PiggyBank, Plus, Receipt, Wallet } from "lucide-react";
import { Button, DataTable, PageShell, ProjectFilter, RefreshButton, StatGrid, Tabs } from "../../components/common/index.js";
import { formatETB } from "../../lib/format.js";
import { toDateInput } from "../../lib/dates.js";
import { useBudgetExpenses } from "./budget/useBudgetExpenses.js";
import { budgetColumns, expenseColumns } from "./budget/BudgetColumns.jsx";
import { BudgetAdjustmentModal, ExpenseDetailDrawer, ExpenseFormModal } from "./budget/BudgetModals.jsx";

const TABS = [
  { id: "budgets", label: "Project budgets", icon: Wallet },
  { id: "expenses", label: "Expenses", icon: Receipt },
];

const EMPTY_EXPENSE = () => ({
  isOpen: false,
  projectId: "",
  description: "",
  category: "MATERIALS",
  amount: "",
  expenseDate: toDateInput(),
  notes: "",
});

const EMPTY_ADJUSTMENT = () => ({
  isOpen: false,
  projectId: "",
  currentBudget: 0,
  requestedNewBudget: "",
  reason: "",
});

export default function PMBudgetExpensesPage() {
  const b = useBudgetExpenses();
  const [activeTab, setActiveTab] = useState("budgets");
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [expenseModal, setExpenseModal] = useState(EMPTY_EXPENSE);
  const [adjustmentModal, setAdjustmentModal] = useState(EMPTY_ADJUSTMENT);

  const kpis = [
    { title: "Total budget", value: formatETB(b.totals.totalBudget), subtitle: "Allocated across projects", icon: Wallet, color: "blue" },
    { title: "Total spent", value: formatETB(b.totals.totalSpent), subtitle: `${b.totals.utilization}% utilization`, icon: DollarSign, color: "amber" },
    { title: "Remaining", value: formatETB(b.totals.remaining), subtitle: "Available balance", icon: PiggyBank, color: "emerald" },
    {
      title: "Over budget",
      value: b.totals.overBudgetCount,
      subtitle: "Projects exceeding limit",
      icon: AlertTriangle,
      color: b.totals.overBudgetCount > 0 ? "rose" : "slate",
    },
  ];

  const requestAdjustment = (row) => {
    const current = Number(row.plannedBudget || row.budget || 0);
    setAdjustmentModal({
      isOpen: true,
      projectId: row.id,
      currentBudget: current,
      requestedNewBudget: current ? (current * 1.1).toFixed(0) : "",
      reason: "",
    });
  };

  return (
    <PageShell
      title="Budget & Expenses"
      subtitle="Track budget utilization, record expenses and request budget adjustments."
      actions={
        <>
          <ProjectFilter projects={b.projects} value={b.selectedProjectId} onChange={b.setSelectedProjectId} />
          <RefreshButton onClick={b.query.reload} loading={b.query.loading} />
          <Button icon={Plus} onClick={() => setExpenseModal((prev) => ({ ...prev, isOpen: true }))}>
            Record expense
          </Button>
        </>
      }
      toast={b.toast}
      onDismissToast={b.dismissToast}
      query={b.query}
    >
      <StatGrid items={kpis} />
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} label="Budget sections" />

      {activeTab === "budgets" && (
        <DataTable
          title="Project financial performance"
          columns={budgetColumns({ onRequestAdjustment: requestAdjustment })}
          data={b.projectBudgetList}
          searchPlaceholder="Search project budgets…"
          searchFields={["name", "code"]}
          emptyTitle="No project budgets"
          emptyDescription="No budgets have been allocated yet."
        />
      )}

      {activeTab === "expenses" && (
        <DataTable
          title="Project expenses"
          columns={expenseColumns({ onView: setSelectedExpense })}
          data={b.filteredExpenses}
          searchPlaceholder="Search expenses…"
          searchFields={["project.projectName", "category", "description"]}
          emptyTitle="No expenses recorded"
          emptyDescription="Recorded project expenses will appear here."
        />
      )}

      <ExpenseFormModal
        state={expenseModal}
        setState={setExpenseModal}
        projects={b.projects}
        submitting={b.busy}
        onClose={() => setExpenseModal((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={async () => {
          if (await b.saveExpense(expenseModal)) {
            setExpenseModal((prev) => ({ ...prev, isOpen: false, description: "", amount: "", notes: "" }));
          }
        }}
      />

      <BudgetAdjustmentModal
        state={adjustmentModal}
        setState={setAdjustmentModal}
        submitting={b.busy}
        onClose={() => setAdjustmentModal((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={async () => {
          if (await b.saveAdjustment(adjustmentModal)) {
            setAdjustmentModal((prev) => ({ ...prev, isOpen: false, reason: "" }));
          }
        }}
      />

      <ExpenseDetailDrawer expense={selectedExpense} onClose={() => setSelectedExpense(null)} />
    </PageShell>
  );
}