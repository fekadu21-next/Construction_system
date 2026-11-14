import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Boxes,
  Package,
  Truck,
  ClipboardList,
  History,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Plus,
  ArrowRight,
  TrendingDown,
  ShieldCheck,
  Building2,
  Calendar,
  X,
  FileSpreadsheet,
  Activity,
  Layers,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

const STOCK_STATUS_BADGES = {
  IN_STOCK: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300",
  LOW_STOCK: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300",
  OUT_OF_STOCK: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300",
  NOT_STOCKED: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300",
};

const DELIVERY_STATUS_BADGES = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300",
  IN_TRANSIT: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300",
  DELIVERED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300",
  PARTIALLY_DELIVERED: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300",
  DELAYED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300",
};

export default function MaterialTrackingPage() {
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState("inventory"); // "inventory" | "deliveries" | "consumption" | "transactions"
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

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

  // Filters
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modals & Forms
  const [deliveryToConfirm, setDeliveryToConfirm] = useState(null);
  const [confirmForm, setConfirmForm] = useState({
    receivedQuantity: "",
    damagedQuantity: "0",
    missingQuantity: "0",
    actualDeliveryDate: new Date().toISOString().split("T")[0],
    discrepancyReason: "",
    notes: "",
  });

  const [consumptionModal, setConsumptionModal] = useState(null);
  const [consumptionForm, setConsumptionForm] = useState({
    projectId: "",
    materialId: "",
    quantity: "",
    unit: "Bags",
    consumptionDate: new Date().toISOString().split("T")[0],
    activityId: "",
    taskId: "",
    purpose: "",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    loadAllData();
  }, [selectedProject, statusFilter]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [invRes, delRes, conRes, trxRes] = await Promise.all([
        siteEngineerService.getMaterialTrackingInventory({
          projectId: selectedProject === "ALL" ? "" : selectedProject,
          status: statusFilter === "ALL" ? "" : statusFilter,
        }),
        siteEngineerService.getMaterialDeliveries({
          projectId: selectedProject === "ALL" ? "" : selectedProject,
        }),
        siteEngineerService.getMaterialConsumptions({
          projectId: selectedProject === "ALL" ? "" : selectedProject,
        }),
        siteEngineerService.getMaterialTransactions({
          projectId: selectedProject === "ALL" ? "" : selectedProject,
        }),
      ]);

      if (invRes.success) {
        setSummary(invRes.data?.summary || summary);
        setInventory(invRes.data?.inventory || []);
        setProjects(invRes.data?.projects || []);
        if (!consumptionForm.projectId && invRes.data?.projects?.length > 0) {
          setConsumptionForm((prev) => ({ ...prev, projectId: invRes.data.projects[0].id }));
        }
      }

      if (delRes.success) {
        setDeliveries(delRes.data?.deliveries || []);
      }

      if (conRes.success) {
        setConsumptions(conRes.data?.consumptions || []);
      }

      if (trxRes.success) {
        setTransactions(trxRes.data?.transactions || []);
      }
    } catch (err) {
      showToast("error", "Failed to load material tracking data.");
    } finally {
      setLoading(false);
    }
  };

  // Open delivery confirmation modal
  const openConfirmModal = (del) => {
    setDeliveryToConfirm(del);
    setConfirmForm({
      receivedQuantity: del.orderedQuantity ? del.orderedQuantity.toString() : "0",
      damagedQuantity: "0",
      missingQuantity: "0",
      actualDeliveryDate: new Date().toISOString().split("T")[0],
      discrepancyReason: "",
      notes: "",
    });
  };

  const handleConfirmDeliverySubmit = async (e) => {
    e.preventDefault();
    if (!deliveryToConfirm) return;

    const rQty = Number(confirmForm.receivedQuantity);
    if (isNaN(rQty) || rQty < 0) {
      showToast("error", "Please provide a valid non-negative received quantity.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await siteEngineerService.confirmMaterialDelivery(deliveryToConfirm.id, confirmForm);
      if (res.success) {
        showToast("success", res.message || "Delivery confirmed and inventory updated.");
        setDeliveryToConfirm(null);
        await loadAllData();
      } else {
        showToast("error", res.error || "Failed to confirm delivery.");
      }
    } catch (err) {
      showToast("error", err.message || "Confirmation error.");
    } finally {
      setSubmitting(false);
    }
  };

  // Open consumption modal prefilled
  const openConsumptionModal = (item) => {
    setConsumptionModal(item);
    setConsumptionForm({
      projectId: item.projectId,
      materialId: item.materialId,
      quantity: "",
      unit: item.unit || "Bags",
      consumptionDate: new Date().toISOString().split("T")[0],
      activityId: "",
      taskId: "",
      purpose: `Construction work on ${item.projectName}`,
      notes: "",
    });
  };

  const handleRecordConsumptionSubmit = async (e) => {
    e.preventDefault();

    const selectedItem = consumptionModal || inventory.find((i) => i.materialId === consumptionForm.materialId);
    const qty = Number(consumptionForm.quantity);

    if (!consumptionForm.projectId || !consumptionForm.materialId) {
      showToast("error", "Please select a project and material.");
      return;
    }

    if (isNaN(qty) || qty <= 0) {
      showToast("error", "Please specify a positive consumption quantity.");
      return;
    }

    // Over-consumption client validation check
    const currentAvail = selectedItem ? Number(selectedItem.availableQuantity) : 0;
    if (qty > currentAvail) {
      showToast(
        "error",
        `Consumption (${qty} ${consumptionForm.unit}) cannot exceed available stock (${currentAvail} ${consumptionForm.unit})!`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await siteEngineerService.recordMaterialConsumption(consumptionForm);
      if (res.success) {
        showToast("success", "Consumption recorded and inventory balance reduced.");
        setConsumptionModal(null);
        setConsumptionForm((prev) => ({ ...prev, quantity: "", purpose: "", notes: "" }));
        await loadAllData();
      } else {
        showToast("error", res.error || "Failed to record consumption.");
      }
    } catch (err) {
      showToast("error", err.message || "Consumption error.");
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered inventory list
  const filteredInventory = inventory.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.materialName.toLowerCase().includes(q) ||
      item.materialCode.toLowerCase().includes(q) ||
      item.projectName.toLowerCase().includes(q)
    );
  });

  return (
    <div className={`p-4 sm:p-6 lg:p-8 space-y-6 ${isDark ? "text-slate-100" : "text-slate-800"}`}>
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-white text-sm font-medium transition-all ${
            toast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
            <Boxes className="w-3.5 h-3.5" />
            <span>Site Operations / Inventory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Material Tracking & Site Stock</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time physical inventory monitoring, delivery confirmations, and material consumption logging.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/site-engineer/material-requests"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Package className="w-4 h-4 text-blue-500" />
            <span>Material Requests</span>
          </Link>
          <button
            onClick={() => {
              if (inventory.length > 0) openConsumptionModal(inventory[0]);
              else setActiveTab("consumption");
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-lg shadow-blue-600/25 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Usage</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Total Material Types</span>
            <Boxes className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black">{summary.totalMaterials}</div>
          <div className="text-[11px] text-slate-400 mt-1">Catalog items tracked on site</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Available In Stock</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{summary.availableStock}</div>
          <div className="text-[11px] text-emerald-500/80 mt-1">Materials with positive stock</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Low Stock Items</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{summary.lowStock}</div>
          <div className="text-[11px] text-amber-500/80 mt-1">Below reorder threshold</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Pending Deliveries</span>
            <Truck className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-black text-purple-600 dark:text-purple-400">{summary.pendingDeliveries}</div>
          <div className="text-[11px] text-purple-500/80 mt-1">Expected from purchase orders</div>
        </div>
      </div>

      {/* Tabs navigation & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setActiveTab("inventory")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeTab === "inventory"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Site Inventory</span>
          </button>

          <button
            onClick={() => setActiveTab("deliveries")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeTab === "deliveries"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Physical Deliveries ({deliveries.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("consumption")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeTab === "consumption"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            <span>Record Consumption</span>
          </button>

          <button
            onClick={() => setActiveTab("transactions")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeTab === "transactions"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Transaction History</span>
          </button>
        </div>

        {/* Project Selector Filter */}
        <div className="flex items-center gap-2">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className={`px-3 py-1.5 text-xs rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
            }`}
          >
            <option value="ALL">All Assigned Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: SITE INVENTORY TABLE */}
      {activeTab === "inventory" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search material or code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                }`}
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`px-3 py-2 text-xs rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                }`}
              >
                <option value="ALL">All Stock Statuses</option>
                <option value="IN_STOCK">In Stock</option>
                <option value="LOW_STOCK">Low Stock</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>
            </div>
          </div>

          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider ${isDark ? "bg-slate-900/60 border-slate-800 text-slate-400" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                    <th className="py-3 px-4">Material Name & Code</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4 text-right">Received</th>
                    <th className="py-3 px-4 text-right">Used (Consumed)</th>
                    <th className="py-3 px-4 text-right">Damaged</th>
                    <th className="py-3 px-4 text-right">Available Stock</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                          <span>Calculating live site inventory...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Boxes className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p className="font-semibold">No materials found in inventory.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800 dark:text-slate-200">{item.materialName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{item.materialCode} • {item.category}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{item.projectName}</td>
                        <td className="py-3 px-4 text-right font-medium">
                          {item.receivedQuantity} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-amber-600 dark:text-amber-400">
                          {item.usedQuantity} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-rose-500">
                          {item.damagedQuantity > 0 ? `${item.damagedQuantity} ${item.unit}` : "0"}
                        </td>
                        <td className="py-3 px-4 text-right font-black font-mono text-sm text-blue-600 dark:text-blue-400">
                          {item.availableQuantity} {item.unit}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${STOCK_STATUS_BADGES[item.status] || STOCK_STATUS_BADGES.IN_STOCK}`}>
                            {item.status?.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => openConsumptionModal(item)}
                            disabled={item.availableQuantity <= 0}
                            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition ${
                              item.availableQuantity > 0
                                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm cursor-pointer"
                                : "bg-slate-100 text-slate-400 dark:bg-slate-800 cursor-not-allowed"
                            }`}
                          >
                            Log Usage
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PHYSICAL DELIVERIES MONITORING */}
      {activeTab === "deliveries" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Confirm physical deliveries received on site. Record actual received, damaged, and missing items. Accepted stock automatically updates available inventory.
            </p>
          </div>

          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider ${isDark ? "bg-slate-900/60 border-slate-800 text-slate-400" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                    <th className="py-3 px-4">Delivery #</th>
                    <th className="py-3 px-4">Material</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4 text-right">Ordered Qty</th>
                    <th className="py-3 px-4 text-right">Received Qty</th>
                    <th className="py-3 px-4">Expected Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {deliveries.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Truck className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p className="font-semibold">No deliveries recorded for this project.</p>
                      </td>
                    </tr>
                  ) : (
                    deliveries.map((del) => {
                      const isDelivered = del.deliveryStatus === "DELIVERED";

                      return (
                        <tr key={del.id} className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                            {del.deliveryNumber}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">
                            {del.materialName}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                            {del.supplierName}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                            {del.project?.projectName}
                          </td>
                          <td className="py-3 px-4 text-right font-medium">
                            {del.orderedQuantity} {del.unit}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                            {del.receivedQuantity} {del.unit}
                          </td>
                          <td className="py-3 px-4 text-slate-500">
                            {new Date(del.expectedDeliveryDate).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${DELIVERY_STATUS_BADGES[del.deliveryStatus] || DELIVERY_STATUS_BADGES.PENDING}`}>
                              {del.deliveryStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isDelivered ? (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
                              </span>
                            ) : (
                              <button
                                onClick={() => openConfirmModal(del)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-sm transition cursor-pointer"
                              >
                                Confirm Delivery
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RECORD MATERIAL CONSUMPTION */}
      {activeTab === "consumption" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Consumption Form */}
          <div className={`p-6 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <h3 className="text-sm font-black mb-1 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-blue-500" />
              <span>Log Material Consumption</span>
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Deduct material used in site construction work. Available stock is automatically reduced.
            </p>

            <form onSubmit={handleRecordConsumptionSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Project</label>
                <select
                  value={consumptionForm.projectId}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, projectId: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Material</label>
                <select
                  value={consumptionForm.materialId}
                  onChange={(e) => {
                    const sel = inventory.find((i) => i.materialId === e.target.value);
                    setConsumptionForm({
                      ...consumptionForm,
                      materialId: e.target.value,
                      unit: sel?.unit || "Unit",
                    });
                  }}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                >
                  <option value="">Select Material...</option>
                  {inventory.map((i) => (
                    <option key={i.materialId} value={i.materialId}>
                      {i.materialName} (Available: {i.availableQuantity} {i.unit})
                    </option>
                  ))}
                </select>
              </div>

              {/* Show available stock banner */}
              {consumptionForm.materialId && (
                <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-300 flex items-center justify-between font-bold">
                  <span>Available on Site:</span>
                  <span className="font-mono text-sm">
                    {inventory.find((i) => i.materialId === consumptionForm.materialId)?.availableQuantity || 0}{" "}
                    {consumptionForm.unit}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Quantity Used</label>
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    placeholder="e.g. 25"
                    value={consumptionForm.quantity}
                    onChange={(e) => setConsumptionForm({ ...consumptionForm, quantity: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Date Used</label>
                  <input
                    type="date"
                    value={consumptionForm.consumptionDate}
                    onChange={(e) => setConsumptionForm({ ...consumptionForm, consumptionDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Purpose / Construction Activity
                </label>
                <input
                  type="text"
                  placeholder="e.g. Concrete mix for 1st Floor Slab casting"
                  value={consumptionForm.purpose}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, purpose: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Notes</label>
                <textarea
                  rows={2}
                  placeholder="Additional details, batch numbers, observations..."
                  value={consumptionForm.notes}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, notes: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition cursor-pointer"
              >
                Record Consumption
              </button>
            </form>
          </div>

          {/* Recent Consumptions Table */}
          <div className={`lg:col-span-2 p-6 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <h3 className="text-sm font-black mb-3">Recent Material Consumptions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider ${isDark ? "border-slate-800 text-slate-400" : "border-slate-200 text-slate-500"}`}>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Material</th>
                    <th className="py-2.5 px-3 text-right">Quantity</th>
                    <th className="py-2.5 px-3">Activity / Purpose</th>
                    <th className="py-2.5 px-3">Logged By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {consumptions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No consumptions logged yet.
                      </td>
                    </tr>
                  ) : (
                    consumptions.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 px-3 text-slate-500">
                          {new Date(c.consumptionDate).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                          {c.materialName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black font-mono text-amber-600 dark:text-amber-400">
                          -{c.quantity} {c.unit}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {c.purpose || c.taskName || "General usage"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400">
                          {c.recordedByName || "Site Engineer"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TRANSACTION HISTORY TIMELINE */}
      {activeTab === "transactions" && (
        <div className={`p-6 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <h3 className="text-sm font-black mb-1 flex items-center gap-2">
            <History className="w-4 h-4 text-blue-500" />
            <span>Complete Audit & Stock Movements</span>
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Unified chronological trail of deliveries received, material usages, damages, and manual adjustments.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className={`border-b font-bold uppercase tracking-wider ${isDark ? "bg-slate-900/60 border-slate-800 text-slate-400" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Movement Type</th>
                  <th className="py-3 px-4">Material</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Details / Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No stock transactions recorded.
                    </td>
                  </tr>
                ) : (
                  transactions.map((trx) => {
                    const isPositive = trx.numericQuantity > 0;
                    const isDamage = trx.type === "DAMAGE";

                    return (
                      <tr key={trx.id} className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 text-slate-500">
                          {new Date(trx.date).toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                              trx.type === "DELIVERY"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300"
                                : isDamage
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300"
                            }`}
                          >
                            {trx.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">
                          {trx.materialName}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-black font-mono text-sm ${
                            isPositive
                              ? "text-emerald-600 dark:text-emerald-400"
                              : isDamage
                              ? "text-rose-500"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {trx.quantity} {trx.unit}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{trx.projectName}</td>
                        <td className="py-3 px-4 text-slate-500">{trx.recordedBy}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                          {trx.details}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONFIRM PHYSICAL DELIVERY MODAL */}
      {deliveryToConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-lg rounded-3xl p-6 border shadow-2xl ${isDark ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-emerald-500" />
                <h3 className="font-bold text-sm">
                  Confirm Delivery: {deliveryToConfirm.deliveryNumber}
                </h3>
              </div>
              <button
                onClick={() => setDeliveryToConfirm(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDeliverySubmit} className="mt-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block mb-0.5">Material:</span>
                  <span className="font-bold">{deliveryToConfirm.materialName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Supplier:</span>
                  <span className="font-bold">{deliveryToConfirm.supplierName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Ordered Quantity:</span>
                  <span className="font-mono font-bold text-blue-500">{deliveryToConfirm.orderedQuantity} {deliveryToConfirm.unit}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Project:</span>
                  <span className="font-bold">{deliveryToConfirm.project?.projectName}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Received Qty</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={confirmForm.receivedQuantity}
                    onChange={(e) => setConfirmForm({ ...confirmForm, receivedQuantity: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Damaged Qty</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={confirmForm.damagedQuantity}
                    onChange={(e) => setConfirmForm({ ...confirmForm, damagedQuantity: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Missing Qty</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={confirmForm.missingQuantity}
                    onChange={(e) => setConfirmForm({ ...confirmForm, missingQuantity: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Actual Delivery Date</label>
                <input
                  type="date"
                  required
                  value={confirmForm.actualDeliveryDate}
                  onChange={(e) => setConfirmForm({ ...confirmForm, actualDeliveryDate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Discrepancy / Damage Notes (if any)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 5 bags broken during transport, rest accepted"
                  value={confirmForm.discrepancyReason}
                  onChange={(e) => setConfirmForm({ ...confirmForm, discrepancyReason: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeliveryToConfirm(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20"
                >
                  Confirm Physical Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK LOG USAGE MODAL */}
      {consumptionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-3xl p-6 border shadow-2xl ${isDark ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-sm">
                  Log Usage: {consumptionModal.materialName}
                </h3>
              </div>
              <button
                onClick={() => setConsumptionModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordConsumptionSubmit} className="mt-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-between font-bold">
                <span>Available Stock:</span>
                <span className="font-mono text-base">{consumptionModal.availableQuantity} {consumptionModal.unit}</span>
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Quantity Consumed</label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  max={consumptionModal.availableQuantity}
                  required
                  placeholder={`Max: ${consumptionModal.availableQuantity}`}
                  value={consumptionForm.quantity}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, quantity: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Consumption Date</label>
                <input
                  type="date"
                  required
                  value={consumptionForm.consumptionDate}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, consumptionDate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-500 dark:text-slate-400 mb-1">Work Activity / Purpose</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Masonry wall construction on 2nd floor"
                  value={consumptionForm.purpose}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, purpose: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConsumptionModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-md shadow-amber-600/20"
                >
                  Deduct from Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
