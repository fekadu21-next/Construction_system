import React, { useCallback, useState } from "react";
import { Layers, Package, Boxes } from "lucide-react";
import { PageHeader, Tabs, DataTable, StatusBadge, QueryBoundary } from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../hooks/useAsyncData.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { pmKeys } from "../../lib/queryKeys.js";
import { formatDate, formatETB } from "../../lib/format.js";
import PMMaterialRequestsPage from "./MaterialRequestsPage.jsx";
import PMMaterialTrackingPage from "./MaterialTrackingPage.jsx";

const TABS = [
  { id: "plan", label: "Material Plan", icon: Layers },
  { id: "requests", label: "Material Requests", icon: Package },
  { id: "tracking", label: "Tracking, Usage & Stock", icon: Boxes },
];

const PLAN_COLS = [
  { key: "name", label: "Material", render: (r) => <span className="font-bold">{r.name}</span> },
  { key: "specification", label: "Specification", render: (r) => r.specification || "—" },
  { key: "plannedQuantity", label: "Planned Qty", render: (r) => `${Number(r.plannedQuantity).toLocaleString()} ${r.unit}` },
  { key: "requiredDate", label: "Required Date", render: (r) => formatDate(r.requiredDate) },
  { key: "estimatedTotalCost", label: "Est. Cost", render: (r) => formatETB(r.estimatedTotalCost) },
  { key: "version", label: "Version", render: (r) => <StatusBadge status={`v${r.version || 1}`} /> },
];

export default function PMMaterialManagementPage() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("plan");

  const fetchPlan = useCallback(
    () => projectManagerService.getPlanningResources(selectedProjectId, { category: "MATERIAL", status: "ACTIVE" }),
    [selectedProjectId]
  );

  const planQuery = useAsyncData(fetchPlan, "Failed to load planned materials.", {
    cacheKey: pmKeys.materialPlan(selectedProjectId),
    enabled: Boolean(selectedProjectId && activeTab === "plan"),
  });

  const plannedMaterials = planQuery.data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Material Management"
        subtitle="Manage planned materials, SE material requests, procurement tracking, site usage, and project stock."
      />
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "plan" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-3">
            <h3 className="text-base font-bold">Planned Project Materials (from Phase 1 Resource Plan)</h3>
            <p className="text-xs text-slate-500">Authoritative material baseline. Revise in Project Planning & Budget.</p>
          </div>
          {!selectedProjectId ? (
            <p className="text-sm text-slate-500 py-6 text-center">Select a project from the top bar to view planned materials.</p>
          ) : (
            <QueryBoundary loading={planQuery.loading} error={planQuery.error} data={planQuery.data} onRetry={planQuery.reload}>
              <DataTable columns={PLAN_COLS} data={plannedMaterials} emptyTitle="No materials planned" emptyDescription="No materials have been added in the Phase 1 resource plan yet." />
            </QueryBoundary>
          )}
        </div>
      )}

      {activeTab === "requests" && <PMMaterialRequestsPage embedded />}
      {activeTab === "tracking" && <PMMaterialTrackingPage embedded />}
    </div>
  );
}
