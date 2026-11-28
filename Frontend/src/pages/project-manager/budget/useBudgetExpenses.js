import { useCallback, useMemo, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys, pmScopes } from "../../../lib/queryKeys.js";

export function useBudgetExpenses() {
  const { projects } = useProjectContext();
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const fetchAll = useCallback(async () => {
    const params = selectedProjectId && selectedProjectId !== "ALL" ? { projectId: selectedProjectId } : {};
    const [bRes, expRes] = await Promise.all([
      projectManagerService.getBudget(params),
      projectManagerService.getExpenses(params),
    ]);
    if (!bRes.success) return bRes;
    return {
      success: true,
      data: {
        budgetData: bRes.data,
        expenses: expRes.success ? expRes.data?.expenses || expRes.data || [] : [],
      },
    };
  }, [selectedProjectId]);

  const query = useAsyncData(fetchAll, "Failed to load budget & expense data.", {
    cacheKey: pmKeys.budget(selectedProjectId),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.budget, pmScopes.dashboard],
  });

  const budgetData = query.data?.budgetData || null;
  const projectBudgetList = useMemo(() => {
    const list = budgetData?.projects || budgetData?.projectBudgets || [];
    if (selectedProjectId === "ALL") return list;
    return list.filter((p) => p.id === selectedProjectId);
  }, [budgetData, selectedProjectId]);

  const filteredExpenses = useMemo(() => {
    const raw = query.data?.expenses || [];
    if (categoryFilter === "ALL") return raw;
    return raw.filter((e) => e.category === categoryFilter);
  }, [query.data, categoryFilter]);

  const totals = useMemo(() => {
    const totalBudget = projectBudgetList.reduce((acc, p) => acc + Number(p.plannedBudget || p.budget || 0), 0);
    const totalSpent = projectBudgetList.reduce((acc, p) => acc + Number(p.actualExpenditure || 0), 0);
    const remaining = totalBudget - totalSpent;
    const utilization = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    const overBudgetCount = projectBudgetList.filter((p) => (p.utilization || 0) > 100).length;
    return { totalBudget, totalSpent, remaining, utilization, overBudgetCount };
  }, [projectBudgetList]);

  const saveExpense = (modal) =>
    run(
      () =>
        projectManagerService.recordExpense({
          projectId: modal.projectId,
          description: modal.description.trim(),
          category: modal.category,
          amount: parseFloat(modal.amount),
          expenseDate: modal.expenseDate,
          notes: modal.notes?.trim() || undefined,
        }),
      { success: "Expense voucher recorded successfully.", failure: "Failed to record expense." }
    );

  const saveAdjustment = (modal) => {
    const newBudget = parseFloat(modal.requestedNewBudget);
    return run(
      () =>
        projectManagerService.createBudgetAdjustmentRequest({
          projectId: modal.projectId,
          currentBudget: modal.currentBudget,
          requestedAmount: newBudget - modal.currentBudget,
          proposedBudget: newBudget,
          reason: modal.reason.trim(),
        }),
      { success: "Budget adjustment request submitted for review.", failure: "Failed to submit budget adjustment." }
    );
  };

  return {
    projects,
    selectedProjectId,
    setSelectedProjectId,
    categoryFilter,
    setCategoryFilter,
    query,
    projectBudgetList,
    filteredExpenses,
    totals,
    toast,
    dismissToast: dismiss,
    busy,
    saveExpense,
    saveAdjustment,
  };
}
