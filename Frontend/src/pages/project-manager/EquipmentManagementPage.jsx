import React, { useState } from "react";
import { CheckCircle2, Clock, Eye, Truck, Wrench } from "lucide-react";
import { DataTable, PageShell, ProjectFilter, RefreshButton, StatGrid, StatusBadge, Tabs } from "../../components/common/index.js";
import { dateOnly } from "../../lib/dates.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { usePMEquipment } from "./equipment/usePMEquipment.js";
import { PMEquipmentDrawer, PMReviewEquipmentModal } from "./equipment/PMEquipmentModals.jsx";

const TABS = [
  { id: "inventory", label: "Equipment Fleet", icon: Truck },
  { id: "requests", label: "Allocation Requests", icon: Clock },
];

export default function PMEquipmentManagementPage() {
  const e = usePMEquipment();
  const [activeTab, setActiveTab] = useState("inventory");
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [detailedEquipment, setDetailedEquipment] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    request: null,
    decision: "APPROVE",
    allocatedEquipmentId: "",
    projectId: "",
    startDate: "",
    endDate: "",
    comments: "",
  });

  const openDetails = async (eq) => {
    setSelectedEquipment(eq);
    setDetailedEquipment(null);
    setLoadingDetails(true);
    try {
      const res = await projectManagerService.getEquipmentDetails(eq.id);
      if (res?.success) setDetailedEquipment(res.data);
    } finally {
      setLoadingDetails(false);
    }
  };

  const kpis = [
    { title: "Total Fleet", value: e.counts.totalEquipment, subtitle: "Company & rented units", icon: Truck, color: "blue", onClick: () => setActiveTab("inventory") },
    { title: "Available", value: e.counts.available, subtitle: "Ready for deployment", icon: CheckCircle2, color: "emerald" },
    { title: "Assigned / In Use", value: e.counts.assignedInUse, subtitle: "Active on project sites", icon: Clock, color: "indigo" },
    { title: "Pending Requests", value: e.counts.pendingRequests, subtitle: "Awaiting PM review", icon: Wrench, color: e.counts.pendingRequests > 0 ? "amber" : "slate", onClick: () => setActiveTab("requests") },
  ];

  const inventoryColumns = [
    { key: "code", label: "Equipment ID", sortable: true, render: (r) => <span className="font-mono text-xs font-bold text-teal-600 dark:text-cyan-400">{r.code || r.id?.substring(0, 8).toUpperCase() || "â€”"}</span> },
    {
      key: "name",
      label: "Equipment Name",
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">{r.name}</div>
          {r.serialOrPlate && <div className="text-[11px] font-mono text-slate-400">SN/Plate: {r.serialOrPlate}</div>}
        </div>
      ),
    },
    { key: "category", label: "Category", render: (r) => r.category || "General" },
    { key: "projectName", label: "Current Project", render: (r) => r.projectName || "Central Depot" },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (r) => (
        <button onClick={() => openDetails(r)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="View Details">
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  const requestColumns = [
    { key: "requestNumber", label: "Request #", render: (r) => <span className="font-mono text-xs font-bold text-teal-600 dark:text-cyan-400">{r.requestNumber || r.id?.substring(0, 8)}</span> },
    { key: "equipmentName", label: "Equipment", render: (r) => <span className="font-bold">{r.equipmentName} ({r.quantity || 1})</span> },
    { key: "project", label: "Project", render: (r) => r.project?.projectName || "â€”" },
    { key: "priority", label: "Priority", render: (r) => <StatusBadge status={r.priority || "NORMAL"} type="priority" /> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (r) =>
        ["PENDING", "SUBMITTED", "IN_REVIEW"].includes(r.status) ? (
          <button
            onClick={() =>
              setReviewModal({
                isOpen: true,
                request: r,
                decision: "APPROVE",
                allocatedEquipmentId: "",
                projectId: r.projectId || "",
                startDate: dateOnly(r.startDate) || "",
                endDate: dateOnly(r.endDate) || "",
                comments: "",
              })
            }
            className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
          >
            Review
          </button>
        ) : (
          <span className="text-xs text-slate-400">Processed</span>
        ),
    },
  ];

  return (
    <PageShell
      title="Equipment Management"
      subtitle="Monitor fleet availability, maintenance records, and site engineer allocation requests"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <ProjectFilter projects={e.projects} value={e.selectedProjectId} onChange={e.setSelectedProjectId} />
          <RefreshButton onClick={e.query.reload} loading={e.query.loading} />
        </div>
      }
      toast={e.toast}
      onDismissToast={e.dismissToast}
      query={e.query}
    >
      <StatGrid items={kpis} />
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "inventory" && (
        <DataTable
          title="Equipment Fleet"
          columns={inventoryColumns}
          data={e.filteredEquipment}
          searchPlaceholder="Search equipment..."
          searchFields={["name", "code", "category", "projectName"]}
        />
      )}

      {activeTab === "requests" && (
        <DataTable
          title="Equipment Allocation Requests"
          columns={requestColumns}
          data={e.requestsList}
          searchPlaceholder="Search requests..."
          searchFields={["equipmentName", "requestNumber"]}
        />
      )}

      <PMEquipmentDrawer
        equipment={selectedEquipment}
        detailedEquipment={detailedEquipment}
        loading={loadingDetails}
        onClose={() => {
          setSelectedEquipment(null);
          setDetailedEquipment(null);
        }}
      />

      <PMReviewEquipmentModal
        state={reviewModal}
        setState={setReviewModal}
        equipmentList={e.equipmentList}
        submitting={e.busy}
        onClose={() => setReviewModal((p) => ({ ...p, isOpen: false }))}
        onSubmit={async () => {
          if (await e.submitReview(reviewModal)) setReviewModal((p) => ({ ...p, isOpen: false, request: null }));
        }}
      />
    </PageShell>
  );
}
