import { useState, useEffect, useMemo } from "react";
import {
  Boxes,
  Package,
  Truck,
  ClipboardList,
  History,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Building2,
  Calendar,
  X,
  TrendingDown,
  Layers,
  Plus,
  RefreshCw,
  Eye,
  Check,
} from "lucide-react";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import {
  PageHeader,
  StatisticsCard,
  DataTable,
  StatusBadge,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";

export default function MaterialTrackingPage() {
  const [activeTab, setActiveTab] = useState("inventory"); // "inventory" | "deliveries" | "consumption" | "transactions"
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Data states
  const [summary, setSummary] = useState({
    totalMaterials: 0,
    availableStock: 0,
    lowStock: 0,
    pendingDeliveries: 0,
  });
  const [inventory, setInventory] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [consumptions, setConsumptions] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [projects, setProjects] = useState([]);

  // Filter
  const [selectedProject, setSelectedProject] = useState("ALL");

  // Modals & Drawers
  const [usageTargetMaterial, setUsageTargetMaterial] = useState(null);
  const [usageForm, setUsageForm] = useState({
    quantity: "",
    consumptionDate: new Date().toISOString().split("T")[0],
    purpose: "",
    notes: "",
  });

  const [deliveryToConfirm, setDeliveryToConfirm] = useState(null);
  const [confirmForm, setConfirmForm] = useState({
    receivedQuantity: "",
    damagedQuantity: "0",
    missingQuantity: "0",
    actualDeliveryDate: new Date().toISOString().split("T")[0],
    discrepancyReason: "",
    notes: "",
  });

  const [viewingRecord, setViewingRecord] = useState(null);
  const [drawerType, setDrawerType] = useState(null); // 'material' | 'delivery'
  const [submitting, setSubmitting] = useState(false);

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    loadAllData();
  }, [selectedProject]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const projRes = await siteEngineerService.getProjects();
      if (projRes.success) {
        setProjects(projRes.data?.projects || projRes.data || []);
      }

      const params = selectedProject === "ALL" ? {} : { projectId: selectedProject };

      const [invRes, delRes, conRes, traRes] = await Promise.all([
        siteEngineerService.getMaterialTrackingInventory(params),
        siteEngineerService.getMaterialDeliveries(params),
        siteEngineerService.getMaterialConsumptions(params),
        siteEngineerService.getMaterialTransactions(params),
      ]);

      if (invRes.success) {
        setSummary(invRes.data?.summary || {
          totalMaterials: invRes.data?.materials?.length || 0,
          availableStock: (invRes.data?.materials || []).filter((m) => m.currentStock > (m.minStock || 0)).length,
          lowStock: (invRes.data?.materials || []).filter((m) => m.currentStock <= (m.minStock || 0)).length,
          pendingDeliveries: 0,
        });
        setInventory(invRes.data?.materials || invRes.data || []);
      }

      if (delRes.success) {
        const dList = delRes.data?.deliveries || delRes.data || [];
        setDeliveries(dList);
        setSummary((prev) => ({
          ...prev,
          pendingDeliveries: dList.filter((d) => d.status === "PENDING" || d.status === "IN_TRANSIT").length,
        }));
      }

      if (conRes.success) {
        setConsumptions(conRes.data?.consumptions || conRes.data || []);
      }

      if (traRes.success) {
        setTransactions(traRes.data?.transactions || traRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
    showToast("Material records synchronized.");
  };

  // Open Record Usage Modal
  const handleOpenUsageModal = (material) => {
    setUsageTargetMaterial(material);
    setUsageForm({
      quantity: "",
      consumptionDate: new Date().toISOString().split("T")[0],
      purpose: "",
      notes: "",
    });
  };

  // Submit Material Consumption
  const handleSubmitUsage = async (e) => {
    e.preventDefault();
    if (!usageTargetMaterial) return;

    const qty = Number(usageForm.quantity);
    if (!qty || qty <= 0) {
      showToast("Quantity must be greater than zero.", "error");
      return;
    }

    const available = Number(usageTargetMaterial.currentStock || usageTargetMaterial.quantity || 0);
    if (qty > available) {
      showToast(`Cannot consume ${qty}. Only ${available} available in site stock.`, "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId: usageTargetMaterial.projectId || (projects[0]?.id || ""),
        materialId: usageTargetMaterial.id,
        quantity: qty,
        unit: usageTargetMaterial.unit || "Units",
        consumptionDate: usageForm.consumptionDate,
        purpose: usageForm.purpose.trim() || "Site activity consumption",
        notes: usageForm.notes.trim() || undefined,
      };

      const res = await siteEngineerService.recordMaterialConsumption(payload);
      if (res.success) {
        showToast("Material consumption logged and inventory balance updated.");
        setUsageTargetMaterial(null);
        await loadAllData();
      } else {
        showToast(res.error || "Failed to record consumption", "error");
      }
    } catch (err) {
      showToast(err.message || "Error logging consumption", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Delivery Verification Modal
  const handleOpenDeliveryModal = (del) => {
    setDeliveryToConfirm(del);
    setConfirmForm({
      receivedQuantity: String(del.orderedQuantity || del.quantity || ""),
      damagedQuantity: "0",
      missingQuantity: "0",
      actualDeliveryDate: new Date().toISOString().split("T")[0],
      discrepancyReason: "",
      notes: "",
    });
  };

  // Submit Delivery Verification
  const handleSubmitDeliveryConfirmation = async (e) => {
    e.preventDefault();
    if (!deliveryToConfirm) return;

    const rcvd = Number(confirmForm.receivedQuantity);
    if (rcvd < 0) {
      showToast("Received quantity cannot be negative.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        receivedQuantity: rcvd,
        damagedQuantity: Number(confirmForm.damagedQuantity) || 0,
        missingQuantity: Number(confirmForm.missingQuantity) || 0,
        actualDeliveryDate: confirmForm.actualDeliveryDate,
        discrepancyReason: confirmForm.discrepancyReason.trim() || undefined,
        notes: confirmForm.notes.trim() || undefined,
      };

      const res = await siteEngineerService.confirmMaterialDelivery(deliveryToConfirm.id, payload);
      if (res.success) {
        showToast("Physical delivery verified and received into site inventory.");
        setDeliveryToConfirm(null);
        await loadAllData();
      } else {
        showToast(res.error || "Failed to confirm delivery", "error");
      }
    } catch (err) {
      showToast(err.message || "Error confirming delivery", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Inventory Table Columns
  const inventoryColumns = [
    {
      header: "Material Name",
      accessor: "materialName",
      render: (m) => (
        <div>
          <span className="font-semibold text-slate-900 dark:text-white">
            {m.materialName || m.name}
          </span>
          <div className="text-[11px] text-slate-500">{m.category || "General Material"}</div>
        </div>
      ),
    },
    {
      header: "Current Stock",
      accessor: "currentStock",
      render: (m) => {
        const qty = m.currentStock !== undefined ? m.currentStock : m.quantity || 0;
        const min = m.minStock || m.minimumStock || 10;
        const isLow = qty <= min;

        return (
          <div className="text-xs">
            <span className={`font-bold ${isLow ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-200"}`}>
              {qty} {m.unit || "Units"}
            </span>
            <div className="text-[11px] text-slate-400">Min: {min} {m.unit || "Units"}</div>
          </div>
        );
      },
    },
    {
      header: "Stock Status",
      accessor: "status",
      render: (m) => {
        const qty = m.currentStock !== undefined ? m.currentStock : m.quantity || 0;
        const min = m.minStock || m.minimumStock || 10;
        const status = qty === 0 ? "OUT_OF_STOCK" : qty <= min ? "LOW_STOCK" : "IN_STOCK";
        return <StatusBadge status={status} type="equipment" />;
      },
    },
    {
      header: "Project Site",
      accessor: "project",
      render: (m) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {m.project?.projectName || "Assigned Site"}
        </span>
      ),
    },
    {
      header: "Actions",
      align: "right",
      render: (m) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => {
              setViewingRecord(m);
              setDrawerType("material");
            }}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenUsageModal(m)}
            disabled={(m.currentStock || m.quantity || 0) <= 0}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:hover:bg-blue-600 rounded-lg shadow-sm transition-colors"
          >
            <TrendingDown className="w-3.5 h-3.5" />
            Record Usage
          </button>
        </div>
      ),
    },
  ];

  // 2. Deliveries Table Columns
  const deliveryColumns = [
    {
      header: "Delivery #",
      accessor: "deliveryNumber",
      render: (d) => (
        <div>
          <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
            {d.deliveryNumber || `#DEL-${d.id?.slice(-5)}`}
          </span>
          <div className="text-[11px] text-slate-500">
            PO: {d.purchaseOrderNumber || d.poNumber || "N/A"}
          </div>
        </div>
      ),
    },
    {
      header: "Material",
      accessor: "materialName",
      render: (d) => (
        <div>
          <span className="font-medium text-slate-900 dark:text-white">
            {d.materialName || d.itemName}
          </span>
          <div className="text-[11px] text-slate-500">Supplier: {d.supplierName || "Approved Vendor"}</div>
        </div>
      ),
    },
    {
      header: "Quantities",
      accessor: "orderedQuantity",
      render: (d) => (
        <div className="text-xs">
          <div>Ordered: <span className="font-semibold">{d.orderedQuantity || d.quantity} {d.unit}</span></div>
          {d.receivedQuantity !== undefined && d.receivedQuantity !== null && (
            <div className="text-emerald-600 dark:text-emerald-400">
              Received: <span className="font-semibold">{d.receivedQuantity} {d.unit}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      header: "Delivery Date",
      accessor: "deliveryDate",
      render: (d) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
          {d.deliveryDate ? new Date(d.deliveryDate).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Status",
      accessor: "status",
      render: (d) => <StatusBadge status={d.status} type="equipment" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (d) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => {
              setViewingRecord(d);
              setDrawerType("delivery");
            }}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          {d.status !== "DELIVERED" && d.status !== "COMPLETED" && (
            <button
              onClick={() => handleOpenDeliveryModal(d)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              Confirm Delivery
            </button>
          )}
        </div>
      ),
    },
  ];

  // 3. Consumption Table Columns
  const consumptionColumns = [
    {
      header: "Date",
      accessor: "consumptionDate",
      render: (c) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {c.consumptionDate ? new Date(c.consumptionDate).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Material",
      accessor: "materialName",
      render: (c) => (
        <span className="font-medium text-slate-900 dark:text-white text-xs">
          {c.material?.materialName || c.materialName || "Material Item"}
        </span>
      ),
    },
    {
      header: "Quantity Consumed",
      accessor: "quantity",
      render: (c) => (
        <span className="font-bold text-rose-600 dark:text-rose-400 text-xs">
          -{c.quantity} {c.unit || "Units"}
        </span>
      ),
    },
    {
      header: "Purpose / Activity",
      accessor: "purpose",
      render: (c) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {c.purpose || "Site Works"}
        </span>
      ),
    },
    {
      header: "Recorded By",
      accessor: "user",
      render: (c) => (
        <span className="text-xs text-slate-500">
          {c.user?.fullName || "Site Engineer"}
        </span>
      ),
    },
  ];

  // 4. Transaction History Table Columns
  const transactionColumns = [
    {
      header: "Date & Time",
      accessor: "createdAt",
      render: (t) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {t.createdAt ? new Date(t.createdAt).toLocaleString() : "-"}
        </span>
      ),
    },
    {
      header: "Transaction Type",
      accessor: "transactionType",
      render: (t) => {
        const type = t.transactionType || (t.quantity > 0 ? "IN" : "OUT");
        return (
          <span
            className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${
              type === "IN" || type === "DELIVERY"
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
            }`}
          >
            {type}
          </span>
        );
      },
    },
    {
      header: "Material",
      accessor: "materialName",
      render: (t) => (
        <span className="font-medium text-slate-900 dark:text-white text-xs">
          {t.material?.materialName || t.materialName || "Material Item"}
        </span>
      ),
    },
    {
      header: "Quantity",
      accessor: "quantity",
      render: (t) => (
        <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">
          {t.quantity} {t.unit || "Units"}
        </span>
      ),
    },
    {
      header: "Reference / Notes",
      accessor: "reference",
      render: (t) => (
        <span className="text-xs text-slate-500 truncate max-w-xs block">
          {t.reference || t.notes || "System update"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 ${
            toastMessage.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/90 dark:border-rose-800 dark:text-rose-200"
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        breadcrumb="Site Engineer / Materials"
        title="Material Tracking & Site Inventory"
        subtitle="Monitor physical site stock levels, log material consumption, and verify vendor deliveries."
        primaryAction={
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      {/* 4 Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatisticsCard
          title="Total Material Types"
          value={summary.totalMaterials}
          icon={Boxes}
          color="blue"
          onClick={() => setActiveTab("inventory")}
          selected={activeTab === "inventory"}
        />
        <StatisticsCard
          title="Available Stock"
          value={summary.availableStock}
          icon={Package}
          color="emerald"
        />
        <StatisticsCard
          title="Low Stock Items"
          value={summary.lowStock}
          icon={AlertTriangle}
          color="rose"
        />
        <StatisticsCard
          title="Pending Deliveries"
          value={summary.pendingDeliveries}
          icon={Truck}
          color="amber"
          onClick={() => setActiveTab("deliveries")}
          selected={activeTab === "deliveries"}
        />
      </div>

      {/* Filter Bar & Tabs Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        {/* Tabs */}
        <div className="flex items-center gap-1">
          {[
            { id: "inventory", label: "1. Site Inventory", icon: Boxes },
            { id: "deliveries", label: "2. Physical Deliveries", icon: Truck },
            { id: "consumption", label: "3. Usage History", icon: TrendingDown },
            { id: "transactions", label: "4. All Transactions", icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Project Selector */}
        <div className="flex items-center gap-2">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Project Sites</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* SECTION 1: SITE INVENTORY TABLE */}
      {activeTab === "inventory" && (
        <div className="space-y-3">
          <DataTable
            columns={inventoryColumns}
            data={inventory}
            loading={loading}
            searchable={true}
            searchPlaceholder="Search site inventory materials..."
            onRowClick={(m) => {
              setViewingRecord(m);
              setDrawerType("material");
            }}
            emptyMessage="No material inventory records found for this project."
          />
        </div>
      )}

      {/* SECTION 2: PHYSICAL DELIVERIES TABLE */}
      {activeTab === "deliveries" && (
        <div className="space-y-3">
          <DataTable
            columns={deliveryColumns}
            data={deliveries}
            loading={loading}
            searchable={true}
            searchPlaceholder="Search delivery code, supplier, material..."
            onRowClick={(d) => {
              setViewingRecord(d);
              setDrawerType("delivery");
            }}
            emptyMessage="No physical deliveries scheduled or recorded."
          />
        </div>
      )}

      {/* SECTION 3: USAGE CONSUMPTION TABLE */}
      {activeTab === "consumption" && (
        <div className="space-y-3">
          <DataTable
            columns={consumptionColumns}
            data={consumptions}
            loading={loading}
            searchable={true}
            searchPlaceholder="Search material consumption records..."
            emptyMessage="No material usage logged yet."
          />
        </div>
      )}

      {/* SECTION 4: ALL TRANSACTIONS TABLE */}
      {activeTab === "transactions" && (
        <div className="space-y-3">
          <DataTable
            columns={transactionColumns}
            data={transactions}
            loading={loading}
            searchable={true}
            searchPlaceholder="Search stock transaction records..."
            emptyMessage="No material transactions recorded."
          />
        </div>
      )}

      {/* MODAL: Record Material Usage Form */}
      {usageTargetMaterial && (
        <CreateEditModal
          isOpen={Boolean(usageTargetMaterial)}
          onClose={() => setUsageTargetMaterial(null)}
          title={`Record Consumption: ${usageTargetMaterial.materialName || usageTargetMaterial.name}`}
          subtitle={`Available on site: ${usageTargetMaterial.currentStock || usageTargetMaterial.quantity || 0} ${usageTargetMaterial.unit || "Units"}`}
          onSubmit={handleSubmitUsage}
          submitLabel="Log Material Consumption"
          loading={submitting}
        >
          <div className="space-y-4">
            <FormField
              label={`Quantity Consumed (${usageTargetMaterial.unit || "Units"})`}
              required
            >
              <input
                type="number"
                min="0.1"
                step="any"
                max={usageTargetMaterial.currentStock || usageTargetMaterial.quantity || 999999}
                value={usageForm.quantity}
                onChange={(e) => setUsageForm({ ...usageForm, quantity: e.target.value })}
                placeholder="Enter quantity used on site"
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Consumption Date" required>
              <input
                type="date"
                value={usageForm.consumptionDate}
                onChange={(e) => setUsageForm({ ...usageForm, consumptionDate: e.target.value })}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Purpose / Specific Construction Task" required>
              <input
                type="text"
                value={usageForm.purpose}
                onChange={(e) => setUsageForm({ ...usageForm, purpose: e.target.value })}
                placeholder="e.g. Pouring Level 2 beams & columns"
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Additional Notes">
              <textarea
                value={usageForm.notes}
                onChange={(e) => setUsageForm({ ...usageForm, notes: e.target.value })}
                placeholder="Batch numbers, testing samples taken..."
                rows={2}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* MODAL: Confirm Delivery Form */}
      {deliveryToConfirm && (
        <CreateEditModal
          isOpen={Boolean(deliveryToConfirm)}
          onClose={() => setDeliveryToConfirm(null)}
          title={`Verify Delivery: ${deliveryToConfirm.deliveryNumber || "Material Shipment"}`}
          subtitle={`Ordered: ${deliveryToConfirm.orderedQuantity || deliveryToConfirm.quantity} ${deliveryToConfirm.unit || "Units"}`}
          onSubmit={handleSubmitDeliveryConfirmation}
          submitLabel="Verify & Accept Delivery"
          submitVariant="success"
          loading={submitting}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <FormField label="Received Qty" required>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={confirmForm.receivedQuantity}
                  onChange={(e) => setConfirmForm({ ...confirmForm, receivedQuantity: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>

              <FormField label="Damaged Qty">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={confirmForm.damagedQuantity}
                  onChange={(e) => setConfirmForm({ ...confirmForm, damagedQuantity: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>

              <FormField label="Missing Qty">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={confirmForm.missingQuantity}
                  onChange={(e) => setConfirmForm({ ...confirmForm, missingQuantity: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <FormField label="Actual Delivery Date" required>
              <input
                type="date"
                value={confirmForm.actualDeliveryDate}
                onChange={(e) => setConfirmForm({ ...confirmForm, actualDeliveryDate: e.target.value })}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Discrepancy / Inspection Remarks (if any)">
              <input
                type="text"
                value={confirmForm.discrepancyReason}
                onChange={(e) => setConfirmForm({ ...confirmForm, discrepancyReason: e.target.value })}
                placeholder="e.g. 2 bags torn in transit, replacement requested"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* Record Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(viewingRecord)}
        onClose={() => {
          setViewingRecord(null);
          setDrawerType(null);
        }}
        title={
          drawerType === "material"
            ? viewingRecord?.materialName || viewingRecord?.name
            : viewingRecord?.deliveryNumber || "Delivery Details"
        }
        subtitle={drawerType === "material" ? "Site Material Inventory Record" : "Physical Delivery Information"}
        width="max-w-xl"
      >
        {viewingRecord && drawerType === "material" && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400 block mb-1">Current Stock</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">
                  {viewingRecord.currentStock !== undefined ? viewingRecord.currentStock : viewingRecord.quantity || 0} {viewingRecord.unit}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Minimum Stock</span>
                <span className="text-lg font-bold text-slate-700 dark:text-slate-300">
                  {viewingRecord.minStock || viewingRecord.minimumStock || 10} {viewingRecord.unit}
                </span>
              </div>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
              <span className="text-slate-400 block">Category</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {viewingRecord.category || "General"}
              </span>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
              <span className="text-slate-400 block">Project Site</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {viewingRecord.project?.projectName || "Assigned Project"}
              </span>
            </div>
          </div>
        )}

        {viewingRecord && drawerType === "delivery" && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400 block mb-1">Status</span>
                <StatusBadge status={viewingRecord.status} type="equipment" />
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Delivery Date</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingRecord.deliveryDate ? new Date(viewingRecord.deliveryDate).toLocaleDateString() : "-"}
                </span>
              </div>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
              <span className="text-slate-400 block">Material</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {viewingRecord.materialName} ({viewingRecord.orderedQuantity} {viewingRecord.unit})
              </span>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
              <span className="text-slate-400 block">Supplier</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {viewingRecord.supplierName || "Approved Vendor"}
              </span>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
