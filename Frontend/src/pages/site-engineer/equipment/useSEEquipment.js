import { useCallback, useMemo, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { pmScopes, seKeys, seScopes } from "../../../lib/queryKeys.js";

const EMPTY = {
  summary: { totalEquipment: 0, available: 0, inUse: 0, underMaintenance: 0, pendingRequests: 0 },
  equipment: [],
  requests: [],
  usageHistory: [],
};

export function useSEEquipment() {
  const { projects } = useProjectContext();
  const [activeTab, setActiveTab] = useState("inventory");
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  const fetchAll = useCallback(async () => {
    const projectId = selectedProject === "ALL" ? "" : selectedProject;
    const [equipRes, reqRes, usageRes] = await Promise.all([
      siteEngineerService.getEquipmentOverview({
        projectId,
        category: filterCategory === "ALL" ? "" : filterCategory,
        status: filterStatus === "ALL" ? "" : filterStatus,
      }),
      siteEngineerService.getEquipmentRequests({ projectId }),
      siteEngineerService.getEquipmentUsageHistory({ projectId }),
    ]);

    if (!equipRes.success) return equipRes;

    const eData = equipRes.data || {};
    const requests = reqRes.success ? reqRes.data?.requests || reqRes.data || [] : [];
    const usageHistory = usageRes.success ? usageRes.data?.logs || usageRes.data || [] : [];

    return {
      success: true,
      data: {
        equipment: eData.equipment || [],
        requests,
        usageHistory,
        summary: {
          totalEquipment: eData.summary?.totalEquipment || 0,
          available: eData.summary?.available || 0,
          inUse: eData.summary?.inUse || 0,
          underMaintenance: eData.summary?.underMaintenance || 0,
          pendingRequests: requests.filter((r) => r.status === "PENDING" || r.status === "SUBMITTED").length,
        },
      },
    };
  }, [selectedProject, filterCategory, filterStatus]);

  const query = useAsyncData(fetchAll, "Failed to load equipment data.", {
    cacheKey: seKeys.equipment(selectedProject, filterCategory, filterStatus),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [seScopes.equipment, pmScopes.equipment],
  });

  const data = query.data ?? EMPTY;
  const counts = useMemo(
    () => ({
      inventory: data.equipment.length,
      requests: data.requests.length,
      usage: data.usageHistory.length,
    }),
    [data]
  );

  const createRequest = (payload) =>
    run(() => siteEngineerService.createEquipmentRequest(payload), {
      success: "Equipment request submitted for PM approval.",
      failure: "Failed to submit equipment request.",
    });

  const recordUsage = (equipmentId, payload) =>
    run(() => siteEngineerService.recordEquipmentUsage(equipmentId, payload), {
      success: "Equipment operating hours logged.",
      failure: "Failed to log equipment usage.",
    });

  const reportBreakdown = (equipmentId, payload) =>
    run(() => siteEngineerService.reportEquipmentBreakdown(equipmentId, payload), {
      success: "Breakdown reported. Equipment flagged for maintenance.",
      failure: "Failed to report equipment breakdown.",
    });

  const cancelRequest = (requestId) =>
    run(() => siteEngineerService.cancelEquipmentRequest(requestId), {
      success: "Equipment request cancelled.",
      failure: "Failed to cancel equipment request.",
    });

  return {
    projects,
    activeTab,
    setActiveTab,
    selectedProject,
    setSelectedProject,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    query,
    ...data,
    counts,
    toast,
    dismissToast: dismiss,
    busy,
    createRequest,
    recordUsage,
    reportBreakdown,
    cancelRequest,
  };
}
