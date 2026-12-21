import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, Truck, Wrench } from "lucide-react";
import { Button, DataTable, PageShell, ProjectFilter, RefreshButton, StatGrid, Tabs } from "../../components/common/index.js";
import { toDateInput, todayLocal } from "../../lib/dates.js";
import { useDialogState } from "../../hooks/useDialogState.js";
import { useSEEquipment } from "./equipment/useSEEquipment.js";
import { inventoryColumns, requestColumns, usageColumns } from "./equipment/SEEquipmentColumns.jsx";
import {
  EquipmentBreakdownModal,
  EquipmentRequestModal,
  EquipmentUsageModal,
  SEEquipmentDetailDrawer,
} from "./equipment/SEEquipmentModals.jsx";

const EMPTY_REQUEST = (projectId = "") => ({
  projectId,
  equipmentType: "EARTHMOVING",
  equipmentName: "",
  quantity: 1,
  startDate: todayLocal(),
  endDate: toDateInput(new Date(Date.now() + 14 * 86_400_000)),
  location: "Main Construction Yard",
  priority: "NORMAL",
  ownershipPreference: "ANY",
  justification: "",
});

const EMPTY_USAGE = () => ({
  activityDate: todayLocal(),
  operatingHours: "",
  fuelConsumedLiters: "",
  operatorName: "",
  workDescription: "",
  notes: "",
});

const EMPTY_BREAKDOWN = () => ({
  issueDescription: "",
  severity: "HIGH",
  breakdownDate: todayLocal(),
  notes: "",
});

export default function SiteEngineerEquipmentPage() {
  const e = useSEEquipment();
  const dialog = useDialogState();
  const [requestForm, setRequestForm] = useState(EMPTY_REQUEST);
  const [usageForm, setUsageForm] = useState(EMPTY_USAGE);
  const [breakdownForm, setBreakdownForm] = useState(EMPTY_BREAKDOWN);

  const kpis = [
    { title: "Assigned machinery", value: e.summary.totalEquipment, subtitle: "On-site equipment", icon: Truck, color: "blue", onClick: () => e.setActiveTab("inventory") },
    { title: "Active / in use", value: e.summary.inUse, subtitle: "Currently operating", icon: CheckCircle2, color: "emerald" },
    { title: "Under maintenance", value: e.summary.underMaintenance, subtitle: "Flagged for servicing", icon: Wrench, color: e.summary.underMaintenance > 0 ? "amber" : "slate" },
    { title: "Pending requests", value: e.summary.pendingRequests, subtitle: "Awaiting PM approval", icon: AlertTriangle, color: e.summary.pendingRequests > 0 ? "amber" : "slate", onClick: () => e.setActiveTab("requests") },
  ];

  const tabs = [
    { id: "inventory", label: "Site equipment", count: e.counts.inventory },
    { id: "requests", label: "My requests", count: e.counts.requests },
    { id: "usage", label: "Usage & fuel logs", count: e.counts.usage },
  ];

  const openRequest = () => {
    setRequestForm(EMPTY_REQUEST(e.projects[0]?.id));
    dialog.open("request-form");
  };

  const openUsage = (equipment) => {
    setUsageForm(EMPTY_USAGE());
    dialog.open("usage-form", equipment);
  };

  const openBreakdown = (equipment) => {
    setBreakdownForm(EMPTY_BREAKDOWN());
    dialog.open("breakdown-form", equipment);
  };

  return (
    <PageShell
      title="Equipment Management"
      subtitle="Monitor assigned site machinery, log operating hours, report breakdowns and request equipment."
      actions={
        <>
          <ProjectFilter projects={e.projects} value={e.selectedProject} onChange={e.setSelectedProject} />
          <RefreshButton onClick={e.query.reload} loading={e.query.loading} />
          <Button icon={Plus} onClick={openRequest}>
            Request equipment
          </Button>
        </>
      }
      toast={e.toast}
      onDismissToast={e.dismissToast}
      query={e.query}
    >
      <StatGrid items={kpis} />
      <Tabs tabs={tabs} activeTab={e.activeTab} onChange={e.setActiveTab} label="Equipment sections" />

      {e.activeTab === "inventory" && (
        <DataTable
          title="Site equipment"
          columns={inventoryColumns({
            onView: (equipment) => dialog.open("view-equipment", equipment),
            onLogUsage: openUsage,
            onReportBreakdown: openBreakdown,
          })}
          data={e.equipment}
          onRowClick={(equipment) => dialog.open("view-equipment", equipment)}
          searchPlaceholder="Search equipment…"
          searchFields={["equipmentName", "name", "equipmentCode", "status"]}
          emptyTitle="No equipment assigned"
          emptyDescription="No machinery is currently assigned to this site."
        />
      )}
      {e.activeTab === "requests" && (
        <DataTable
          title="My equipment requests"
          columns={requestColumns({
            onView: (request) => dialog.open("view-request", request),
            onCancel: (request) => e.cancelRequest(request.id),
          })}
          data={e.requests}
          onRowClick={(request) => dialog.open("view-request", request)}
          searchPlaceholder="Search requests…"
          searchFields={["requestNumber", "equipmentName", "status"]}
          emptyTitle="No equipment requests"
          emptyDescription="You have not requested any equipment yet."
        />
      )}
      {e.activeTab === "usage" && (
        <DataTable
          title="Usage & fuel logs"
          columns={usageColumns}
          data={e.usageHistory}
          searchPlaceholder="Search usage logs…"
          searchFields={["equipmentName", "operatorName"]}
          emptyTitle="No usage logs"
          emptyDescription="Log operating hours to start tracking equipment usage."
        />
      )}

      <EquipmentRequestModal
        isOpen={dialog.type === "request-form"}
        form={requestForm}
        setForm={setRequestForm}
        projects={e.projects}
        loading={e.busy}
        onClose={dialog.close}
        onSubmit={async () => {
          if (await e.createRequest({ ...requestForm, quantity: Number(requestForm.quantity || 1) })) dialog.close();
        }}
      />

      <EquipmentUsageModal
        equipment={dialog.type === "usage-form" ? dialog.item : null}
        form={usageForm}
        setForm={setUsageForm}
        loading={e.busy}
        onClose={dialog.close}
        onSubmit={async () => {
          if (
            await e.recordUsage(dialog.item.id, {
              ...usageForm,
              operatingHours: Number(usageForm.operatingHours),
              fuelConsumedLiters: usageForm.fuelConsumedLiters ? Number(usageForm.fuelConsumedLiters) : 0,
            })
          )
            dialog.close();
        }}
      />

      <EquipmentBreakdownModal
        equipment={dialog.type === "breakdown-form" ? dialog.item : null}
        form={breakdownForm}
        setForm={setBreakdownForm}
        loading={e.busy}
        onClose={dialog.close}
        onSubmit={async () => {
          if (await e.reportBreakdown(dialog.item.id, breakdownForm)) dialog.close();
        }}
      />

      <SEEquipmentDetailDrawer
        drawerType={dialog.type === "view-equipment" ? "equipment" : dialog.type === "view-request" ? "request" : null}
        equipment={dialog.type === "view-equipment" ? dialog.item : null}
        request={dialog.type === "view-request" ? dialog.item : null}
        onClose={dialog.close}
      />
    </PageShell>
  );
}