import React, { useState, useEffect, useMemo } from "react";
import {
  DollarSign,
  Wallet,
  PiggyBank,
  AlertTriangle,
  TrendingUp,
  Plus,
  Eye,
  FileText,
  Calendar,
  Building2,
  Receipt,
  FileSpreadsheet,
} from "lucide-react";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function PMBudgetExpensesPage() {
  // Active Tab: "budgets" | "expenses"
  const [activeTab, setActiveTab] = useState("budgets");

  // Primary Data
  const [budgetData, setBudgetData] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Drawers & Modals
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedExpense, setSelectedExpense] = useState(null);

  // Create Expense Modal
  const [expenseModal, setExpenseModal] = useState({
    isOpen: false,
    projectId: "",
    description: "",
    category: "MATERIALS",
    amount: "",
    expenseDate: new Date().toISOString().split("T")[0],
    receiptUrl: "",
    notes: "",
  });
  const [submittingExpense, setSubmittingExpense] = useState(false);

  // Budget Adjustment Form Modal
  const [adjustmentModal, setAdjustmentModal] = useState({
    isOpen: false,
    projectId: "",
    currentBudget: 0,
    requestedNewBudget: "",
    reason: "",
    documentUrl: "",
  });
  const [submittingAdjustment, setSubmittingAdjustment] = useState(false);

  // Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchFinancialData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;

      const [bRes, expRes, projRes] = await Promise.all([
        projectManagerService.getBudget(params),
        projectManagerService.getExpenses(params),
        projectManagerService.getProjects(),
      ]);

      if (bRes && bRes.success) {
        setBudgetData(bRes.data);
      } else {
        setError(bRes?.error || "Failed to load project financial records.");
      }

      if (expRes && expRes.success) {
        setExpenses(expRes.data.expenses || expRes.data || []);
      }

      if (projRes && projRes.success) {
        setProjects(projRes.data.projects || []);
      }
    } catch {
      setError("Failed to communicate with finance ledger service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinancialData();
  }, [selectedProjectId]);

  // Project budget rows
  const projectBudgetList = useMemo(() => {
    const list = budgetData?.projectSummary || budgetData?.budgetVsActual || [];
    if (list.length > 0) return list;

    return projects.map((p) => {
      const planned = Number(p.plannedBudget || p.budget || 0);
      const spent = Number(p.actualExpenditure || 0);
      const remaining = Math.max(0, planned - spent);
      const util = planned > 0 ? parseFloat(((spent / planned) * 100).toFixed(1)) : 0;
      return {
        id: p.id,
        code: p.projectCode || p.code,
        name: p.projectName || p.name,
        plannedBudget: planned,
        actualExpenditure: spent,
        remainingBudget: remaining,
        utilization: util,
        status: util > 100 ? "OVER_BUDGET" : util > 85 ? "LOW_STOCK" : "HEALTHY",
      };
    });
  }, [budgetData, projects]);

  // Top 5 Statistics (Part 2.J)
  const statistics = useMemo(() => {
    const s = budgetData?.summary || {};
    const totalAllocated = s.totalBudget || s.totalPlannedBudget || projectBudgetList.reduce((acc, p) => acc + Number(p.plannedBudget || 0), 0);
    const totalExpenses = s.totalExpenses || s.actualExpenditure || projectBudgetList.reduce((acc, p) => acc + Number(p.actualExpenditure || 0), 0);
    const remaining = Math.max(0, totalAllocated - totalExpenses);
    const util = totalAllocated > 0 ? parseFloat(((totalExpenses / totalAllocated) * 100).toFixed(1)) : 0;
    const overBudget = projectBudgetList.filter((p) => (p.utilization ?? 0) > 100).length;

    return {
      totalAllocated,
      totalExpenses,
      remaining,
      utilization: util,
      overBudget,
    };
  }, [budgetData, projectBudgetList]);

  // Create Expense Submit
  const handleSaveExpense = async () => {
    const { projectId, description, category, amount, expenseDate, notes } = expenseModal;
    const amt = parseFloat(amount);
    if (!projectId || !description.trim() || isNaN(amt) || amt <= 0) {
      showFeedback("error", "Please provide project, description, and a valid amount greater than zero.");
      return;
    }

    setSubmittingExpense(true);
    try {
      const res = await api.post("/api/accountant/expenses", {
        projectId,
        description: description.trim(),
        category,
        amount: amt,
        expenseDate,
        notes: notes.trim() || undefined,
      });

      if (res.data && res.data.success) {
        showFeedback("success", "Expense voucher recorded successfully.");
        setExpenseModal({
          isOpen: false,
          projectId: "",
          description: "",
          category: "MATERIALS",
          amount: "",
          expenseDate: new Date().toISOString().split("T")[0],
          receiptUrl: "",
          notes: "",
        });
        await fetchFinancialData();
      } else {
        showFeedback("error", res.data?.message || "Failed to record expense.");
      }
    } catch (err) {
      showFeedback("error", err.response?.data?.message || "Failed to record expense.");
    } finally {
      setSubmittingExpense(false);
    }
  };

  // Budget Adjustment Submit
  const handleSaveAdjustment = async () => {
    const { projectId, currentBudget, requestedNewBudget, reason } = adjustmentModal;
    const newBudget = parseFloat(requestedNewBudget);
    if (!projectId || isNaN(newBudget) || newBudget <= 0 || !reason.trim()) {
      showFeedback("error", "Please fill in project, requested new budget, and a reason.");
      return;
    }

    setSubmittingAdjustment(true);
    try {
      const adjustmentAmount = newBudget - currentBudget;
      const res = await projectManagerService.createBudgetAdjustmentRequest({
        projectId,
        currentBudget,
        requestedAmount: adjustmentAmount,
        proposedBudget: newBudget,
        reason: reason.trim(),
      });

      if (res && res.success) {
        showFeedback("success", "Budget adjustment request submitted for review.");
        setAdjustmentModal({
          isOpen: false,
          projectId: "",
          currentBudget: 0,
          requestedNewBudget: "",
          reason: "",
          documentUrl: "",
        });
        await fetchFinancialData();
      } else {
        showFeedback("error", res?.error || "Failed to submit budget adjustment.");
      }
    } catch {
      showFeedback("error", "An error occurred while submitting budget adjustment.");
    } finally {
      setSubmittingAdjustment(false);
    }
  };

  // Columns: Table 1 - Project Budget Table
  const budgetColumns = [
    {
      key: "name",
      label: "Project",
      sortable: true,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.name || row.projectName}
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            {row.code || row.projectCode}
          </div>
        </div>
      ),
    },
    {
      key: "plannedBudget",
      label: "Allocated Budget",
      sortable: true,
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
          ETB {Number(row.plannedBudget || row.budget || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "actualExpenses",
      label: "Actual Expenses",
      sortable: true,
      sortKey: "actualExpenditure",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
          ETB {Number(row.actualExpenditure || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "remainingBudget",
      label: "Remaining Budget",
      sortable: true,
      align: "right",
      render: (row) => {
        const remaining = Number(row.remainingBudget ?? (Number(row.plannedBudget || 0) - Number(row.actualExpenditure || 0)));
        return (
          <span
            className={`font-mono text-xs font-bold ${remaining <= 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
              }`}
          >
            ETB {remaining.toLocaleString()}
          </span>
        );
      },
    },
    {
      key: "utilization",
      label: "Utilization Percentage",
      sortable: true,
      render: (row) => {
        const util = row.utilization ?? 0;
        return (
          <div className="w-28 space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span>{util}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${util > 100
                    ? "bg-rose-500"
                    : util > 85
                      ? "bg-amber-500"
                      : "bg-blue-600"
                  }`}
                style={{ width: `${Math.min(100, Math.max(0, util))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Financial Status",
      render: (row) => {
        const util = row.utilization ?? 0;
        const st = util > 100 ? "OVER_BUDGET" : util > 85 ? "LOW_STOCK" : "HEALTHY";
        return (
          <StatusBadge
            status={st}
            label={util > 100 ? "Over Budget" : util > 85 ? "Near Limit" : "On Track"}
          />
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setSelectedProject(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              const cur = Number(row.plannedBudget || row.budget || 0);
              setAdjustmentModal({
                isOpen: true,
                projectId: row.id,
                currentBudget: cur,
                requestedNewBudget: cur ? (cur * 1.1).toFixed(0) : "",
                reason: "",
                documentUrl: "",
              });
            }}
            className="px-2 py-1 rounded-lg text-xs font-semibold text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
          >
            Request Adjustment
          </button>
        </div>
      ),
    },
  ];

  // Columns: Table 2 - Expenses Table
  const expenseColumns = [
    {
      key: "id",
      label: "Expense ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.id ? row.id.substring(0, 8).toUpperCase() : "EXP-01"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "description",
      label: "Description",
      render: (row) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-xs block">
          {row.description}
        </span>
      ),
    },
    {
      key: "category",
      label: "Expense Category",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {row.category ? row.category.replace(/_/g, " ") : "GENERAL"}
        </span>
      ),
    },
    {
      key: "amount",
      label: "Amount",
      align: "right",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
          ETB {Number(row.amount || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "date",
      label: "Date",
      sortable: true,
      sortKey: "expenseDate",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.expenseDate ? String(row.expenseDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "recordedBy",
      label: "Recorded By",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.recordedBy?.fullName || "Site Project Team"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Approval Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.approvalStatus || row.status || "APPROVED"} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => setSelectedExpense(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Inspect Voucher"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Budget & Expenses"
        subtitle="Table-based financial governance, project budgets, and expense disbursement ledgers"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Financial Ledger
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                setExpenseModal({
                  isOpen: true,
                  projectId: selectedProjectId !== "ALL" ? selectedProjectId : projects[0]?.id || "",
                  description: "",
                  category: "MATERIALS",
                  amount: "",
                  expenseDate: new Date().toISOString().split("T")[0],
                  receiptUrl: "",
                  notes: "",
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Expense</span>
            </button>
          </div>
        }
      />

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
            }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Top 5 Statistics Cards (Part 2.J) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatisticsCard
          title="Allocated Budget"
          value={`ETB ${statistics.totalAllocated.toLocaleString()}`}
          subtitle="Total planned budget"
          icon={Wallet}
          color="blue"
        />
        <StatisticsCard
          title="Total Expenses"
          value={`ETB ${statistics.totalExpenses.toLocaleString()}`}
          subtitle="Disbursed to date"
          icon={DollarSign}
          color="slate"
        />
        <StatisticsCard
          title="Remaining Budget"
          value={`ETB ${statistics.remaining.toLocaleString()}`}
          subtitle="Remaining capital"
          icon={PiggyBank}
          color="emerald"
        />
        <StatisticsCard
          title="Budget Utilization"
          value={`${statistics.utilization}%`}
          subtitle="Expenditure rate"
          icon={TrendingUp}
          color={statistics.utilization > 100 ? "rose" : "blue"}
        />
        <StatisticsCard
          title="Projects Over Budget"
          value={statistics.overBudget}
          subtitle="Requiring adjustment"
          icon={AlertTriangle}
          color={statistics.overBudget > 0 ? "rose" : "slate"}
        />
      </div>

      {/* 2 Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("budgets")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${activeTab === "budgets"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
        >
          1. Project Budget Ledger ({projectBudgetList.length})
        </button>
        <button
          onClick={() => setActiveTab("expenses")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${activeTab === "expenses"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
        >
          2. Expenses Table ({expenses.length})
        </button>
      </div>

      {/* Table 1: Project Budget Table */}
      {activeTab === "budgets" && (
        <DataTable
          title="Project Financial Performance"
          subtitle="Contract budgets, actual disbursements, remaining funds, and utilization metrics across projects"
          columns={budgetColumns}
          data={projectBudgetList}
          loading={loading}
          error={error}
          onRetry={fetchFinancialData}
          searchPlaceholder="Search project budgets..."
          searchFields={["name", "code"]}
        />
      )}

      {/* Table 2: Expenses Table */}
      {activeTab === "expenses" && (
        <DataTable
          title="Project Expense Disbursements"
          subtitle="Itemized record of construction expenses, labor costs, and site logistics vouchers"
          columns={expenseColumns}
          data={expenses}
          loading={loading}
          error={error}
          onRetry={fetchFinancialData}
          searchPlaceholder="Search expenses by description, project, category..."
          searchFields={["description", "project.projectName", "category"]}
        />
      )}

      {/* Create Expense Form Modal */}
      <CreateEditModal
        isOpen={expenseModal.isOpen}
        onClose={() => setExpenseModal((prev) => ({ ...prev, isOpen: false }))}
        title="Record Project Expense Voucher"
        subtitle="Enter expense details for materials, labor, equipment, or logistics"
        submitLabel="Record Expense"
        submitting={submittingExpense}
        onSubmit={handleSaveExpense}
      >
        <div className="space-y-4">
          <FormField label="Project" required>
            <select
              value={expenseModal.projectId}
              onChange={(e) =>
                setExpenseModal((prev) => ({ ...prev, projectId: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="">Select Project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Expense Description" required>
            <input
              type="text"
              value={expenseModal.description}
              onChange={(e) =>
                setExpenseModal((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="e.g. Ready-mix concrete batch payment voucher"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Expense Category" required>
              <select
                value={expenseModal.category}
                onChange={(e) =>
                  setExpenseModal((prev) => ({ ...prev, category: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="MATERIALS">Materials</option>
                <option value="LABOR">Labor</option>
                <option value="EQUIPMENT">Equipment</option>
                <option value="TRANSPORTATION">Transportation</option>
                <option value="OTHER">Other</option>
              </select>
            </FormField>

            <FormField label="Amount (ETB)" required>
              <input
                type="number"
                step="any"
                min="0.01"
                value={expenseModal.amount}
                onChange={(e) =>
                  setExpenseModal((prev) => ({ ...prev, amount: e.target.value }))
                }
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
              />
            </FormField>
          </div>

          <FormField label="Expense Date" required>
            <input
              type="date"
              value={expenseModal.expenseDate}
              onChange={(e) =>
                setExpenseModal((prev) => ({ ...prev, expenseDate: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Notes / Reference">
            <textarea
              rows={2}
              value={expenseModal.notes}
              onChange={(e) =>
                setExpenseModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Invoice reference or supporting voucher code..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Budget Adjustment Form Modal (Part 2.J) */}
      <CreateEditModal
        isOpen={adjustmentModal.isOpen}
        onClose={() => setAdjustmentModal((prev) => ({ ...prev, isOpen: false }))}
        title="Submit Budget Adjustment Request"
        subtitle="Request revision of project allocation from General Management"
        submitLabel="Submit Adjustment Request"
        submitting={submittingAdjustment}
        onSubmit={handleSaveAdjustment}
      >
        <div className="space-y-4">
          <FormField label="Current Project Budget (Read-Only)">
            <input
              type="text"
              readOnly
              value={`ETB ${Number(adjustmentModal.currentBudget || 0).toLocaleString()}`}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold cursor-not-allowed"
            />
          </FormField>

          <FormField label="Requested New Budget (ETB)" required>
            <input
              type="number"
              step="any"
              min="1"
              value={adjustmentModal.requestedNewBudget}
              onChange={(e) =>
                setAdjustmentModal((prev) => ({
                  ...prev,
                  requestedNewBudget: e.target.value,
                }))
              }
              placeholder="Enter new proposed total budget"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
          </FormField>

          {adjustmentModal.requestedNewBudget && (
            <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-xs font-semibold flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Adjustment Amount:</span>
              <span className="font-mono text-blue-700 dark:text-cyan-400 font-bold">
                ETB {(Number(adjustmentModal.requestedNewBudget) - Number(adjustmentModal.currentBudget)).toLocaleString()}
              </span>
            </div>
          )}

          <FormField label="Adjustment Reason & Justification" required>
            <textarea
              rows={4}
              value={adjustmentModal.reason}
              onChange={(e) =>
                setAdjustmentModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Explain scope changes, material price inflation, unforeseen foundation excavation, or BOQ variations..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Expense Detail Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedExpense)}
        onClose={() => setSelectedExpense(null)}
        title={selectedExpense?.description || "Expense Voucher Details"}
        subtitle={`Voucher ID: ${selectedExpense?.id?.substring(0, 8)}`}
        badge={<StatusBadge status={selectedExpense?.approvalStatus || selectedExpense?.status} />}
      >
        {selectedExpense && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Amount</span>
                <span className="font-mono text-base font-black text-slate-900 dark:text-white">
                  ETB {Number(selectedExpense.amount || 0).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Category</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedExpense.category}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Date</span>
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {selectedExpense.expenseDate ? String(selectedExpense.expenseDate).split("T")[0] : "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Project</span>
                <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">
                  {selectedExpense.project?.projectName || "Construction Project"}
                </span>
              </div>
            </div>

            {selectedExpense.notes && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Notes</h5>
                <p className="text-slate-600 dark:text-slate-400 text-xs">
                  {selectedExpense.notes}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
