import { useCallback, useEffect, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys, pmScopes } from "../../../lib/queryKeys.js";

const EMPTY_TOTALS = { LABOR: 0, MATERIAL: 0, EQUIPMENT: 0, OTHER: 0, GRAND_TOTAL: 0 };

const INITIAL_ALLOC = {
  laborBudget: 0,
  materialsBudget: 0,
  equipmentBudget: 0,
  transportationBudget: 0,
  subcontractorBudget: 0,
  overheadBudget: 0,
  otherBudget: 0,
  contingencyReserve: 0,
  reason: "",
};

export function usePlanningBudget() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("info");
  const [resCategoryFilter, setResCategoryFilter] = useState("ALL");
  const [resStatusFilter, setResStatusFilter] = useState("ACTIVE");
  const [resSearch, setResSearch] = useState("");
  const [expCategoryFilter, setExpCategoryFilter] = useState("ALL");
  const [expSearch, setExpSearch] = useState("");
  const [allocForm, setAllocForm] = useState(INITIAL_ALLOC);

  const fetchAll = useCallback(async () => {
    const [ovRes, resRes, budRes, expRes] = await Promise.all([
      projectManagerService.getPlanningOverview(selectedProjectId),
      projectManagerService.getPlanningResources(selectedProjectId, {
        category: resCategoryFilter,
        status: resStatusFilter,
        search: resSearch,
      }),
      projectManagerService.getPlanningBudgetSummary(selectedProjectId),
      projectManagerService.getPlanningExpenses(selectedProjectId, {
        category: expCategoryFilter,
        search: expSearch,
      }),
    ]);

    if (!ovRes.success) return ovRes;
    return {
      success: true,
      data: {
        overview: ovRes.data,
        resources: resRes.success ? resRes.data?.items || [] : [],
        resourceTotals: resRes.success ? resRes.data?.totals || EMPTY_TOTALS : EMPTY_TOTALS,
        budgetSummary: budRes.success ? budRes.data : null,
        expenseData: expRes.success ? expRes.data : null,
      },
    };
  }, [selectedProjectId, resCategoryFilter, resStatusFilter, resSearch, expCategoryFilter, expSearch]);

  const cacheKey = pmKeys.planning(
    selectedProjectId,
    resCategoryFilter,
    resStatusFilter,
    resSearch,
    expCategoryFilter,
    expSearch
  );

  const query = useAsyncData(fetchAll, "Failed to load project planning & budget data.", {
    cacheKey,
    enabled: Boolean(selectedProjectId),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.planning, pmScopes.materialPlan],
  });

  const budgetSummary = query.data?.budgetSummary || null;
  useEffect(() => {
    if (!budgetSummary?.allocation) return;
    const a = budgetSummary.allocation;
    setAllocForm({
      laborBudget: a.laborBudget || 0,
      materialsBudget: a.materialsBudget || 0,
      equipmentBudget: a.equipmentBudget || 0,
      transportationBudget: a.transportationBudget || 0,
      subcontractorBudget: a.subcontractorBudget || 0,
      overheadBudget: a.overheadBudget || 0,
      otherBudget: a.otherBudget || 0,
      contingencyReserve: a.contingencyReserve || 0,
      reason: "",
    });
  }, [budgetSummary]);

  const overview = query.data?.overview || null;
  const currency = overview?.project?.currency || "ETB";
  const isClosed = overview?.project?.status === "COMPLETED" || overview?.project?.status === "CLOSED";
  const fmtMoney = useCallback(
    (v) => `${currency} ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
    [currency]
  );

  const saveProjectInfo = (payload) =>
    run(() => projectManagerService.updatePlanningInfo(selectedProjectId, payload), {
      success: "Project scope and client details updated.",
      failure: "Failed to update project info.",
    });

  const addDocument = (payload) =>
    run(() => projectManagerService.addPlanningDocument(selectedProjectId, payload), {
      success: "Planning document added.",
      failure: "Failed to add document.",
    });

  const archiveDocument = (docId) =>
    run(() => projectManagerService.deletePlanningDocument(selectedProjectId, docId), {
      success: "Document archived.",
      failure: "Failed to archive document.",
    });

  const saveResource = (resModal) => {
    const payload = {
      category: resModal.category,
      subCategory: resModal.subCategory,
      name: resModal.name,
      specification: resModal.specification,
      unit: resModal.unit,
      plannedQuantity: Number(resModal.plannedQuantity),
      expectedDuration: resModal.expectedDuration ? Number(resModal.expectedDuration) : null,
      durationUnit: resModal.durationUnit,
      ownershipType: resModal.category === "EQUIPMENT" ? resModal.ownershipType : null,
      estimatedUnitRate: Number(resModal.estimatedUnitRate),
      requiredDate: resModal.requiredDate || null,
      notes: resModal.notes,
      revisionReason: resModal.revisionReason || "Revised baseline resource plan",
    };
    return run(
      () =>
        resModal.isEdit
          ? projectManagerService.updatePlanningResource(selectedProjectId, resModal.id, payload)
          : projectManagerService.createPlanningResource(selectedProjectId, payload),
      {
        success: resModal.isEdit ? "Resource plan item revised (new version saved)." : "Resource requirement added to plan.",
        failure: "Failed to save resource plan item.",
      }
    );
  };

  const toggleArchiveResource = (itemId) =>
    run(() => projectManagerService.toggleArchivePlanningResource(selectedProjectId, itemId), {
      success: "Resource item archive status updated.",
      failure: "Failed to update resource status.",
    });

  const saveAllocations = () =>
    run(() => projectManagerService.saveBudgetAllocations(selectedProjectId, allocForm), {
      success: "Budget allocations saved and preserved as new version.",
      failure: "Failed to save budget allocations.",
    });

  const createExpense = (payload) =>
    run(() => projectManagerService.createPlanningExpense(selectedProjectId, payload), {
      success: "Project expense recorded.",
      failure: "Failed to record expense.",
    });

  return {
    selectedProjectId,
    activeTab,
    setActiveTab,
    resCategoryFilter,
    setResCategoryFilter,
    resStatusFilter,
    setResStatusFilter,
    resSearch,
    setResSearch,
    expCategoryFilter,
    setExpCategoryFilter,
    expSearch,
    setExpSearch,
    allocForm,
    setAllocForm,
    query,
    overview,
    resources: query.data?.resources || [],
    resourceTotals: query.data?.resourceTotals || EMPTY_TOTALS,
    budgetSummary,
    expenseData: query.data?.expenseData || null,
    currency,
    isClosed,
    fmtMoney,
    toast,
    dismissToast: dismiss,
    busy,
    saveProjectInfo,
    addDocument,
    archiveDocument,
    saveResource,
    toggleArchiveResource,
    saveAllocations,
    createExpense,
  };
}
