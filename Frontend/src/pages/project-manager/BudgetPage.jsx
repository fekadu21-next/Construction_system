import { useEffect, useState } from "react";
import { Building2, AlertTriangle, RefreshCw } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import BudgetHeader from "../../components/project-manager/budget/BudgetHeader.jsx";
import BudgetKpiCards from "../../components/project-manager/budget/BudgetKpiCards.jsx";
import BudgetCategoryChart from "../../components/project-manager/budget/BudgetCategoryChart.jsx";
import BudgetDistributionChart from "../../components/project-manager/budget/BudgetDistributionChart.jsx";
import BudgetProjectSummary from "../../components/project-manager/budget/BudgetProjectSummary.jsx";
import BudgetExpenseTable from "../../components/project-manager/budget/BudgetExpenseTable.jsx";
import BudgetAllocationModal from "../../components/project-manager/budget/BudgetAllocationModal.jsx";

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
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className={`p-5 rounded-2xl border h-28 animate-pulse ${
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
  const [allocation, setAllocation] = useState(null);
  const [savingAllocation, setSavingAllocation] = useState(false);
  const [allocationError, setAllocationError] = useState("");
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
          limit: 100,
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
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setBudget(null);
    setBudgetError("");
    setLoadingBudget(true);
    await loadProjects({ keepSelection: true });
    setRefreshKey((key) => key + 1);
    setRefreshing(false);
  };

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const handleOpenAllocation = () => {
    setAllocationError("");
    setAllocation({ mode: budget?.summary?.hasCategoryAllocations ? "REALLOCATE" : "ALLOCATE" });
  };

  const handleSaveAllocation = async (categories, note) => {
    setSavingAllocation(true);
    setAllocationError("");
    try {
      const res = await projectManagerService.saveBudgetAllocation({
        projectId: selectedProjectId,
        categories,
        note,
      });
      if (res.success) {
        setAllocation(null);
        showToast(res.message);
        setRefreshKey((key) => key + 1);
      } else {
        setAllocationError(res.error || "Unable to save the budget allocation.");
      }
    } finally {
      setSavingAllocation(false);
    }
  };

  const selectedProject = projects.find((project) => project.id === selectedProjectId) || null;
  const currency = budget?.summary?.currency || selectedProject?.currency || "ETB";
  const isReallocating = Boolean(budget?.summary?.hasCategoryAllocations);
  const currentAllocations = Object.fromEntries(
    (budget?.categoryBreakdown || []).map((row) => [row.key, row.allocated])
  );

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
    const categories = budget.categoryBreakdown || [];

    return (
      <div className="space-y-6">
        <BudgetKpiCards summary={summary} isDark={isDark} />

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          <Panel isDark={isDark} className="xl:col-span-3">
            <BudgetCategoryChart
              categories={categories}
              currency={currency}
              hasCategoryAllocations={Boolean(summary.hasCategoryAllocations)}
              isDark={isDark}
            />
          </Panel>
          <Panel isDark={isDark} className="xl:col-span-2">
            <BudgetDistributionChart categories={categories} currency={currency} isDark={isDark} />
          </Panel>
        </div>

        <BudgetProjectSummary
          project={budget.project || selectedProject}
          summary={summary}
          isDark={isDark}
        />

        <BudgetExpenseTable
          expenses={budget.expenseLedger?.expenses || []}
          total={budget.expenseLedger?.total || 0}
          currency={currency}
          isDark={isDark}
        />
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-sm font-medium">
            <span className="text-emerald-400 font-bold">✓</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      <BudgetHeader
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={handleSelectProject}
        onRefresh={handleRefresh}
        onAllocation={budget ? handleOpenAllocation : null}
        isReallocating={isReallocating}
        refreshing={refreshing}
        isDark={isDark}
      />
      {renderBody()}

      {allocation && budget && (
        <BudgetAllocationModal
          key={`${allocation.mode}-${selectedProjectId}`}
          mode={allocation.mode}
          project={budget.project || selectedProject}
          initialAmounts={allocation.mode === "REALLOCATE" ? currentAllocations : {}}
          currentTotal={budget.summary?.totalAllocated || 0}
          actualExpenses={budget.summary?.actualExpenses || 0}
          currency={currency}
          isDark={isDark}
          saving={savingAllocation}
          error={allocationError}
          onClose={() => setAllocation(null)}
          onSave={handleSaveAllocation}
        />
      )}
    </div>
  );
}
