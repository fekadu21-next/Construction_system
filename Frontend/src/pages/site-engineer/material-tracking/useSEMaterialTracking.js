import { useCallback, useMemo, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { seKeys, seScopes } from "../../../lib/queryKeys.js";

const EMPTY = {
  summary: { totalMaterials: 0, lowStockCount: 0, pendingDeliveries: 0, totalConsumptions: 0 },
  inventory: [],
  deliveries: [],
  consumptions: [],
  transactions: [],
};

export function useSEMaterialTracking() {
  const { projects } = useProjectContext();
  const [activeTab, setActiveTab] = useState("inventory");
  const [selectedProject, setSelectedProject] = useState("ALL");

  const fetchAll = useCallback(async () => {
    const params = { projectId: selectedProject === "ALL" ? "" : selectedProject };
    const [invRes, delRes, conRes, txRes] = await Promise.all([
      siteEngineerService.getMaterialTrackingInventory(params),
      siteEngineerService.getMaterialDeliveries(params),
      siteEngineerService.getMaterialConsumptions(params),
      siteEngineerService.getMaterialTransactions(params),
    ]);

    if (!invRes.success) return invRes;

    const invData = invRes.data || {};
    const inventory = invData.materials || invData.inventory || (Array.isArray(invData) ? invData : []);
    const deliveries = delRes.success ? delRes.data?.deliveries || delRes.data || [] : [];
    const consumptions = conRes.success ? conRes.data?.consumptions || conRes.data || [] : [];
    const transactions = txRes.success ? txRes.data?.transactions || txRes.data || [] : [];

    return {
      success: true,
      data: {
        inventory,
        deliveries,
        consumptions,
        transactions,
        summary: {
          totalMaterials: invData.summary?.totalMaterials || inventory.length,
          lowStockCount: invData.summary?.lowStockCount || 0,
          pendingDeliveries: deliveries.filter((d) => d.status !== "DELIVERED" && d.status !== "COMPLETED").length,
          totalConsumptions: consumptions.length,
        },
      },
    };
  }, [selectedProject]);

  const query = useAsyncData(fetchAll, "Failed to load material tracking data.", {
    cacheKey: seKeys.materialTracking(selectedProject),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [seScopes.materialTracking, seScopes.dashboard],
  });

  const data = query.data ?? EMPTY;
  const counts = useMemo(
    () => ({
      inventory: data.inventory.length,
      deliveries: data.deliveries.length,
      consumption: data.consumptions.length,
      transactions: data.transactions.length,
    }),
    [data]
  );

  const recordConsumption = (material, form) =>
    run(
      () =>
        siteEngineerService.recordMaterialConsumption({
          projectId: material.projectId || projects[0]?.id || "",
          materialId: material.id,
          quantity: Number(form.quantity),
          unit: material.unit || "Units",
          consumptionDate: form.consumptionDate,
          purpose: form.purpose.trim() || "Site activity consumption",
          notes: form.notes.trim() || undefined,
        }),
      {
        success: "Material consumption logged and inventory balance updated.",
        failure: "Failed to record consumption.",
      }
    );

  const confirmDelivery = (deliveryId, form) =>
    run(
      () =>
        siteEngineerService.confirmMaterialDelivery(deliveryId, {
          receivedQuantity: Number(form.receivedQuantity),
          damagedQuantity: Number(form.damagedQuantity) || 0,
          missingQuantity: Number(form.missingQuantity) || 0,
          actualDeliveryDate: form.actualDeliveryDate,
          discrepancyReason: form.discrepancyReason.trim() || undefined,
          notes: form.notes.trim() || undefined,
        }),
      {
        success: "Physical delivery verified and received into site inventory.",
        failure: "Failed to confirm delivery.",
      }
    );

  return {
    projects,
    activeTab,
    setActiveTab,
    selectedProject,
    setSelectedProject,
    query,
    ...data,
    counts,
    toast,
    dismissToast: dismiss,
    showToast: show,
    busy,
    recordConsumption,
    confirmDelivery,
  };
}
