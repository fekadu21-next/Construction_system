import { useState, useEffect, useMemo } from "react";
import {
  Truck,
  Plus,
  Search,
  Filter,
  CheckCircle,
  AlertTriangle,
  Clock,
  Wrench,
  Boxes,
  Calendar,
  X,
  Eye,
  Edit2,
  Trash2,
  Fuel,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  RefreshCw,
  AlertOctagon,
  FileText,
  UserCheck
} from "lucide-react";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import { useAuth } from "../../contexts/AuthContext.jsx";

export default function SiteEngineerEquipmentPage() {
  const { user } = useAuth();

  // Tabs: 'inventory', 'requests', 'usage-maintenance'
  const [activeTab, setActiveTab] = useState("inventory");

  // Loading & Error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Data states
  const [summary, setSummary] = useState({
    totalEquipment: 0,
    available: 0,
    inUse: 0,
    underMaintenance: 0,
    pendingRequests: 0,
  });
  const [equipmentList, setEquipmentList] = useState([]);
  const [requestsList, setRequestsList] = useState([]);
  const [usageHistory, setUsageHistory] = useState([]);
  const [projects, setProjects] = useState([]);

  // Filters for Inventory
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterOwnership, setFilterOwnership] = useState("ALL");
  const [filterProject, setFilterProject] = useState("");

  // Filters for Requests
  const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");

  // Modals & Drawers
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [isArrivalModalOpen, setIsArrivalModalOpen] = useState(false);
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [modalTargetEquipment, setModalTargetEquipment] = useState(null);

  // Forms
  const [requestForm, setRequestForm] = useState({
    projectId: "",
    equipmentType: "EARTHMOVING",
    equipmentName: "",
    quantity: 1,
    startDate: "",
    endDate: "",
    location: "",
    priority: "NORMAL",
    ownershipPreference: "ANY",
    justification: "",
    relatedActivityName: "",
  });

  const [arrivalForm, setArrivalForm] = useState({
    arrivalDate: new Date().toISOString().split("T")[0],
    initialCondition: "GOOD",
    initialHourMeter: "",
    operatorName: "",
    notes: "",
  });

  const [usageForm, setUsageForm] = useState({
    activityDate: new Date().toISOString().split("T")[0],
    operatingHours: "",
    fuelConsumedLiters: "",
    activityName: "",
    operatorName: "",
    remarks: "",
  });

  const [maintenanceForm, setMaintenanceForm] = useState({
    reportDate: new Date().toISOString().split("T")[0],
    issueType: "BREAKDOWN",
    severity: "MEDIUM",
    description: "",
    breakdownCause: "MECHANICAL",
    actionTaken: "",
    downtimeHours: "",
    estimatedCost: "",
    notes: "",
  });

  const [returnForm, setReturnForm] = useState({
    returnedAt: new Date().toISOString().split("T")[0],
    returnCondition: "GOOD",
    finalHourMeter: "",
    offHireCertificateRef: "",
    notes: "",
  });

  const [actionSubmitting, setActionSubmitting] = useState(false);

  const showToast = (msg, isErr = false) => {
    setToastMessage({ text: msg, isError: isErr });
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Load Initial Data
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Load Projects for dropdowns
      const prjResponse = await siteEngineerService.getProjects();
      if (prjResponse.success && prjResponse.data) {
        const prjList = Array.isArray(prjResponse.data) ? prjResponse.data : prjResponse.data.projects || [];
        setProjects(prjList);
        if (prjList.length > 0 && !requestForm.projectId) {
          setRequestForm((prev) => ({ ...prev, projectId: prjList[0].id }));
        }
      }

      // 2. Load Equipment Inventory & Summary KPIs
      const eqRes = await siteEngineerService.getEquipmentOverview({
        search: searchQuery || undefined,
        category: filterCategory !== "ALL" ? filterCategory : undefined,
        status: filterStatus !== "ALL" ? filterStatus : undefined,
        ownership: filterOwnership !== "ALL" ? filterOwnership : undefined,
        projectId: filterProject || undefined,
      });

      if (eqRes.success && eqRes.data) {
        setEquipmentList(eqRes.data.equipment || []);
        if (eqRes.data.summary) {
          setSummary(eqRes.data.summary);
        }
      }

      // 3. Load Requests
      const reqRes = await siteEngineerService.getEquipmentRequests({
        status: requestStatusFilter !== "ALL" ? requestStatusFilter : undefined,
      });
      if (reqRes.success && reqRes.data) {
        setRequestsList(reqRes.data.requests || []);
      }

      // 4. Load Usage History
      const histRes = await siteEngineerService.getEquipmentUsageHistory();
      if (histRes.success && histRes.data) {
        setUsageHistory(histRes.data.history || []);
      }
    } catch (err) {
      console.error("Error loading equipment data:", err);
      setError("Failed to communicate with equipment service. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterCategory, filterStatus, filterOwnership, filterProject, requestStatusFilter]);

  // Handle Search Debounce / Trigger
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  // Submit Request
  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!requestForm.projectId) {
      showToast("Please select a project", true);
      return;
    }
    if (!requestForm.equipmentName.trim()) {
      showToast("Equipment name/model is required", true);
      return;
    }
    if (!requestForm.startDate || !requestForm.endDate) {
      showToast("Required start date and return date are required", true);
      return;
    }

    setActionSubmitting(true);
    try {
      if (editingRequest) {
        const res = await siteEngineerService.updateEquipmentRequest(editingRequest.id, requestForm);
        if (res.success) {
          showToast(res.message || "Equipment request updated successfully");
          setIsRequestModalOpen(false);
          setEditingRequest(null);
          loadData();
        } else {
          showToast(res.error || "Failed to update request", true);
        }
      } else {
        const res = await siteEngineerService.createEquipmentRequest(requestForm);
        if (res.success) {
          showToast(res.message || "Equipment requisition submitted successfully");
          setIsRequestModalOpen(false);
          setRequestForm({
            projectId: projects[0]?.id || "",
            equipmentType: "EARTHMOVING",
            equipmentName: "",
            quantity: 1,
            startDate: "",
            endDate: "",
            location: "",
            priority: "NORMAL",
            ownershipPreference: "ANY",
            justification: "",
            relatedActivityName: "",
          });
          loadData();
        } else {
          showToast(res.error || "Failed to submit request", true);
        }
      }
    } catch (err) {
      showToast("Error processing request: " + err.message, true);
    } finally {
      setActionSubmitting(false);
    }
  };

  // Cancel Request
  const handleCancelRequest = async (requestId) => {
    if (!window.confirm("Are you sure you want to cancel this equipment request?")) return;
    try {
      const res = await siteEngineerService.cancelEquipmentRequest(requestId);
      if (res.success) {
        showToast("Request cancelled successfully");
        loadData();
      } else {
        showToast(res.error || "Failed to cancel request", true);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  };

  // Submit Arrival Confirmation
  const handleConfirmArrival = async (e) => {
    e.preventDefault();
    if (!modalTargetEquipment) return;
    setActionSubmitting(true);
    try {
      const res = await siteEngineerService.confirmEquipmentArrival(modalTargetEquipment.id, arrivalForm);
      if (res.success) {
        showToast(res.message || "Arrival confirmed");
        setIsArrivalModalOpen(false);
        setModalTargetEquipment(null);
        loadData();
      } else {
        showToast(res.error || "Failed to confirm arrival", true);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setActionSubmitting(false);
    }
  };

  // Submit Usage Log
  const handleRecordUsage = async (e) => {
    e.preventDefault();
    if (!modalTargetEquipment) return;
    const hours = parseFloat(usageForm.operatingHours);
    if (isNaN(hours) || hours <= 0 || hours > 24) {
      showToast("Operating hours must be between 0.5 and 24 hours", true);
      return;
    }

    setActionSubmitting(true);
    try {
      const res = await siteEngineerService.recordEquipmentUsage(modalTargetEquipment.id, {
        ...usageForm,
        projectId: modalTargetEquipment.projectId || projects[0]?.id,
      });
      if (res.success) {
        showToast(res.message || "Operating hours logged successfully");
        setIsUsageModalOpen(false);
        setModalTargetEquipment(null);
        setUsageForm({
          activityDate: new Date().toISOString().split("T")[0],
          operatingHours: "",
          fuelConsumedLiters: "",
          activityName: "",
          operatorName: "",
          remarks: "",
        });
        loadData();
      } else {
        showToast(res.error || "Failed to log usage", true);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setActionSubmitting(false);
    }
  };

  // Submit Maintenance / Breakdown
  const handleReportMaintenance = async (e) => {
    e.preventDefault();
    if (!modalTargetEquipment) return;
    if (!maintenanceForm.description.trim()) {
      showToast("Please describe the breakdown or damage in detail", true);
      return;
    }

    setActionSubmitting(true);
    try {
      const res = await siteEngineerService.reportEquipmentBreakdown(modalTargetEquipment.id, {
        ...maintenanceForm,
        projectId: modalTargetEquipment.projectId || projects[0]?.id,
      });
      if (res.success) {
        showToast(res.message || "Maintenance ticket created and PM alerted");
        setIsMaintenanceModalOpen(false);
        setModalTargetEquipment(null);
        setMaintenanceForm({
          reportDate: new Date().toISOString().split("T")[0],
          issueType: "BREAKDOWN",
          severity: "MEDIUM",
          description: "",
          breakdownCause: "MECHANICAL",
          actionTaken: "",
          downtimeHours: "",
          estimatedCost: "",
          notes: "",
        });
        loadData();
      } else {
        showToast(res.error || "Failed to log maintenance report", true);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setActionSubmitting(false);
    }
  };

  // Submit Return Confirmation
  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (!modalTargetEquipment) return;
    setActionSubmitting(true);
    try {
      const res = await siteEngineerService.confirmEquipmentReturn(modalTargetEquipment.id, returnForm);
      if (res.success) {
        showToast(res.message || "Equipment return recorded");
        setIsReturnModalOpen(false);
        setModalTargetEquipment(null);
        loadData();
      } else {
        showToast(res.error || "Failed to confirm return", true);
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setActionSubmitting(false);
    }
  };

  // Open Details Drawer
  const openEquipmentDetails = async (eq) => {
    setSelectedEquipment(eq);
    try {
      const detailRes = await siteEngineerService.getEquipmentDetails(eq.id);
      if (detailRes.success && detailRes.data) {
        setSelectedEquipment(detailRes.data);
      }
    } catch (err) {
      console.warn("Could not load full equipment details", err);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "AVAILABLE":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"><CheckCircle className="w-3.5 h-3.5" /> Available</span>;
      case "ON_SITE":
      case "ASSIGNED":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-300 dark:border-blue-800"><Truck className="w-3.5 h-3.5" /> In Use (On Site)</span>;
      case "MAINTENANCE":
      case "UNDER_MAINTENANCE":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-300 dark:border-amber-800"><Wrench className="w-3.5 h-3.5" /> Maintenance</span>;
      case "RETURNED":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700"><RotateCcw className="w-3.5 h-3.5" /> Returned</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300">{status}</span>;
    }
  };

  const getConditionBadge = (condition) => {
    switch (condition) {
      case "EXCELLENT":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800">EXCELLENT</span>;
      case "GOOD":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">GOOD</span>;
      case "FAIR":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">FAIR</span>;
      case "NEEDS_REPAIR":
      case "POOR":
      case "DAMAGED":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800">NEEDS REPAIR</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-gray-50 text-gray-700 border border-gray-200">{condition}</span>;
    }
  };

  const getRequestBadge = (status) => {
    switch (status) {
      case "APPROVED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"><CheckCircle className="w-3 h-3" /> Approved</span>;
      case "PENDING":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"><Clock className="w-3 h-3" /> Pending Review</span>;
      case "CHANGES_REQUESTED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300"><RotateCcw className="w-3 h-3" /> Changes Requested</span>;
      case "REJECTED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"><X className="w-3 h-3" /> Rejected</span>;
      case "CANCELLED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400">Cancelled</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-700">{status}</span>;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl transition-all duration-300 border ${
            toastMessage.isError
              ? "bg-rose-900/90 text-rose-100 border-rose-700"
              : "bg-emerald-900/90 text-emerald-100 border-emerald-700"
          }`}
        >
          {toastMessage.isError ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
          <span className="text-sm font-semibold">{toastMessage.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Truck className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            Equipment Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Site inventory overview, equipment requisitions, physical arrival verification, operating hour logs, breakdowns, and demobilization.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={loadData}
            className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => {
              setEditingRequest(null);
              setIsRequestModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-semibold shadow-md shadow-blue-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Request Equipment
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/80 flex items-center justify-between">
          <div className="flex items-center gap-3 text-rose-700 dark:text-rose-400 text-sm font-medium">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={loadData}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* 5 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Total Equipment */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Total Equipment</span>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{summary.totalEquipment}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Active across site & yard</span>
        </div>

        {/* Available */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Available</span>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{summary.available}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Ready for site dispatch</span>
        </div>

        {/* In Use */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">In Use</span>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{summary.inUse}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Operating on construction site</span>
        </div>

        {/* Under Maintenance */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Under Maintenance</span>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{summary.underMaintenance}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Down for repair / service</span>
        </div>

        {/* Pending Requests */}
        <div className="col-span-2 sm:col-span-1 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Pending Requests</span>
            <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{summary.pendingRequests}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Awaiting PM approval</span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1">
        <button
          onClick={() => setActiveTab("inventory")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition ${
            activeTab === "inventory"
              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Truck className="w-4 h-4" />
          1. Equipment Inventory
          <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-white/20">
            {equipmentList.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("requests")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition ${
            activeTab === "requests"
              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <FileText className="w-4 h-4" />
          2. Equipment Requests
          {summary.pendingRequests > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs bg-amber-500 text-white font-bold">
              {summary.pendingRequests}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("usage-maintenance")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition ${
            activeTab === "usage-maintenance"
              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Wrench className="w-4 h-4" />
          3. Usage & Maintenance
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: EQUIPMENT INVENTORY                                      */}
      {/* ============================================================== */}
      {activeTab === "inventory" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            {/* Search */}
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search equipment ID, name, model, serial..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </form>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Category */}
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="ALL">All Categories</option>
                <option value="EARTHMOVING">Earthmoving</option>
                <option value="CONCRETE">Concrete Equipment</option>
                <option value="LIFTING">Lifting & Cranes</option>
                <option value="HAULAGE_TRANSPORT">Haulage & Transport</option>
                <option value="POWER_ENERGY">Power & Generators</option>
                <option value="COMPACTING">Compacting</option>
                <option value="OTHER">Other</option>
              </select>

              {/* Status */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="ALL">All Statuses</option>
                <option value="AVAILABLE">Available</option>
                <option value="ON_SITE">In Use (On Site)</option>
                <option value="UNDER_MAINTENANCE">Under Maintenance</option>
                <option value="RETURNED">Returned</option>
              </select>

              {/* Ownership */}
              <select
                value={filterOwnership}
                onChange={(e) => setFilterOwnership(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="ALL">All Ownership</option>
                <option value="COMPANY_OWNED">Company Owned</option>
                <option value="RENTED">Rented</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Equipment ID / Code</th>
                    <th className="py-3 px-4">Equipment Name & Model</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Ownership</th>
                    <th className="py-3 px-4">Condition</th>
                    <th className="py-3 px-4">Assigned Project / Activity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Operating Hours</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-normal">
                  {equipmentList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Truck className="w-10 h-10 mx-auto mb-2 opacity-40" />
                        No equipment found matching current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    equipmentList.map((eq) => (
                      <tr key={eq.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {eq.code}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{eq.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{eq.model || "Standard configuration"}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium">
                          {eq.category.replace("_", " ")}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              eq.ownership === "COMPANY_OWNED"
                                ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                : "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800"
                            }`}
                          >
                            {eq.ownership === "COMPANY_OWNED" ? "Company Fleet" : "Rented Asset"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {getConditionBadge(eq.condition)}
                        </td>
                        <td className="py-3.5 px-4">
                          {eq.projectName ? (
                            <div>
                              <div className="font-medium text-slate-800 dark:text-slate-200 text-xs">{eq.projectName}</div>
                              {eq.assignedActivityName && (
                                <div className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5 truncate max-w-[200px]">
                                  {eq.assignedActivityName}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Central Yard / Depot</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {getStatusBadge(eq.status)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {parseFloat(eq.operatingHours || 0).toFixed(1)} hrs
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => openEquipmentDetails(eq)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {/* Quick Action: Confirm Arrival if assigned but not marked on site */}
                            {eq.status === "ASSIGNED" && (
                              <button
                                onClick={() => {
                                  setModalTargetEquipment(eq);
                                  setIsArrivalModalOpen(true);
                                }}
                                className="px-2 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/40 dark:text-blue-300"
                              >
                                Confirm Arrival
                              </button>
                            )}

                            {/* Quick Action: Log Usage if on site */}
                            {eq.status === "ON_SITE" && (
                              <button
                                onClick={() => {
                                  setModalTargetEquipment(eq);
                                  setIsUsageModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/60 text-blue-600 dark:text-blue-400 transition"
                                title="Log Operating Hours"
                              >
                                <Clock className="w-4 h-4" />
                              </button>
                            )}

                            {/* Quick Action: Report Breakdown */}
                            {eq.status === "ON_SITE" && (
                              <button
                                onClick={() => {
                                  setModalTargetEquipment(eq);
                                  setIsMaintenanceModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 transition"
                                title="Report Breakdown / Damage"
                              >
                                <Wrench className="w-4 h-4" />
                              </button>
                            )}
                          </div>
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

      {/* ============================================================== */}
      {/* TAB 2: EQUIPMENT REQUESTS                                      */}
      {/* ============================================================== */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">Status:</span>
              {["ALL", "PENDING", "APPROVED", "CHANGES_REQUESTED", "REJECTED"].map((st) => (
                <button
                  key={st}
                  onClick={() => setRequestStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    requestStatusFilter === st
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                setEditingRequest(null);
                setIsRequestModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> New Requisition
            </button>
          </div>

          {/* Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Request #</th>
                    <th className="py-3 px-4">Equipment & Type</th>
                    <th className="py-3 px-4 text-center">Qty</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Required Period</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {requestsList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
                        No equipment requisitions submitted yet.
                      </td>
                    </tr>
                  ) : (
                    requestsList.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {req.requestNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{req.equipmentName}</div>
                          <div className="text-xs text-slate-500">{req.equipmentType.replace("_", " ")}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-900 dark:text-white">
                          {req.quantity}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800 dark:text-slate-200 text-xs">{req.projectName}</div>
                          {req.relatedActivityName && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{req.relatedActivityName}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono">
                          {new Date(req.startDate).toLocaleDateString()} &rarr; {new Date(req.endDate).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              req.priority === "HIGH" || req.priority === "EMERGENCY"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {req.priority}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {getRequestBadge(req.status)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
                              title="View Details & Comments"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {(req.status === "PENDING" || req.status === "CHANGES_REQUESTED") && (
                              <>
                                <button
                                  onClick={() => {
                                    setEditingRequest(req);
                                    setRequestForm({
                                      projectId: req.projectId,
                                      equipmentType: req.equipmentType,
                                      equipmentName: req.equipmentName,
                                      quantity: req.quantity,
                                      startDate: req.startDate ? req.startDate.split("T")[0] : "",
                                      endDate: req.endDate ? req.endDate.split("T")[0] : "",
                                      location: req.location || "",
                                      priority: req.priority,
                                      ownershipPreference: req.ownershipPreference || "ANY",
                                      justification: req.justification || "",
                                      relatedActivityName: req.relatedActivityName || "",
                                    });
                                    setIsRequestModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/60 text-blue-600 dark:text-blue-400"
                                  title="Edit Requisition"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleCancelRequest(req.id)}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                                  title="Cancel Requisition"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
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

      {/* ============================================================== */}
      {/* TAB 3: USAGE & MAINTENANCE                                     */}
      {/* ============================================================== */}
      {activeTab === "usage-maintenance" && (
        <div className="space-y-6">
          {/* Quick Action Panel */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-900 dark:to-slate-900 border border-blue-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Equipment Operations Actions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verify physical site deliveries, log daily engine runtimes, submit breakdown tickets, and confirm demobilization.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  const onSiteEquip = equipmentList.find((e) => e.status === "ON_SITE");
                  setModalTargetEquipment(onSiteEquip || equipmentList[0] || null);
                  setIsUsageModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 text-slate-800 dark:text-slate-200 shadow-xs"
              >
                <Clock className="w-3.5 h-3.5 text-blue-600" /> Log Operating Hours
              </button>
              <button
                onClick={() => {
                  const onSiteEquip = equipmentList.find((e) => e.status === "ON_SITE");
                  setModalTargetEquipment(onSiteEquip || equipmentList[0] || null);
                  setIsMaintenanceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 text-rose-600 dark:text-rose-400 shadow-xs"
              >
                <Wrench className="w-3.5 h-3.5" /> Report Breakdown
              </button>
              <button
                onClick={() => {
                  const onSiteEquip = equipmentList.find((e) => e.status === "ON_SITE");
                  setModalTargetEquipment(onSiteEquip || equipmentList[0] || null);
                  setIsReturnModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-purple-600" /> Confirm Return / Off-Hire
              </button>
            </div>
          </div>

          {/* Combined Operations & Usage Log History */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500" />
                Equipment Usage History & Site Logs
              </h3>
              <span className="text-xs text-slate-500">{usageHistory.length} recorded shifts</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Equipment</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4 text-center">Runtime</th>
                    <th className="py-3 px-4 text-center">Fuel (L)</th>
                    <th className="py-3 px-4">Activity / Task</th>
                    <th className="py-3 px-4">Operator</th>
                    <th className="py-3 px-4">Logged By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-normal">
                  {usageHistory.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Clock className="w-10 h-10 mx-auto mb-2 opacity-40" />
                        No usage or operating hours recorded yet. Click "Log Operating Hours" above.
                      </td>
                    </tr>
                  ) : (
                    usageHistory.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-mono text-xs">
                          {new Date(item.date).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white text-xs">{item.equipmentName}</div>
                          <div className="font-mono text-[11px] text-blue-600">{item.equipmentCode}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium">
                          {item.projectName}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-900 dark:text-white text-xs font-mono">
                          {parseFloat(item.operatingHours).toFixed(1)} hrs
                        </td>
                        <td className="py-3.5 px-4 text-center text-xs font-mono text-amber-600 dark:text-amber-400">
                          {item.fuelConsumedLiters ? `${item.fuelConsumedLiters} L` : "-"}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span className="font-medium text-slate-800 dark:text-slate-200">{item.activityName || "General Construction"}</span>
                          {item.description && <p className="text-[11px] text-slate-500 mt-0.5 italic">{item.description}</p>}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          {item.operatorName || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {item.loggedByName || "Site Engineer"}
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

      {/* ============================================================== */}
      {/* MODAL 1: REQUEST FORM                                          */}
      {/* ============================================================== */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-600" />
                {editingRequest ? `Edit Requisition ${editingRequest.requestNumber}` : "New Equipment Requisition"}
              </h2>
              <button
                onClick={() => setIsRequestModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-4 text-sm">
              {/* Project */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Project <span className="text-rose-500">*</span>
                </label>
                <select
                  value={requestForm.projectId}
                  onChange={(e) => setRequestForm({ ...requestForm, projectId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium text-slate-900 dark:text-white"
                  required
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName} ({p.projectCode || "PRJ"})
                    </option>
                  ))}
                </select>
              </div>

              {/* Equipment Type & Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Equipment Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={requestForm.equipmentType}
                    onChange={(e) => setRequestForm({ ...requestForm, equipmentType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="EARTHMOVING">Earthmoving (Excavator/Loader)</option>
                    <option value="CONCRETE">Concrete Mixer / Pump</option>
                    <option value="LIFTING">Tower / Mobile Crane</option>
                    <option value="HAULAGE_TRANSPORT">Tipper Dump Truck</option>
                    <option value="POWER_ENERGY">Diesel Generator / Compressor</option>
                    <option value="COMPACTING">Roller / Compactor</option>
                    <option value="OTHER">Other Equipment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Equipment Specification / Model <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CAT 320D Excavator 20-Ton"
                    value={requestForm.equipmentName}
                    onChange={(e) => setRequestForm({ ...requestForm, equipmentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
              </div>

              {/* Quantity & Priority & Ownership Preference */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={requestForm.quantity}
                    onChange={(e) => setRequestForm({ ...requestForm, quantity: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Priority</label>
                  <select
                    value={requestForm.priority}
                    onChange={(e) => setRequestForm({ ...requestForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="EMERGENCY">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Fleet Preference</label>
                  <select
                    value={requestForm.ownershipPreference}
                    onChange={(e) => setRequestForm({ ...requestForm, ownershipPreference: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="ANY">Any Available</option>
                    <option value="COMPANY_OWNED">Company Fleet</option>
                    <option value="RENTAL">Rental Lease</option>
                  </select>
                </div>
              </div>

              {/* Start Date & End Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Start Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={requestForm.startDate}
                    onChange={(e) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Expected Return Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={requestForm.endDate}
                    onChange={(e) => setRequestForm({ ...requestForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
              </div>

              {/* Related Activity & Delivery Location */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Related Activity / Milestone</label>
                  <input
                    type="text"
                    placeholder="e.g. Substructure excavation"
                    value={requestForm.relatedActivityName}
                    onChange={(e) => setRequestForm({ ...requestForm, relatedActivityName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Site Delivery Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Main Gate / East Wing"
                    value={requestForm.location}
                    onChange={(e) => setRequestForm({ ...requestForm, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Justification */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Operational Justification</label>
                <textarea
                  rows="3"
                  placeholder="Explain why this equipment is needed for the scheduled works..."
                  value={requestForm.justification}
                  onChange={(e) => setRequestForm({ ...requestForm, justification: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-2 shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {actionSubmitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  {editingRequest ? "Update Requisition" : "Submit to PM"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: CONFIRM PHYSICAL ARRIVAL & INITIAL INSPECTION         */}
      {/* ============================================================== */}
      {isArrivalModalOpen && modalTargetEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-600" /> Confirm Arrival on Site
              </h2>
              <button onClick={() => setIsArrivalModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 my-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
              <div className="font-bold text-blue-900 dark:text-blue-300 text-sm">{modalTargetEquipment.name}</div>
              <div className="font-mono text-xs text-blue-700 dark:text-blue-400">Code: {modalTargetEquipment.code} | Plate/SN: {modalTargetEquipment.serialOrPlate || "N/A"}</div>
            </div>

            <form onSubmit={handleConfirmArrival} className="space-y-3.5 text-sm">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Arrival Date</label>
                <input
                  type="date"
                  value={arrivalForm.arrivalDate}
                  onChange={(e) => setArrivalForm({ ...arrivalForm, arrivalDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Initial Condition</label>
                <select
                  value={arrivalForm.initialCondition}
                  onChange={(e) => setArrivalForm({ ...arrivalForm, initialCondition: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="EXCELLENT">EXCELLENT (Brand new or fully serviced)</option>
                  <option value="GOOD">GOOD (Normal working condition)</option>
                  <option value="FAIR">FAIR (Minor cosmetic wear, operable)</option>
                  <option value="NEEDS_REPAIR">NEEDS REPAIR / DEFECTIVE (Defects observed)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Initial Hour Meter Reading</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 1420.5"
                  value={arrivalForm.initialHourMeter}
                  onChange={(e) => setArrivalForm({ ...arrivalForm, initialHourMeter: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Assigned Operator Name</label>
                <input
                  type="text"
                  placeholder="e.g. Kassahun Tilahun"
                  value={arrivalForm.operatorName}
                  onChange={(e) => setArrivalForm({ ...arrivalForm, operatorName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Inspection Notes / Remarks</label>
                <textarea
                  rows="2"
                  placeholder="Note fluid levels, tire/track condition, safety guards..."
                  value={arrivalForm.notes}
                  onChange={(e) => setArrivalForm({ ...arrivalForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsArrivalModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-2"
                >
                  {actionSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  Confirm Arrival
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: LOG OPERATING HOURS & USAGE                           */}
      {/* ============================================================== */}
      {isUsageModalOpen && modalTargetEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" /> Log Operating Hours
              </h2>
              <button onClick={() => setIsUsageModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 my-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">{modalTargetEquipment.name} ({modalTargetEquipment.code})</div>
              <div className="text-slate-500 mt-0.5">Cumulative Hours: {modalTargetEquipment.operatingHours || 0} hrs | Meter: {modalTargetEquipment.currentHourMeter || "N/A"}</div>
            </div>

            <form onSubmit={handleRecordUsage} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Shift Date</label>
                  <input
                    type="date"
                    value={usageForm.activityDate}
                    onChange={(e) => setUsageForm({ ...usageForm, activityDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Operating Hours</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="24"
                    placeholder="e.g. 8.0"
                    value={usageForm.operatingHours}
                    onChange={(e) => setUsageForm({ ...usageForm, operatingHours: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Fuel Consumed (L)</label>
                  <input
                    type="number"
                    step="1"
                    placeholder="e.g. 45"
                    value={usageForm.fuelConsumedLiters}
                    onChange={(e) => setUsageForm({ ...usageForm, fuelConsumedLiters: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Operator</label>
                  <input
                    type="text"
                    placeholder="e.g. Kassahun T."
                    value={usageForm.operatorName}
                    onChange={(e) => setUsageForm({ ...usageForm, operatorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Related Construction Activity</label>
                <input
                  type="text"
                  placeholder="e.g. Foundation excavation and soil removal"
                  value={usageForm.activityName}
                  onChange={(e) => setUsageForm({ ...usageForm, activityName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Remarks</label>
                <input
                  type="text"
                  placeholder="Engine nominal, zero leakage, full productivity..."
                  value={usageForm.remarks}
                  onChange={(e) => setUsageForm({ ...usageForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUsageModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-2"
                >
                  {actionSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  Save Shift Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: REPORT BREAKDOWN & DAMAGE                             */}
      {/* ============================================================== */}
      {isMaintenanceModalOpen && modalTargetEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertOctagon className="w-5 h-5" /> Report Breakdown & Damage
              </h2>
              <button onClick={() => setIsMaintenanceModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 my-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs">
              <div className="font-bold text-rose-900 dark:text-rose-300">{modalTargetEquipment.name} ({modalTargetEquipment.code})</div>
              <p className="text-rose-700 dark:text-rose-400 mt-0.5">
                Submitting this ticket will flag the equipment status to "Under Maintenance" and instantly notify the Project Manager.
              </p>
            </div>

            <form onSubmit={handleReportMaintenance} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Issue Severity</label>
                  <select
                    value={maintenanceForm.severity}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, severity: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="LOW">Low (Operable with care)</option>
                    <option value="MEDIUM">Medium (Requires scheduled repair)</option>
                    <option value="HIGH">High (Immediate work stoppage)</option>
                    <option value="CRITICAL">Critical (Hazardous / Structural)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Probable Cause</label>
                  <select
                    value={maintenanceForm.breakdownCause}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, breakdownCause: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="MECHANICAL">Mechanical Failure</option>
                    <option value="HYDRAULIC">Hydraulic System Leak / Burst</option>
                    <option value="ELECTRICAL">Electrical / Battery / Wiring</option>
                    <option value="WEAR_TEAR">Heavy Wear & Tear</option>
                    <option value="OPERATOR_ERROR">Site Impact / Accidental Damage</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Damage Description <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows="3"
                  placeholder="Detail the failure symptoms, sounds, fluid spills, or physical damages..."
                  value={maintenanceForm.description}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Immediate Action Taken on Site</label>
                <input
                  type="text"
                  placeholder="e.g. Engine shut down, machine tagged out, isolated in safety bay"
                  value={maintenanceForm.actionTaken}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, actionTaken: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Downtime Estimate (hrs)</label>
                  <input
                    type="number"
                    placeholder="e.g. 12"
                    value={maintenanceForm.downtimeHours}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, downtimeHours: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Est. Repair Cost (ETB)</label>
                  <input
                    type="number"
                    placeholder="Optional estimate"
                    value={maintenanceForm.estimatedCost}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, estimatedCost: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsMaintenanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-2"
                >
                  {actionSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  Submit Breakdown Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: CONFIRM RETURN / OFF-HIRE                             */}
      {/* ============================================================== */}
      {isReturnModalOpen && modalTargetEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-purple-600" /> Confirm Equipment Return
              </h2>
              <button onClick={() => setIsReturnModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 my-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs">
              <div className="font-bold text-purple-900 dark:text-purple-300">{modalTargetEquipment.name}</div>
              <div className="text-purple-700 dark:text-purple-400 mt-0.5">
                Ownership: {modalTargetEquipment.ownership === "RENTED" ? "Rented Asset (Return to Supplier)" : "Company Fleet (Return to Central Yard)"}
              </div>
            </div>

            <form onSubmit={handleConfirmReturn} className="space-y-3.5 text-sm">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Return / Off-Hire Date</label>
                <input
                  type="date"
                  value={returnForm.returnedAt}
                  onChange={(e) => setReturnForm({ ...returnForm, returnedAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Return Condition</label>
                <select
                  value={returnForm.returnCondition}
                  onChange={(e) => setReturnForm({ ...returnForm, returnCondition: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="EXCELLENT">EXCELLENT (Clean, no damage)</option>
                  <option value="GOOD">GOOD (Normal working wear)</option>
                  <option value="FAIR">FAIR (Minor wear)</option>
                  <option value="DAMAGED">DAMAGED (Has unaddressed faults / damages)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Final Hour Meter Reading</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 1540.0"
                  value={returnForm.finalHourMeter}
                  onChange={(e) => setReturnForm({ ...returnForm, finalHourMeter: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Off-Hire Certificate / Gate Pass Ref</label>
                <input
                  type="text"
                  placeholder="e.g. GP-2026-904"
                  value={returnForm.offHireCertificateRef}
                  onChange={(e) => setReturnForm({ ...returnForm, offHireCertificateRef: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Handover Notes</label>
                <textarea
                  rows="2"
                  placeholder="Notes on machine condition, fuel level on return, receiver details..."
                  value={returnForm.notes}
                  onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReturnModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold flex items-center gap-2"
                >
                  {actionSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  Confirm Return
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* DRAWER: EQUIPMENT SPECS & DETAIL VIEW                           */}
      {/* ============================================================== */}
      {selectedEquipment && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-xl h-full shadow-2xl p-6 overflow-y-auto border-l border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 block mb-1">
                  {selectedEquipment.code}
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{selectedEquipment.name}</h2>
              </div>
              <button
                onClick={() => setSelectedEquipment(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {getStatusBadge(selectedEquipment.status)}
              {getConditionBadge(selectedEquipment.condition)}
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {selectedEquipment.category}
              </span>
            </div>

            {/* Technical Specifications Card */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5 text-xs">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2 uppercase tracking-wide">
                Technical Specifications
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Model / Capacity</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.model || "Standard"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Serial / Plate #</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.serialOrPlate || "N/A"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hour Meter</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.currentHourMeter || "0"} hrs</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Total Runtime Logged</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.operatingHours || "0"} hrs</span>
                </div>
              </div>
            </div>

            {/* Site & Assignment Info */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5 text-xs">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2 uppercase tracking-wide">
                Project & Location
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Assigned Project</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.projectName || "Central Depot"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Assigned Activity</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.assignedActivityName || "Unassigned"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Operator Name</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.operatorName || "No assigned operator"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Arrival Date</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedEquipment.arrivalDate ? new Date(selectedEquipment.arrivalDate).toLocaleDateString() : "Pending site arrival"}
                  </span>
                </div>
              </div>
            </div>

            {/* Ownership & Supplier Details */}
            {selectedEquipment.ownership === "RENTED" && (
              <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 space-y-2 text-xs">
                <h3 className="font-bold text-purple-900 dark:text-purple-300 text-sm mb-1 uppercase tracking-wide">
                  Rental Lease Details
                </h3>
                <div className="grid grid-cols-2 gap-2 text-slate-800 dark:text-slate-200">
                  <div>
                    <span className="text-purple-600/80 dark:text-purple-400 block">Supplier</span>
                    <span className="font-semibold">{selectedEquipment.supplierName || "Equipment Rental Provider"}</span>
                  </div>
                  <div>
                    <span className="text-purple-600/80 dark:text-purple-400 block">Agreement Ref</span>
                    <span className="font-semibold">{selectedEquipment.agreementRef || "Standard Contract"}</span>
                  </div>
                  <div>
                    <span className="text-purple-600/80 dark:text-purple-400 block">Daily Rental Rate</span>
                    <span className="font-semibold">{parseFloat(selectedEquipment.rentalRateDailyETB || 0).toLocaleString()} ETB / day</span>
                  </div>
                  <div>
                    <span className="text-purple-600/80 dark:text-purple-400 block">Rental Lease Period</span>
                    <span className="font-semibold">
                      {selectedEquipment.rentalStartDate ? new Date(selectedEquipment.rentalStartDate).toLocaleDateString() : "N/A"} &rarr;{" "}
                      {selectedEquipment.rentalEndDate ? new Date(selectedEquipment.rentalEndDate).toLocaleDateString() : "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Recent Shift Logs in Drawer */}
            {selectedEquipment.usageLogs && selectedEquipment.usageLogs.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Recent Shift Usage</h4>
                <div className="space-y-2">
                  {selectedEquipment.usageLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 text-xs flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white block">
                          {new Date(log.activityDate).toLocaleDateString()} - {log.activityName || "Work"}
                        </span>
                        <span className="text-[11px] text-slate-400">By: {log.operatorName || log.loggedByName}</span>
                      </div>
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{log.operatingHours} hrs</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Actions at bottom */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              {selectedEquipment.status === "ON_SITE" && (
                <>
                  <button
                    onClick={() => {
                      setModalTargetEquipment(selectedEquipment);
                      setIsUsageModalOpen(true);
                    }}
                    className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs text-center"
                  >
                    Log Operating Hours
                  </button>
                  <button
                    onClick={() => {
                      setModalTargetEquipment(selectedEquipment);
                      setIsMaintenanceModalOpen(true);
                    }}
                    className="py-2 px-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 font-semibold text-xs"
                  >
                    Report Breakdown
                  </button>
                  <button
                    onClick={() => {
                      setModalTargetEquipment(selectedEquipment);
                      setIsReturnModalOpen(true);
                    }}
                    className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 font-semibold text-xs"
                  >
                    Return
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* DRAWER: REQUEST DETAIL & APPROVAL HISTORY                      */}
      {/* ============================================================== */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg h-full shadow-2xl p-6 overflow-y-auto border-l border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 block mb-1">
                  {selectedRequest.requestNumber}
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{selectedRequest.equipmentName}</h2>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {getRequestBadge(selectedRequest.status)}
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Priority: {selectedRequest.priority}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Project</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedRequest.projectName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Quantity</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedRequest.quantity} Unit(s)</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Required Period</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {new Date(selectedRequest.startDate).toLocaleDateString()} &rarr; {new Date(selectedRequest.endDate).toLocaleDateString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Delivery Location</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedRequest.location || "Main Site"}</span>
                </div>
              </div>
            </div>

            {selectedRequest.justification && (
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">Justification</span>
                <p className="text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  {selectedRequest.justification}
                </p>
              </div>
            )}

            {/* PM Review Notes */}
            {selectedRequest.reviewNotes && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-300 block mb-1">
                  Project Manager Feedback ({selectedRequest.reviewedByName || "PM"})
                </span>
                <p className="text-xs text-amber-800 dark:text-amber-400">{selectedRequest.reviewNotes}</p>
                {selectedRequest.approvalDecision && (
                  <span className="mt-2 inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                    Decision: {selectedRequest.approvalDecision.replace("_", " ")}
                  </span>
                )}
              </div>
            )}

            {/* Approval History Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Audit & Approval Trail</h4>
              <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700 pl-7">
                {(selectedRequest.approvalHistory || []).map((h, i) => (
                  <div key={i} className="relative text-xs">
                    <span className="absolute -left-7 top-1 w-2.5 h-2.5 rounded-full bg-blue-600 border-2 border-white dark:border-slate-900" />
                    <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>{h.decision}</span>
                      <span className="text-[10px] text-slate-400">{new Date(h.timestamp).toLocaleString()}</span>
                    </div>
                    {h.reviewerName && <div className="text-[11px] text-blue-600 dark:text-blue-400">By: {h.reviewerName}</div>}
                    {h.note && <p className="text-slate-600 dark:text-slate-400 mt-0.5 italic">"{h.note}"</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
