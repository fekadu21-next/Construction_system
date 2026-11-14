import { useState, useEffect } from "react";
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
  Check,
  RotateCcw,
  RefreshCw,
  AlertOctagon,
  FileText,
  DollarSign,
  TrendingUp,
  Activity,
  Layers,
  Send,
  Building2,
  ChevronRight
} from "lucide-react";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useAuth } from "../../contexts/AuthContext.jsx";

export default function ProjectManagerEquipmentPage() {
  const { user } = useAuth();

  // Tabs: 'overview', 'requests', 'utilization-maintenance'
  const [activeTab, setActiveTab] = useState("overview");

  // Loading & Error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Data states
  const [summary, setSummary] = useState({
    totalEquipment: 0,
    available: 0,
    assignedInUse: 0,
    underMaintenance: 0,
    pendingRequests: 0,
  });
  const [equipmentList, setEquipmentList] = useState([]);
  const [requestsList, setRequestsList] = useState([]);
  const [utilizationData, setUtilizationData] = useState({
    summary: {
      totalEquipmentOnSite: 0,
      totalOperatingHours: 0,
      totalRentalCosts: 0,
      totalOperatingCosts: 0,
      totalMaintenanceCosts: 0,
      totalDowntimeHours: 0,
      activeBreakdowns: 0,
      idleCount: 0,
    },
    equipmentUtilization: [],
    maintenanceReports: [],
    idleEquipment: [],
  });

  // Projects list
  const [projects, setProjects] = useState([]);

  // Filters for Overview
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterOwnership, setFilterOwnership] = useState("ALL");
  const [filterProject, setFilterProject] = useState("");

  // Filters for Requests
  const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");

  // Detail & Decision Modals
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [decisionModalRequest, setDecisionModalRequest] = useState(null);

  // Decision Form
  const [decisionAction, setDecisionAction] = useState("APPROVE"); // APPROVE, REJECT, CHANGES
  const [decisionApprovalType, setDecisionApprovalType] = useState("APPROVED_COMPANY_FLEET"); // APPROVED_COMPANY_FLEET, APPROVED_RENTAL_PROCUREMENT
  const [selectedAllocatedEquipmentId, setSelectedAllocatedEquipmentId] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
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
      // 1. Projects
      const prjResponse = await projectManagerService.getProjects();
      if (prjResponse.success && prjResponse.data) {
        const pList = Array.isArray(prjResponse.data) ? prjResponse.data : prjResponse.data.projects || [];
        setProjects(pList);
      }

      // 2. Equipment Overview
      const eqRes = await projectManagerService.getEquipmentOverview({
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

      // 3. Equipment Requests
      const reqRes = await projectManagerService.getEquipmentRequests({
        status: requestStatusFilter !== "ALL" ? requestStatusFilter : undefined,
      });
      if (reqRes.success && reqRes.data) {
        setRequestsList(reqRes.data.requests || []);
      }

      // 4. Utilization & Maintenance
      const utilRes = await projectManagerService.getEquipmentUtilization({
        projectId: filterProject || undefined,
      });
      if (utilRes.success && utilRes.data) {
        setUtilizationData(utilRes.data);
      }
    } catch (err) {
      console.error("Error loading equipment data:", err);
      setError("Failed to communicate with project manager service. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterCategory, filterStatus, filterOwnership, filterProject, requestStatusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  // Open Decision Modal
  const openDecisionModal = (req, action) => {
    setDecisionModalRequest(req);
    setDecisionAction(action);
    setDecisionNotes("");
    setDecisionApprovalType(
      req.ownershipPreference === "RENTAL" ? "APPROVED_RENTAL_PROCUREMENT" : "APPROVED_COMPANY_FLEET"
    );
    setSelectedAllocatedEquipmentId("");
  };

  // Execute PM Decision
  const handleExecuteDecision = async (e) => {
    e.preventDefault();
    if (!decisionModalRequest) return;

    if (decisionAction === "REJECT" || decisionAction === "CHANGES") {
      if (!decisionNotes.trim()) {
        showToast("Review comments are mandatory for rejection or changes requested", true);
        return;
      }
    }

    setActionSubmitting(true);
    try {
      if (decisionAction === "APPROVE") {
        const payload = {
          decision: decisionApprovalType,
          allocatedEquipmentId:
            decisionApprovalType === "APPROVED_COMPANY_FLEET" ? selectedAllocatedEquipmentId || null : null,
          reviewNotes: decisionNotes.trim() || "Approved by Project Manager and forwarded to Procurement Officer",
        };
        const res = await projectManagerService.approveEquipmentRequest(decisionModalRequest.id, payload);
        if (res.success) {
          showToast(res.message || "Equipment requisition approved & forwarded to Procurement");
          setDecisionModalRequest(null);
          loadData();
        } else {
          showToast(res.error || "Failed to approve request", true);
        }
      } else if (decisionAction === "REJECT") {
        const res = await projectManagerService.rejectEquipmentRequest(decisionModalRequest.id, {
          reviewNotes: decisionNotes.trim(),
        });
        if (res.success) {
          showToast(res.message || "Equipment request rejected");
          setDecisionModalRequest(null);
          loadData();
        } else {
          showToast(res.error || "Failed to reject request", true);
        }
      } else if (decisionAction === "CHANGES") {
        const res = await projectManagerService.requestChangesEquipmentRequest(decisionModalRequest.id, {
          reviewNotes: decisionNotes.trim(),
        });
        if (res.success) {
          showToast(res.message || "Changes requested on equipment requisition");
          setDecisionModalRequest(null);
          loadData();
        } else {
          showToast(res.error || "Failed to request changes", true);
        }
      }
    } catch (err) {
      showToast("Error processing decision: " + err.message, true);
    } finally {
      setActionSubmitting(false);
    }
  };

  // Open Details Drawer
  const openEquipmentDetails = async (eq) => {
    setSelectedEquipment(eq);
    try {
      const detailRes = await projectManagerService.getEquipmentDetails(eq.id);
      if (detailRes.success && detailRes.data) {
        setSelectedEquipment(detailRes.data);
      }
    } catch (err) {
      console.warn("Could not load equipment details", err);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "AVAILABLE":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"><CheckCircle className="w-3.5 h-3.5" /> Available</span>;
      case "ON_SITE":
      case "ASSIGNED":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-300 dark:border-blue-800"><Truck className="w-3.5 h-3.5" /> Assigned / In Use</span>;
      case "MAINTENANCE":
      case "UNDER_MAINTENANCE":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-300 dark:border-amber-800"><Wrench className="w-3.5 h-3.5" /> Maintenance</span>;
      case "RETURNED":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"><RotateCcw className="w-3.5 h-3.5" /> Returned</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">{status}</span>;
    }
  };

  const getConditionBadge = (condition) => {
    switch (condition) {
      case "EXCELLENT":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300">EXCELLENT</span>;
      case "GOOD":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300">GOOD</span>;
      case "FAIR":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300">FAIR</span>;
      case "NEEDS_REPAIR":
      case "POOR":
      case "DAMAGED":
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-900/30 dark:text-rose-300">NEEDS REPAIR</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-gray-50 text-gray-700">{condition}</span>;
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
            Equipment Management & Utilization
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Portfolio equipment overview, site requisition reviews, fleet allocation, operating hour analytics, breakdowns, and rental cost tracking.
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
          <span className="text-[11px] text-slate-500 mt-1 block">Portfolio & yard assets</span>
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
          <span className="text-[11px] text-slate-500 mt-1 block">Ready for project dispatch</span>
        </div>

        {/* Assigned / In Use */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Assigned / In Use</span>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{summary.assignedInUse}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Operating on project sites</span>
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
          <span className="text-[11px] text-slate-500 mt-1 block">Breakdowns & scheduled repair</span>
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
          <span className="text-[11px] text-slate-500 mt-1 block">Awaiting PM decision</span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition ${
            activeTab === "overview"
              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Truck className="w-4 h-4" />
          1. Equipment Overview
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
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs bg-amber-500 text-white font-bold animate-pulse">
              {summary.pendingRequests} action needed
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("utilization-maintenance")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition ${
            activeTab === "utilization-maintenance"
              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Activity className="w-4 h-4" />
          3. Utilization & Maintenance
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: EQUIPMENT OVERVIEW                                      */}
      {/* ============================================================== */}
      {activeTab === "overview" && (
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
              {/* Project Filter */}
              <select
                value={filterProject}
                onChange={(e) => setFilterProject(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName}
                  </option>
                ))}
              </select>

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
                <option value="COMPANY_OWNED">Company Fleet</option>
                <option value="RENTED">Rented Asset</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Equipment ID</th>
                    <th className="py-3 px-4">Equipment Name & Model</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Ownership</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Assigned Activity</th>
                    <th className="py-3 px-4">Condition</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-normal">
                  {equipmentList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Truck className="w-10 h-10 mx-auto mb-2 opacity-40" />
                        No equipment records found matching current query.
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
                          <div className="text-xs text-slate-500">{eq.model || "Standard"}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium">
                          {eq.category.replace("_", " ")}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              eq.ownership === "COMPANY_OWNED"
                                ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                : "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300"
                            }`}
                          >
                            {eq.ownership === "COMPANY_OWNED" ? "Company Owned" : "Rented Asset"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {eq.projectName ? (
                            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">{eq.projectName}</span>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Central Fleet Yard</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {eq.assignedActivityName || "-"}
                        </td>
                        <td className="py-3.5 px-4">
                          {getConditionBadge(eq.condition)}
                        </td>
                        <td className="py-3.5 px-4">
                          {getStatusBadge(eq.status)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => openEquipmentDetails(eq)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            <Eye className="w-3.5 h-3.5" /> Specs & History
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

      {/* ============================================================== */}
      {/* TAB 2: EQUIPMENT REQUESTS                                      */}
      {/* ============================================================== */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          {/* Status Filter */}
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

            <span className="text-xs text-slate-500 font-medium">
              Review Site Engineer equipment requisitions and allocate fleet or authorize rental procurement.
            </span>
          </div>

          {/* Requests Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Request ID</th>
                    <th className="py-3 px-4">Site Engineer</th>
                    <th className="py-3 px-4">Equipment & Type</th>
                    <th className="py-3 px-4 text-center">Qty</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Required Dates</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Decision Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-normal">
                  {requestsList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
                        No equipment requisitions matching filter.
                      </td>
                    </tr>
                  ) : (
                    requestsList.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {req.requestNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-900 dark:text-white text-xs">{req.requestedByName || "Site Engineer"}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white text-xs">{req.equipmentName}</div>
                          <div className="text-[11px] text-slate-500">{req.equipmentType.replace("_", " ")}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-900 dark:text-white">
                          {req.quantity}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-slate-800 dark:text-slate-200 text-xs">{req.projectName}</span>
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
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {req.status === "PENDING" && (
                              <>
                                <button
                                  onClick={() => openDecisionModal(req, "APPROVE")}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => openDecisionModal(req, "CHANGES")}
                                  className="px-2 py-1 rounded-lg text-xs font-semibold bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                                >
                                  Changes
                                </button>
                                <button
                                  onClick={() => openDecisionModal(req, "REJECT")}
                                  className="px-2 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                >
                                  Reject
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
      {/* TAB 3: UTILIZATION & MAINTENANCE                               */}
      {/* ============================================================== */}
      {activeTab === "utilization-maintenance" && (
        <div className="space-y-6">
          {/* Metric KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs text-slate-500 font-medium uppercase tracking-wider block mb-1">Total Operating Hours</span>
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 font-mono">
                {utilizationData.summary.totalOperatingHours} hrs
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">Cumulative machine runtime</span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs text-slate-500 font-medium uppercase tracking-wider block mb-1">Rental Costs Committed</span>
              <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 font-mono">
                {utilizationData.summary.totalRentalCosts.toLocaleString()} ETB
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">Leased equipment accruals</span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs text-slate-500 font-medium uppercase tracking-wider block mb-1">Operating & Fuel Costs</span>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
                {utilizationData.summary.totalOperatingCosts.toLocaleString()} ETB
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">Internal equipment operations</span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs text-slate-500 font-medium uppercase tracking-wider block mb-1">Active Downtime</span>
              <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono">
                {utilizationData.summary.totalDowntimeHours} hrs
              </div>
              <span className="text-[11px] text-rose-500 font-semibold mt-1 block">
                {utilizationData.summary.activeBreakdowns} active breakdown tickets
              </span>
            </div>
          </div>

          {/* Idle / Underutilized Equipment Alert Card */}
          {utilizationData.idleEquipment && utilizationData.idleEquipment.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 shadow-xs">
              <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-300 font-bold text-sm mb-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                Underutilized & Idle Equipment Alerts ({utilizationData.idleEquipment.length} machines on site)
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-400 mb-3">
                The following machines are mobilized on project sites but have logged zero or low runtime (&lt; 10 hrs). Review deployment or demobilize to avoid unnecessary standby rental fees.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {utilizationData.idleEquipment.map((eq) => (
                  <div key={eq.id} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-xs">
                    <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                      <span>{eq.name}</span>
                      <span className="font-mono text-blue-600">{eq.code}</span>
                    </div>
                    <div className="text-slate-500 mt-0.5">Project: {eq.projectName}</div>
                    <div className="text-rose-600 font-semibold mt-1">{eq.reason}</div>
                    {eq.dailyCost > 0 && (
                      <div className="font-mono text-[11px] text-purple-600 dark:text-purple-400 mt-1">
                        Daily Standing Cost: {eq.dailyCost.toLocaleString()} ETB/day
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Breakdown & Damage Reports Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-rose-500" />
                Breakdown & Damage Reports (Maintenance Monitoring)
              </h3>
              <span className="text-xs text-slate-500">{utilizationData.maintenanceReports.length} incidents logged</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Ticket #</th>
                    <th className="py-3 px-4">Equipment</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Report Date</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Issue Description & Cause</th>
                    <th className="py-3 px-4 text-center">Downtime</th>
                    <th className="py-3 px-4 text-right">Repair Cost</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-normal">
                  {utilizationData.maintenanceReports.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-400">
                        <CheckCircle className="w-10 h-10 mx-auto mb-2 opacity-40 text-emerald-500" />
                        No active maintenance issues or breakdowns reported. All machines operating normally.
                      </td>
                    </tr>
                  ) : (
                    utilizationData.maintenanceReports.map((mnt) => (
                      <tr key={mnt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-xs text-rose-600 dark:text-rose-400">
                          {mnt.maintenanceNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white text-xs">{mnt.equipmentName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{mnt.equipmentCode}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium">
                          {mnt.projectName}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono">
                          {new Date(mnt.reportDate).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              mnt.severity === "CRITICAL" || mnt.severity === "HIGH"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            }`}
                          >
                            {mnt.severity}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs max-w-xs">
                          <div className="font-medium text-slate-800 dark:text-slate-200 truncate">{mnt.description}</div>
                          <div className="text-[11px] text-slate-500 italic mt-0.5">Cause: {mnt.breakdownCause || "Mechanical"}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {parseFloat(mnt.downtimeHours || 0).toFixed(1)} hrs
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {mnt.actualCost || mnt.estimatedCost ? `${parseFloat(mnt.actualCost || mnt.estimatedCost).toLocaleString()} ETB` : "Under assessment"}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300">
                            {mnt.status.replace("_", " ")}
                          </span>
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
      {/* MODAL: PM DECISION MODAL (APPROVE / CHANGES / REJECT)          */}
      {/* ============================================================== */}
      {decisionModalRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {decisionAction === "APPROVE" && <CheckCircle className="w-5 h-5 text-emerald-600" />}
                {decisionAction === "CHANGES" && <RotateCcw className="w-5 h-5 text-purple-600" />}
                {decisionAction === "REJECT" && <X className="w-5 h-5 text-rose-600" />}
                {decisionAction === "APPROVE" && "Approve Equipment Requisition"}
                {decisionAction === "CHANGES" && "Request Changes on Requisition"}
                {decisionAction === "REJECT" && "Reject Equipment Requisition"}
              </h2>
              <button onClick={() => setDecisionModalRequest(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Requisition Info */}
            <div className="p-3.5 my-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
              <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                <span>{decisionModalRequest.equipmentName} ({decisionModalRequest.quantity} unit)</span>
                <span className="font-mono text-blue-600">{decisionModalRequest.requestNumber}</span>
              </div>
              <div className="text-slate-500">
                Project: <strong className="text-slate-700 dark:text-slate-300">{decisionModalRequest.projectName}</strong> | Site Engineer: {decisionModalRequest.requestedByName}
              </div>
              <div className="text-slate-500">
                Required Period: {new Date(decisionModalRequest.startDate).toLocaleDateString()} &rarr; {new Date(decisionModalRequest.endDate).toLocaleDateString()}
              </div>
              {decisionModalRequest.justification && (
                <div className="italic text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
                  "{decisionModalRequest.justification}"
                </div>
              )}
            </div>

            <form onSubmit={handleExecuteDecision} className="space-y-4 text-sm">
              {decisionAction === "APPROVE" && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Approval & Fulfillment Mode <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDecisionApprovalType("APPROVED_COMPANY_FLEET")}
                        className={`p-3 rounded-xl text-xs font-semibold text-left border transition ${
                          decisionApprovalType === "APPROVED_COMPANY_FLEET"
                            ? "bg-blue-50 border-blue-500 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-blue-600" /> Allocate Company Fleet
                        </div>
                        <span className="text-[11px] text-slate-500 mt-1 block">Dispatch available equipment from company central yard</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDecisionApprovalType("APPROVED_RENTAL_PROCUREMENT")}
                        className={`p-3 rounded-xl text-xs font-semibold text-left border transition ${
                          decisionApprovalType === "APPROVED_RENTAL_PROCUREMENT"
                            ? "bg-purple-50 border-purple-500 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          <DollarSign className="w-3.5 h-3.5 text-purple-600" /> Rental Procurement
                        </div>
                        <span className="text-[11px] text-slate-500 mt-1 block">Forward to Procurement Officer to lease from vendor</span>
                      </button>
                    </div>
                  </div>

                  {decisionApprovalType === "APPROVED_COMPANY_FLEET" && (
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Select Available Equipment from Yard
                      </label>
                      <select
                        value={selectedAllocatedEquipmentId}
                        onChange={(e) => setSelectedAllocatedEquipmentId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      >
                        <option value="">-- Choose machine or let logistics auto-dispatch --</option>
                        {equipmentList
                          .filter((eq) => eq.status === "AVAILABLE")
                          .map((eq) => (
                            <option key={eq.id} value={eq.id}>
                              {eq.code} - {eq.name} ({eq.category})
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {decisionAction === "APPROVE" ? "Approval Notes (Optional)" : "Review Comments & Instructions"}{" "}
                  {(decisionAction === "REJECT" || decisionAction === "CHANGES") && (
                    <span className="text-rose-500">*</span>
                  )}
                </label>
                <textarea
                  rows="3"
                  placeholder={
                    decisionAction === "APPROVE"
                      ? "Instructions for procurement or mobilization dates..."
                      : decisionAction === "CHANGES"
                      ? "Explain what needs to be changed (dates, quantity, specifications)..."
                      : "Reason for rejecting this requisition..."
                  }
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  required={decisionAction === "REJECT" || decisionAction === "CHANGES"}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDecisionModalRequest(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className={`px-5 py-2 rounded-xl text-white font-semibold flex items-center gap-2 shadow-md ${
                    decisionAction === "APPROVE"
                      ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"
                      : decisionAction === "CHANGES"
                      ? "bg-purple-600 hover:bg-purple-700 shadow-purple-500/20"
                      : "bg-rose-600 hover:bg-rose-700 shadow-rose-500/20"
                  }`}
                >
                  {actionSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  {decisionAction === "APPROVE" && "Confirm Approval & Forward"}
                  {decisionAction === "CHANGES" && "Send Change Request"}
                  {decisionAction === "REJECT" && "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* DRAWER: EQUIPMENT DETAILS & ALLOCATION HISTORY                 */}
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

            {/* Specifications */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5 text-xs">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2 uppercase tracking-wide">
                Machine Specifications
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Model</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.model || "Standard"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Serial / Plate</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.serialOrPlate || "N/A"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Total Cumulative Runtime</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.operatingHours || 0} hrs</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Current Hour Meter</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.currentHourMeter || 0} hrs</span>
                </div>
              </div>
            </div>

            {/* Allocation & Project */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5 text-xs">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2 uppercase tracking-wide">
                Project Allocation & Financials
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Allocated Project</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.projectName || "Central Yard (Standby)"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Current Activity</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEquipment.assignedActivityName || "Unassigned"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Daily Rate</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {parseFloat(selectedEquipment.rentalRateDailyETB || selectedEquipment.internalCostPerDayETB || 0).toLocaleString()} ETB / day
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Cumulative Costs</span>
                  <span className="font-semibold text-purple-600 dark:text-purple-400 font-mono">
                    {parseFloat(selectedEquipment.rentalCostTotal || selectedEquipment.operatingCostTotal || 0).toLocaleString()} ETB
                  </span>
                </div>
              </div>
            </div>

            {/* Recent Maintenance Reports */}
            {selectedEquipment.maintenanceReports && selectedEquipment.maintenanceReports.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Maintenance History</h4>
                <div className="space-y-2">
                  {selectedEquipment.maintenanceReports.map((mnt) => (
                    <div key={mnt.id} className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs">
                      <div className="flex items-center justify-between font-bold text-rose-900 dark:text-rose-300">
                        <span>{mnt.maintenanceNumber} - {mnt.severity}</span>
                        <span>{new Date(mnt.reportDate).toLocaleDateString()}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 mt-1">{mnt.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
                  <span className="text-slate-400 block">Requesting Engineer</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedRequest.requestedByName}</span>
                </div>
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

            {/* Approval Decisions & Review */}
            {selectedRequest.reviewNotes && (
              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                <span className="text-xs font-bold text-blue-900 dark:text-blue-300 block mb-1">
                  PM Decision Note ({selectedRequest.reviewedByName || "PM"})
                </span>
                <p className="text-xs text-blue-800 dark:text-blue-400">{selectedRequest.reviewNotes}</p>
                {selectedRequest.approvalDecision && (
                  <span className="mt-2 inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-blue-200 dark:bg-blue-900 text-blue-900 dark:text-blue-200">
                    Decision: {selectedRequest.approvalDecision.replace("_", " ")}
                  </span>
                )}
              </div>
            )}

            {/* Audit & Approval History Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Audit Trail</h4>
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

            {/* Quick Action if Pending */}
            {selectedRequest.status === "PENDING" && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex gap-2">
                <button
                  onClick={() => openDecisionModal(selectedRequest, "APPROVE")}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                >
                  Approve Request
                </button>
                <button
                  onClick={() => openDecisionModal(selectedRequest, "CHANGES")}
                  className="py-2 px-3 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/60 dark:text-purple-300 font-semibold text-xs"
                >
                  Request Changes
                </button>
                <button
                  onClick={() => openDecisionModal(selectedRequest, "REJECT")}
                  className="py-2 px-3 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 font-semibold text-xs"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
