import React, { useState, useEffect } from "react";
import { Layers, Package, Boxes, TrendingUp, Warehouse } from "lucide-react";
import { PageHeader, Tabs, DataTable, StatusBadge } from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import api from "../../services/api.js";
import PMMaterialRequestsPage from "./MaterialRequestsPage.jsx";
import PMMaterialTrackingPage from "./MaterialTrackingPage.jsx";

export default function PMMaterialManagementPage() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("plan");
  const [plannedMaterials, setPlannedMaterials] = useState([]);
  const [loadingPlan, setLoadingPlan] = useState(false);

  useEffect(() => {
    if (!selectedProjectId || activeTab !== "plan") return;
    setLoadingPlan(true);
    api
      .get(`/api/project-manager/planning/${selectedProjectId}/resources`, {
        params: { category: "MATERIAL", status: "ACTIVE" },
      })
      .then((res) => {
        if (res.data?.success) setPlannedMaterials(res.data.data.items || []);
      })
      .catch(() => {})
      .finally(() => setLoadingPlan(false));
  }, [selectedProjectId, activeTab]);

  const tabs = [
    { id: "plan", label: "Material Plan", icon: Layers },
    { id: "requests", label: "Material Requests", icon: Package },
    { id: "tracking", label: "Tracking, Usage & Stock", icon: Boxes },
  ];

  const planCols = [
    { key: "name", label: "Material", render: (r) => <span className="font-bold">{r.name}</span> },
    { key: "specification", label: "Specification", render: (r) => r.specification || "—" },
    { key: "plannedQuantity", label: "Planned Qty", render: (r) => `${Number(r.plannedQuantity).toLocaleString()} ${r.unit}` },
    { key: "requiredDate", label: "Required Date", render: (r) => (r.requiredDate ? new Date(r.requiredDate).toLocaleDateString() : "—") },
    { key: "estimatedTotalCost", label: "Est. Cost", render: (r) => `${Number(r.estimatedTotalCost || 0).toLocaleString()} ETB` },
    { key: "version", label: "Version", render: (r) => <StatusBadge status={`v${r.version || 1}`} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Material Management"
        subtitle="Manage planned materials, SE material requests, procurement tracking, site usage, and project stock."
      />
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "plan" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-3">
            <h3 className="text-base font-bold">Planned Project Materials (from Phase 1 Resource Plan)</h3>
            <p className="text-xs text-slate-500">Authoritative material baseline. Revise in Project Planning & Budget.</p>
          </div>
          {loadingPlan ? (
            <div className="h-32 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ) : (
            <DataTable columns={planCols} data={plannedMaterials} emptyMessage="No materials planned in Phase 1 Resource Plan yet." />
          )}
        </div>
      )}

      {activeTab === "requests" && <PMMaterialRequestsPage />}
      {activeTab === "tracking" && <PMMaterialTrackingPage />}
    </div>
  );
}
