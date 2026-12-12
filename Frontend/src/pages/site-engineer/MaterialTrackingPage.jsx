import React, { useState } from "react";
import { AlertTriangle, Package, TrendingDown, Truck } from "lucide-react";
import { DataTable, PageShell, ProjectFilter, RefreshButton, StatGrid, Tabs } from "../../components/common/index.js";
import { todayLocal } from "../../lib/dates.js";
import { useDialogState } from "../../hooks/useDialogState.js";
import { useSEMaterialTracking } from "./material-tracking/useSEMaterialTracking.js";
import {
  consumptionColumns,
  deliveryColumns,
  inventoryColumns,
  transactionColumns,
} from "./material-tracking/SEMaterialTrackingColumns.jsx";
import {
  ConfirmDeliveryModal,
  MaterialConsumptionModal,
  SEMaterialDetailDrawer,
} from "./material-tracking/SEMaterialTrackingModals.jsx";

const EMPTY_USAGE = () => ({ quantity: "", consumptionDate: todayLocal(), purpose: "", notes: "" });

const EMPTY_CONFIRMATION = (delivery) => ({
  receivedQuantity: String(delivery?.orderedQuantity || delivery?.quantity || ""),
  damagedQuantity: "0",
  missingQuantity: "0",
  actualDeliveryDate: todayLocal(),
  discrepancyReason: "",
  notes: "",
});

export default function SiteEngineerMaterialTrackingPage({ embedded = false }) {
  const m = useSEMaterialTracking();
  const dialog = useDialogState();
  const [usageForm, setUsageForm] = useState(EMPTY_USAGE);
  const [confirmForm, setConfirmForm] = useState(() => EMPTY_CONFIRMATION());

  const kpis = [
    { title: "Site materials", value: m.summary.totalMaterials, subtitle: "Tracked stock items", icon: Package, color: "blue", onClick: () => m.setActiveTab("inventory") },
    { title: "Low stock alerts", value: m.summary.lowStockCount, subtitle: "Below minimum threshold", icon: AlertTriangle, color: m.summary.lowStockCount > 0 ? "rose" : "slate" },
    { title: "Pending deliveries", value: m.summary.pendingDeliveries, subtitle: "Awaiting site confirmation", icon: Truck, color: m.summary.pendingDeliveries > 0 ? "amber" : "slate", onClick: () => m.setActiveTab("deliveries") },
    { title: "Usage logs", value: m.summary.totalConsumptions, subtitle: "Recorded site consumptions", icon: TrendingDown, color: "emerald", onClick: () => m.setActiveTab("consumption") },
  ];

  const tabs = [
    { id: "inventory", label: "Site inventory", count: m.counts.inventory },
    { id: "deliveries", label: "Deliveries", count: m.counts.deliveries },
    { id: "consumption", label: "Consumption logs", count: m.counts.consumption },
    { id: "transactions", label: "Stock ledger", count: m.counts.transactions },
  ];

  const openUsage = (material) => {
    setUsageForm(EMPTY_USAGE());
    dialog.open("usage", material);
  };

  const openConfirmDelivery = (delivery) => {
    setConfirmForm(EMPTY_CONFIRMATION(delivery));
    dialog.open("confirm-delivery", delivery);
  };

  return (
    <PageShell
      embedded={embedded}
      title="Material Tracking & Inventory"
      subtitle="Verify site deliveries, log material consumption and monitor site stock."
      actions={
        <>
          <ProjectFilter projects={m.projects} value={m.selectedProject} onChange={m.setSelectedProject} />
          <RefreshButton onClick={m.query.reload} loading={m.query.loading} />
        </>
      }
      toast={m.toast}
      onDismissToast={m.dismissToast}
      query={m.query}
    >
      <StatGrid items={kpis} />
      <Tabs tabs={tabs} activeTab={m.activeTab} onChange={m.setActiveTab} label="Material tracking sections" />

      {m.activeTab === "inventory" && (
        <DataTable
          title="Site inventory"
          columns={inventoryColumns({
            onView: (material) => dialog.open("material", material),
            onRecordUsage: openUsage,
          })}
          data={m.inventory}
          onRowClick={(material) => dialog.open("material", material)}
          searchPlaceholder="Search materials…"
          searchFields={["materialName", "name", "category"]}
          emptyTitle="No site materials"
          emptyDescription="No materials are tracked for this site yet."
        />
      )}
      {m.activeTab === "deliveries" && (
        <DataTable
          title="Deliveries"
          columns={deliveryColumns({
            onView: (delivery) => dialog.open("delivery", delivery),
            onConfirm: openConfirmDelivery,
          })}
          data={m.deliveries}
          onRowClick={(delivery) => dialog.open("delivery", delivery)}
          searchPlaceholder="Search deliveries…"
          searchFields={["deliveryNumber", "materialName", "supplierName", "status"]}
          emptyTitle="No deliveries"
          emptyDescription="No deliveries have been recorded for this site."
        />
      )}
      {m.activeTab === "consumption" && (
        <DataTable
          title="Consumption logs"
          columns={consumptionColumns}
          data={m.consumptions}
          searchPlaceholder="Search consumption logs…"
          searchFields={["materialName", "purpose"]}
          emptyTitle="No consumption logs"
          emptyDescription="Recorded material usage will appear here."
        />
      )}
      {m.activeTab === "transactions" && (
        <DataTable
          title="Stock ledger"
          columns={transactionColumns}
          data={m.transactions}
          searchPlaceholder="Search ledger…"
          searchFields={["type", "materialName"]}
          emptyTitle="No ledger entries"
          emptyDescription="Stock movements will appear here as materials move on site."
        />
      )}

      <MaterialConsumptionModal
        material={dialog.type === "usage" ? dialog.item : null}
        form={usageForm}
        setForm={setUsageForm}
        loading={m.busy}
        onClose={dialog.close}
        onSubmit={async () => {
          const qty = Number(usageForm.quantity);
          const available = Number(dialog.item?.currentStock ?? dialog.item?.quantity ?? 0);
          if (!qty || qty <= 0) return m.showToast("error", "Enter a valid consumed quantity.");
          if (qty > available) return m.showToast("error", `Cannot consume ${qty}. Only ${available} available in site stock.`);
          if (await m.recordConsumption(dialog.item, usageForm)) dialog.close();
        }}
      />

      <ConfirmDeliveryModal
        delivery={dialog.type === "confirm-delivery" ? dialog.item : null}
        form={confirmForm}
        setForm={setConfirmForm}
        loading={m.busy}
        onClose={dialog.close}
        onSubmit={async () => {
          if (Number(confirmForm.receivedQuantity) < 0) return m.showToast("error", "Received quantity cannot be negative.");
          if (await m.confirmDelivery(dialog.item.id, confirmForm)) dialog.close();
        }}
      />

      <SEMaterialDetailDrawer
        drawerType={dialog.type === "material" || dialog.type === "delivery" ? dialog.type : null}
        record={dialog.type === "material" || dialog.type === "delivery" ? dialog.item : null}
        onClose={dialog.close}
      />
    </PageShell>
  );
}