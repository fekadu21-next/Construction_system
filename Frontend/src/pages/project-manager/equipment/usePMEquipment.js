import { useCallback, useMemo, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys, pmScopes, seScopes } from "../../../lib/queryKeys.js";

const EMPTY = { equipmentList: [], requestsList: [] };

export function usePMEquipment() {
  const { projects } = useProjectContext();
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const fetchAll = useCallback(async () => {
    const params = selectedProjectId && selectedProjectId !== "ALL" ? { projectId: selectedProjectId } : {};
    const [eqRes, reqRes] = await Promise.all([
      projectManagerService.getEquipmentOverview(params),
      projectManagerService.getEquipmentRequests(params),
    ]);
    if (!eqRes.success) return eqRes;

    const equipmentList = eqRes.data?.equipment || eqRes.data || [];
    const requestsList = reqRes.success ? reqRes.data?.requests || reqRes.data || [] : [];
    return { success: true, data: { equipmentList, requestsList } };
  }, [selectedProjectId]);

  const query = useAsyncData(fetchAll, "Failed to load equipment management data.", {
    cacheKey: pmKeys.equipment(selectedProjectId),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.equipment, seScopes.equipment],
  });

  const { equipmentList, requestsList } = query.data ?? EMPTY;

  const filteredEquipment = useMemo(() => {
    if (statusFilter === "ALL") return equipmentList;
    return equipmentList.filter((e) => e.status === statusFilter);
  }, [equipmentList, statusFilter]);

  const counts = useMemo(() => {
    const totalEquipment = equipmentList.length;
    const available = equipmentList.filter((e) => e.status === "AVAILABLE").length;
    const assignedInUse = equipmentList.filter((e) => e.status === "ASSIGNED" || e.status === "IN_USE").length;
    const underMaintenance = equipmentList.filter((e) => e.status === "UNDER_MAINTENANCE").length;
    const pendingRequests = requestsList.filter((r) => ["PENDING", "SUBMITTED", "IN_REVIEW"].includes(r.status)).length;
    return { totalEquipment, available, assignedInUse, underMaintenance, pendingRequests };
  }, [equipmentList, requestsList]);

  const submitReview = (reviewModal) => {
    const { request, decision, allocatedEquipmentId, projectId, startDate, endDate, comments } = reviewModal;
    if (!request) return Promise.resolve(false);
    return run(
      () => {
        if (decision === "APPROVE") {
          return projectManagerService.approveEquipmentRequest(request.id, {
            approvalDecision: "APPROVED",
            allocatedEquipmentId: allocatedEquipmentId || null,
            assignedProjectId: projectId || request.projectId,
            allocationStartDate: startDate || request.startDate,
            allocationEndDate: endDate || request.endDate,
            reviewNotes: comments || "Approved by Project Manager",
          });
        }
        if (decision === "REQUEST_CHANGES") {
          return projectManagerService.requestChangesEquipmentRequest(
            request.id,
            comments || "Please clarify equipment allocation period."
          );
        }
        return projectManagerService.rejectEquipmentRequest(
          request.id,
          comments || "Declined due to fleet availability."
        );
      },
      { success: "Equipment request decision saved.", failure: "Failed to process decision." }
    );
  };

  return {
    projects,
    selectedProjectId,
    setSelectedProjectId,
    statusFilter,
    setStatusFilter,
    query,
    equipmentList,
    filteredEquipment,
    requestsList,
    counts,
    toast,
    dismissToast: dismiss,
    busy,
    submitReview,
  };
}
