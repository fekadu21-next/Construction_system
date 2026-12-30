import { useEffect, useState } from "react";
import { Building2, AlertTriangle, RefreshCw, TrendingUp } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import BudgetHeader from "../../components/project-manager/budget/BudgetHeader.jsx";
import BudgetKpiCards from "../../components/project-manager/budget/BudgetKpiCards.jsx";
import BudgetCategoryChart from "../../components/project-manager/budget/BudgetCategoryChart.jsx";
import BudgetDistributionChart from "../../components/project-manager/budget/BudgetDistributionChart.jsx";
import BudgetCategoryBreakdown from "../../components/project-manager/budget/BudgetCategoryBreakdown.jsx";
import BudgetExpenseTable from "../../components/project-manager/budget/BudgetExpenseTable.jsx";
import BudgetHistoryTable from "../../components/project-manager/budget/BudgetHistoryTable.jsx";
import BudgetSetModal from "../../components/project-manager/budget/BudgetSetModal.jsx";
import BudgetAdjustModal from "../../components/project-manager/budget/BudgetAdjustModal.jsx";
import BudgetContingencyModal from "../../components/project-manager/budget/BudgetContingencyModal.jsx";
import BudgetOtherExpenseModal from "../../components/project-manager/budget/BudgetOtherExpenseModal.jsx";
import BudgetReasonModal from "../../components/project-manager/budget/BudgetReasonModal.jsx";
import { formatCurrency } from "../../components/project-manager/budget/budgetUtils.js";

function Panel({ isDark, className = "", children }) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function LoadingState({ isDark }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className={`p-4 rounded-2xl border h-full min-h-[126px] animate-pulse ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            }`}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div
          className={`xl:col-span-3 rounded-2xl border h-72 animate-pulse ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          }`}
        />
        <div
          className={`xl:col-span-2 rounded-2xl border h-72 animate-pulse ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          }`}
        />
      </div>
      <div
        className={`rounded-2xl border h-64 animate-pulse ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}
      />
    </div>
  );
}

function MessageCard({ title, description, action, isDark }) {
  return (
    <div
      className={`p-8 rounded-2xl border text-center ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="h-11 w-11 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
        <Building2 className="w-5 h-5" />
      </div>
      <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">{description}</p>
      {action}
    </div>
  );
}

function WarningBanner({ summary, categories, currency, isDark }) {
  const warnings = Array.isArray(summary?.warnings) ? [...summary.warnings] : [];
  const categoryWarnings = (categories || [])
    .filter(
      (row) =>
        row.key !== "CONTINGENCY" &&
        Number(row.budget || 0) > 0 &&
        Number(row.utilizationPercentage ?? row.utilization ?? 0) >= 80
    )
    .map((row) => {
      const utilization = Number(row.utilizationPercentage ?? row.utilization ?? 0);
      return `${row.category} budget utilization is at ${utilization.toFixed(1)}%${
        utilization > 100 ? " (over budget)" : ""
      }.`;
    });

  const allWarnings = Array.from(new Set([...warnings, ...categoryWarnings]));
  if (allWarnings.length === 0) return null;

  const overBudget = summary?.warningLevel === "over" || Number(summary?.utilizationPercentage || 0) > 100;

  return (
    <div
      className={`rounded-2xl border px-5 py-4 ${
        overBudget
          ? isDark
            ? "border-rose-900/60 bg-rose-950/30"
            : "border-rose-200 bg-rose-50"
          : isDark
          ? "border-amber-900/60 bg-amber-950/30"
          : "border-amber-200 bg-amber-50"
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className={`w-5 h-5 shrink-0 mt-0.5 ${
            overBudget ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"
          }`}
        />
        <div className="min-w-0">
          <h3
            className={`text-sm font-bold ${
              overBudget
                ? "text-rose-700 dark:text-rose-300"
                : "text-amber-800 dark:text-amber-300"
            }`}
          >
            {overBudget ? "Budget exceeded" : "Budget utilization warning"}
          </h3>
          <ul className="mt-1 space-y-1">
            {allWarnings.map((warning, index) => (
              <li
                key={`${warning}-${index}`}
                className={`text-xs font-medium ${
                  overBudget
                    ? "text-rose-700 dark:text-rose-300"
                    : "text-amber-800 dark:text-amber-300"
                }`}
              >
                {warning}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

async function fetchAssignedProjects() {
  const res = await projectManagerService.getProjects({
    limit: 100,
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  if (!res?.success) {
    throw new Error(res?.message || "Unable to load your assigned projects.");
  }
  return res.data?.projects || [];
}

export default function BudgetPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [budget, setBudget] = useState(null);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingBudget, setLoadingBudget] = useState(false);
  const [projectsError, setProjectsError] = useState("");
  const [budgetError, setBudgetError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [modal, setModal] = useState(null);
  const [actionSaving, setActionSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  const loadProjects = async ({ keepSelection = false } = {}) => {
    setLoadingProjects(true);
    setProjectsError("");
    try {
      const list = await fetchAssignedProjects();
      setProjects(list);
      setSelectedProjectId((current) =>
        keepSelection && list.some((project) => project.id === current)
          ? current
          : list[0]?.id || ""
      );
    } catch (err) {
      setProjectsError(err.message || "Unable to load your assigned projects.");
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchAssignedProjects();
        if (!active) return;
        setProjects(list);
        setSelectedProjectId((current) =>
          list.some((project) => project.id === current) ? current : list[0]?.id || ""
        );
      } catch (err) {
        if (active) setProjectsError(err.message || "Unable to load your assigned projects.");
      } finally {
        if (active) setLoadingProjects(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return undefined;

    let active = true;
    (async () => {
      try {
        const res = await projectManagerService.getBudgetSummary({
          projectId: selectedProjectId,
        });
        if (!active) return;
        if (res?.success) {
          setBudget(res.data);
          setBudgetError("");
        } else {
          setBudget(null);
          setBudgetError(res?.error || res?.message || "Unable to load budget data for this project.");
        }
      } catch {
        if (active) {
          setBudget(null);
          setBudgetError("Unable to load budget data for this project.");
        }
      } finally {
        if (active) setLoadingBudget(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedProjectId, refreshKey]);

  const handleSelectProject = (projectId) => {
    if (projectId === selectedProjectId) return;
    setSelectedProjectId(projectId);
    setBudget(null);
    setBudgetError("");
    setLoadingBudget(true);
    setModal(null);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setBudgetError("");
    await loadProjects({ keepSelection: true });
    setRefreshKey((key) => key + 1);
    setTimeout(() => setRefreshing(false), 500);
  };

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const refreshBudget = () => {
    setRefreshKey((key) => key + 1);
  };

  const openModal = (type, expense = null) => {
    setActionError("");
    setModal({ type, expense });
  };

  const closeModal = () => {
    if (actionSaving) return;
    setModal(null);
    setActionError("");
  };

  const runAction = async (action) => {
    setActionSaving(true);
    setActionError("");
    try {
      const res = await action();
      if (res?.success) {
        setModal(null);
        showToast(res.message || "Saved successfully.");
        refreshBudget();
      } else {
        setActionError(res?.error || "Unable to complete this action.");
      }
    } catch (err) {
      setActionError(err?.message || "Unable to complete this action.");
    } finally {
      setActionSaving(false);
    }
  };

  const handleSetBudget = (payload) =>
    runAction(() =>
      projectManagerService.setProjectBudget({ projectId: selectedProjectId, ...payload })
    );

  const handleAdjustBudget = (payload) =>
    runAction(() => projectManagerService.adjustProjectBudget(payload));

  const handleTransferContingency = (payload) =>
    runAction(() => projectManagerService.transferBudgetContingency(payload));

  const handleSaveOtherExpense = (payload) => {
    if (modal?.type === "other-edit" && modal.expense?.rawId) {
      return runAction(() =>
        projectManagerService.editOtherExpense(modal.expense.rawId, payload)
      );
    }
    return runAction(() =>
      projectManagerService.addOtherExpense({ projectId: selectedProjectId, ...payload })
    );
  };

  const handleReverseExpense = (reason) =>
    runAction(() =>
      projectManagerService.reverseOtherExpense(modal?.expense?.rawId, reason)
    );

  const selectedProject = projects.find((project) => project.id === selectedProjectId) || null;
  const currency = budget?.summary?.currency || selectedProject?.currency || "ETB";

  const renderBody = () => {
    if (loadingProjects) return <LoadingState isDark={isDark} />;

    if (projectsError) {
      return (
        <div className="p-6 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">Could not load projects</h3>
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">{projectsError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadProjects({ keepSelection: true })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      );
    }

    if (projects.length === 0) {
      return (
        <MessageCard
          isDark={isDark}
          title="No projects assigned yet"
          description="When the General Manager assigns a project to you, its budget will appear here automatically."
        />
      );
    }

    if (loadingBudget || !budget) {
      if (budgetError) {
        return (
          <div className="p-6 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">Could not load budget</h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">{budgetError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        );
      }
      return <LoadingState isDark={isDark} />;
    }

    const summary = budget.summary || {};
    const categories = budget.categoryBreakdown || budget.categories || [];
    const hasBudget = Boolean(summary.hasBudget ?? budget.meta?.hasBudget);
    const expenses = budget.expenseLedger?.expenses || [];
    const history = budget.budgetHistory || [];
    const activities = budget.activities || [];

    return (
      <div className="space-y-6">
        {hasBudget && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-teal-500" />
              Budget Status:{" "}
              <span className="text-slate-800 dark:text-slate-100">
                {summary.warningLevel === "over"
                  ? "Over Budget"
                  : Number(summary.utilizationPercentage || 0) >= 80
                  ? "At Risk"
                  : "On Track"}
              </span>
            </span>
            {Number(summary.unallocatedAmount || 0) > 0 && (
              <span>
                Unallocated Budget:{" "}
                <span className="text-slate-800 dark:text-slate-100">
                  {formatCurrency(summary.unallocatedAmount, currency)}
                </span>
              </span>
            )}
            {Number(summary.contingencyBalance || 0) > 0 && (
              <span>
                Contingency Reserve:{" "}
                <span className="text-slate-800 dark:text-slate-100">
                  {formatCurrency(summary.contingencyBalance, currency)}
                </span>
              </span>
            )}
            <span>
              Total Planned Cost:{" "}
              <span className="text-slate-800 dark:text-slate-100">
                {formatCurrency(summary.totalPlannedCost, currency)}
              </span>
            </span>
          </div>
        )}

        <BudgetKpiCards summary={summary} />

        {hasBudget && (
          <WarningBanner
            summary={summary}
            categories={categories}
            currency={currency}
            isDark={isDark}
          />
        )}

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          <Panel isDark={isDark} className="xl:col-span-3">
            <BudgetCategoryChart categories={categories} currency={currency} isDark={isDark} />
          </Panel>
          <Panel isDark={isDark} className="xl:col-span-2">
            <BudgetDistributionChart categories={categories} currency={currency} isDark={isDark} />
          </Panel>
        </div>

        <BudgetCategoryBreakdown
          categories={categories}
          summary={summary}
          currency={currency}
          isDark={isDark}
        />

        <BudgetExpenseTable
          expenses={expenses}
          total={budget.expenseLedger?.unfilteredTotal ?? budget.expenseLedger?.total ?? expenses.length}
          currency={currency}
          isDark={isDark}
          onEdit={(expense) => openModal("other-edit", expense)}
          onReverse={(expense) => openModal("reverse", expense)}
          onAddOtherExpense={() => openModal("other-add")}
        />

        <BudgetHistoryTable history={history} currency={currency} isDark={isDark} />
      </div>
    );
  };

  const summary = budget?.summary || {};
  const categories = budget?.categoryBreakdown || budget?.categories || [];
  const allocations = budget?.allocations || {};
  const actualByCategory = Object.fromEntries(
    categories.map((row) => [row.key, Number(row.actualExpense || 0)])
  );
  const hasBudget = Boolean(summary.hasBudget ?? budget?.meta?.hasBudget);
  const availableContingency = Number(
    summary.availableContingency ?? allocations.CONTINGENCY ?? 0
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[60] animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-sm font-medium">
            <span className="text-emerald-400 font-bold">âœ“</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      <BudgetHeader
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={handleSelectProject}
        onRefresh={handleRefresh}
        hasBudget={hasBudget}
        onSetBudget={() => openModal("set")}
        onAdjustBudget={() => openModal("adjust")}
        onTransferContingency={() => openModal("transfer")}
        onAddOtherExpense={() => openModal("other-add")}
        canTransferContingency={availableContingency > 0}
        refreshing={refreshing}
        isDark={isDark}
      />

      {renderBody()}

      {modal?.type === "set" && budget && (
        <BudgetSetModal
          project={budget.project || selectedProject}
          currency={currency}
          isDark={isDark}
          saving={actionSaving}
          error={actionError}
          onClose={closeModal}
          onSubmit={handleSetBudget}
        />
      )}

      {modal?.type === "adjust" && budget && (
        <BudgetAdjustModal
          project={budget.project || selectedProject}
          allocations={allocations}
          actualByCategory={actualByCategory}
          totalBudget={summary.totalBudget || 0}
          totalActualExpenses={summary.totalActualExpenses ?? summary.actualExpenses ?? 0}
          currency={currency}
          isDark={isDark}
          saving={actionSaving}
          error={actionError}
          onClose={closeModal}
          onSubmit={handleAdjustBudget}
        />
      )}

      {modal?.type === "transfer" && budget && (
        <BudgetContingencyModal
          project={budget.project || selectedProject}
          availableContingency={availableContingency}
          allocations={allocations}
          currency={currency}
          isDark={isDark}
          saving={actionSaving}
          error={actionError}
          onClose={closeModal}
          onSubmit={handleTransferContingency}
        />
      )}

      {(modal?.type === "other-add" || modal?.type === "other-edit") && budget && (
        <BudgetOtherExpenseModal
          key={modal.type === "other-edit" ? modal.expense?.id : "add"}
          mode={modal.type === "other-edit" ? "edit" : "add"}
          expense={modal.type === "other-edit" ? modal.expense : null}
          project={budget.project || selectedProject}
          activities={budget.activities || []}
          currency={currency}
          isDark={isDark}
          saving={actionSaving}
          error={actionError}
          onClose={closeModal}
          onSubmit={handleSaveOtherExpense}
        />
      )}

      {modal?.type === "reverse" && modal.expense && (
        <BudgetReasonModal
          title="Reverse Other Expense"
          description={`Reverse "${modal.expense.name}"? The expense will stay in the ledger as reversed and no longer count towards actual expenses.`}
          confirmLabel="Reverse Expense"
          amount={modal.expense.amount}
          currency={currency}
          isDark={isDark}
          saving={actionSaving}
          error={actionError}
          onClose={closeModal}
          onSubmit={handleReverseExpense}
        />
      )}
    </div>
  );
}
