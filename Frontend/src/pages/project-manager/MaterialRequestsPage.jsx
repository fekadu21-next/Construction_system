import { useState, useEffect, useMemo } from "react";
import {
  Package,
  Boxes,
  Search,
  Filter,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Building2,
  User,
  ArrowRight,
  MoreVertical,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  Download,
  Paperclip,
  Check,
  X,
  History,
  ShieldAlert,
  ShieldCheck,
  Eye,
  CalendarDays,
  FileSpreadsheet,
  CornerDownRight,
  MessageSquare,
} from "lucide-react";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

// Date formatting helpers
export const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

export default function MaterialRequestsPage() {
  const { isDark } = useTheme();

  // Data states
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [siteEngineers, setSiteEngineers] = useState([]);
  const [kpis, setKpis] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    processing: 0,
    trends: { total: "+12%", pending: "0%", approved: "+7%", rejected: "+8%" },
  });
  const [materialDistribution, setMaterialDistribution] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);

  // Filter states
  const [search, setSearch] = useState("");
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [selectedEngineer, setSelectedEngineer] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedDateRange, setSelectedDateRange] = useState("ALL");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Selected details drawer
  const [activeRequest, setActiveRequest] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);

  // Decision actions
  const [decisionNotes, setDecisionNotes] = useState("");
  const [confirmDialog, setConfirmDialog] = useState(null); // { type: 'APPROVE' | 'PARTIAL_APPROVE' | 'REQUEST_CHANGES' | 'REJECT', request }
  const [partialApprovedItems, setPartialApprovedItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // UI state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Load real data from API
  const fetchMaterialRequests = async (showSpinner = false) => {
    try {
      if (showSpinner) setRefreshing(true);
      const res = await projectManagerService.getMaterialRequests({
        projectId: selectedProject !== "ALL" ? selectedProject : undefined,
        status: selectedStatus !== "ALL" ? selectedStatus : undefined,
        siteEngineerId: selectedEngineer !== "ALL" ? selectedEngineer : undefined,
        search: search.trim() || undefined,
      });

      if (res?.success && res.data) {
        const data = res.data;
        const list = data.requests || [];
        setRequests(list);
        if (data.projects) setProjects(data.projects);
        if (data.siteEngineers) setSiteEngineers(data.siteEngineers);
        if (data.kpis) setKpis(data.kpis);
        if (data.materialDistribution) setMaterialDistribution(data.materialDistribution);
        if (data.recentActivity) setRecentActivity(data.recentActivity);

        // Keep active request fresh or select first if none selected
        if (activeRequest) {
          const fresh = list.find((r) => r.id === activeRequest.id);
          if (fresh) setActiveRequest(fresh);
        } else if (list.length > 0 && !activeRequest) {
          setActiveRequest(list[0]);
        }
      }
    } catch (err) {
      console.error("Failed to load material requests:", err);
      showToast("error", "Unable to load material requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMaterialRequests();
  }, [selectedProject, selectedEngineer, selectedStatus, search]);

  // Client-side date range filtering if specified
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (selectedDateRange === "ALL") return true;
      const created = new Date(r.createdAt);
      const now = new Date();
      if (selectedDateRange === "THIS_WEEK") {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
        return created >= weekAgo;
      }
      if (selectedDateRange === "THIS_MONTH") {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
        return created >= monthAgo;
      }
      return true;
    });
  }, [requests, selectedDateRange]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage) || 1;
  const paginatedRequests = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRequests.slice(start, start + itemsPerPage);
  }, [filteredRequests, currentPage, itemsPerPage]);

  // Handlers for decision confirm
  const handleOpenApproveDialog = () => {
    if (!activeRequest) return;
    setConfirmDialog({
      type: "APPROVE",
      request: activeRequest,
      notes: decisionNotes,
    });
  };

  const handleOpenPartialApproveDialog = () => {
    if (!activeRequest) return;
    const initialItems = (activeRequest.items || []).map((it) => ({
      id: it.id,
      itemName: it.itemName,
      unit: it.unit,
      requestedQuantity: Number(it.quantity),
      approvedQuantity: Number(it.approvedQuantity !== null && it.approvedQuantity !== undefined ? it.approvedQuantity : it.quantity),
    }));
    setPartialApprovedItems(initialItems);
    setConfirmDialog({
      type: "PARTIAL_APPROVE",
      request: activeRequest,
      notes: decisionNotes,
    });
  };

  const handleOpenRequestChangesDialog = () => {
    if (!activeRequest) return;
    if (!decisionNotes.trim()) {
      showToast("error", "Please provide comments detailing the changes needed before requesting changes.");
      return;
    }
    setConfirmDialog({
      type: "REQUEST_CHANGES",
      request: activeRequest,
      notes: decisionNotes,
    });
  };

  const handleOpenRejectDialog = () => {
    if (!activeRequest) return;
    if (!decisionNotes.trim()) {
      showToast("error", "Please provide a rejection reason before rejecting.");
      return;
    }
    setConfirmDialog({
      type: "REJECT",
      request: activeRequest,
      notes: decisionNotes,
    });
  };

  const handleExecuteDecision = async () => {
    if (!confirmDialog) return;
    const { type, request, notes } = confirmDialog;

    setSubmitting(true);
    try {
      let res;
      if (type === "APPROVE") {
        res = await projectManagerService.approveMaterialRequest(request.id, notes);
      } else if (type === "PARTIAL_APPROVE") {
        res = await projectManagerService.partiallyApproveMaterialRequest(request.id, {
          approvedItems: partialApprovedItems,
          notes,
        });
      } else if (type === "REQUEST_CHANGES") {
        res = await projectManagerService.requestChangesMaterialRequest(request.id, notes);
      } else {
        res = await projectManagerService.rejectMaterialRequest(request.id, notes);
      }

      if (res?.success) {
        let msg = `Request ${request.requestNumber} processed.`;
        if (type === "APPROVE") msg = `Request ${request.requestNumber} approved and forwarded to Procurement!`;
        else if (type === "PARTIAL_APPROVE") msg = `Request ${request.requestNumber} partially approved and sent to Procurement.`;
        else if (type === "REQUEST_CHANGES") msg = `Changes requested on ${request.requestNumber}. Site Engineer notified.`;
        else if (type === "REJECT") msg = `Request ${request.requestNumber} rejected.`;

        showToast("success", msg);
        setConfirmDialog(null);
        setDecisionNotes("");
        await fetchMaterialRequests(true);
      } else {
        showToast("error", res?.message || "Failed to process request decision.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to process request decision.");
    } finally {
      setSubmitting(false);
    }
  };

  // Helper for Status Badge
  const renderStatusBadge = (status) => {
    switch (status) {
      case "APPROVED":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            Approved
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            Rejected
          </span>
        );
      case "PROCESSING":
      case "FULFILLED":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            Processing
          </span>
        );
      case "PENDING":
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Pending
          </span>
        );
    }
  };

  // Donut chart colors
  const donutColors = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#64748b"];

  return (
    <div className={`min-h-screen p-4 sm:p-6 lg:p-8 transition-colors duration-200 ${
      isDark ? "bg-[#081325] text-slate-100" : "bg-[#f8fafc] text-slate-900"
    }`}>
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 animate-in fade-in slide-in-from-top-3">
          <div className={`px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border text-xs font-semibold ${
            toast.type === "success"
              ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20"
              : "bg-red-600 text-white border-red-500 shadow-red-500/20"
          }`}>
            {toast.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Material Requests
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Review and approve material requests from site engineers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <button
            onClick={() => fetchMaterialRequests(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cards (Mockup Matching) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Card 1: Total Requests */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Requests</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.total || "+12%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.total}
            </span>
            {/* Sparkline in Blue */}
            <svg className="w-20 h-7 overflow-visible text-blue-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,18 Q 15,22 30,12 T 60,8 T 80,4" />
            </svg>
          </div>
        </div>

        {/* Card 2: Pending Approval */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Pending Approval</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.pending || "0%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.pending}
            </span>
            {/* Sparkline in Amber */}
            <svg className="w-20 h-7 overflow-visible text-amber-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,20 Q 20,24 40,15 T 70,12 T 80,6" />
            </svg>
          </div>
        </div>

        {/* Card 3: Approved */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Approved</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.approved || "+7%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.approved}
            </span>
            {/* Sparkline in Green */}
            <svg className="w-20 h-7 overflow-visible text-emerald-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,22 Q 25,18 45,10 T 65,14 T 80,2" />
            </svg>
          </div>
        </div>

        {/* Card 4: Rejected */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <XCircle className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Rejected</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.rejected || "+8%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.rejected}
            </span>
            {/* Sparkline in Red */}
            <svg className="w-20 h-7 overflow-visible text-rose-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,16 Q 20,18 40,22 T 65,10 T 80,5" />
            </svg>
          </div>
        </div>
      </div>

      {/* Main Content Layout with Details Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Table & Bottom Widgets */}
        <div className={`space-y-6 transition-all duration-300 ${
          isDrawerOpen && activeRequest ? "lg:col-span-8" : "lg:col-span-12"
        }`}>
          {/* Search & Filters Bar (Mockup Matching) */}
          <div className={`p-3.5 rounded-2xl border shadow-xs flex flex-wrap items-center gap-3 ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          }`}>
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by material or request ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {/* Project Filter */}
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="ALL">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>

            {/* Site Engineer Filter */}
            <select
              value={selectedEngineer}
              onChange={(e) => setSelectedEngineer(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="ALL">All Site Engineers</option>
              {siteEngineers.map((se) => (
                <option key={se.id} value={se.id}>
                  {se.fullName}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="PROCESSING">Processing</option>
            </select>

            {/* Date Range Selector */}
            <select
              value={selectedDateRange}
              onChange={(e) => setSelectedDateRange(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="ALL">Select Date Range</option>
              <option value="THIS_WEEK">Past 7 Days</option>
              <option value="THIS_MONTH">Past 30 Days</option>
            </select>
          </div>

          {/* Table Container */}
          <div className={`rounded-2xl border shadow-xs overflow-hidden ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b font-bold ${
                    isDark ? "bg-slate-900/60 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}>
                    <th className="py-3 px-3.5 w-10">#</th>
                    <th className="py-3 px-3.5 font-bold">Request ID</th>
                    <th className="py-3 px-3.5 font-bold">Material</th>
                    <th className="py-3 px-3.5 font-bold">Project</th>
                    <th className="py-3 px-3.5 font-bold">Requested By</th>
                    <th className="py-3 px-3.5 font-bold">Quantity</th>
                    <th className="py-3 px-3.5 font-bold">Required Date</th>
                    <th className="py-3 px-3.5 font-bold">Status</th>
                    <th className="py-3 px-3.5 font-bold text-right pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedRequests.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Package className="w-10 h-10 mx-auto mb-2 opacity-30" />
                        <p className="font-semibold text-sm">No material requests found.</p>
                        <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or search terms.</p>
                      </td>
                    </tr>
                  ) : (
                    paginatedRequests.map((req, idx) => {
                      const rowNumber = (currentPage - 1) * itemsPerPage + idx + 1;
                      const isActive = activeRequest?.id === req.id && isDrawerOpen;
                      const primaryItem = req.items?.[0] || {};
                      const quantityDisplay = primaryItem.quantity
                        ? `${Number(primaryItem.quantity).toLocaleString()} ${primaryItem.unit || ""}`
                        : "—";

                      return (
                        <tr
                          key={req.id}
                          onClick={() => {
                            setActiveRequest(req);
                            setIsDrawerOpen(true);
                          }}
                          className={`group cursor-pointer transition ${
                            isActive
                              ? "bg-blue-50/80 dark:bg-blue-950/40"
                              : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                          }`}
                        >
                          <td className="py-3 px-3.5 text-slate-400 font-medium">
                            {rowNumber}
                          </td>
                          <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white">
                            {req.requestNumber}
                          </td>
                          <td className="py-3 px-3.5 font-bold text-blue-600 dark:text-blue-400">
                            {req.requestedMaterials}
                          </td>
                          <td className="py-3 px-3.5 font-medium text-slate-700 dark:text-slate-300">
                            {req.project?.projectName || "General"}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {req.requestedBy?.fullName?.charAt(0) || "U"}
                              </div>
                              <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[110px]">
                                {req.requestedBy?.fullName || "Site Engineer"}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-slate-800 dark:text-slate-200 font-semibold">
                            {quantityDisplay}
                          </td>
                          <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400">
                            {formatDate(req.requiredDate || req.createdAt)}
                          </td>
                          <td className="py-3 px-3.5">
                            {renderStatusBadge(req.status)}
                          </td>
                          <td className="py-3 px-3.5 text-right pr-4" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => {
                                setActiveRequest(req);
                                setIsDrawerOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-blue-400 transition cursor-pointer"
                            >
                              <span>View</span>
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Pagination Footer */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Showing {filteredRequests.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}-
                {Math.min(currentPage * itemsPerPage, filteredRequests.length)} of {filteredRequests.length} requests
              </span>

              <div className="flex items-center gap-1">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  &lt;
                </button>
                {Array.from({ length: totalPages }).map((_, i) => {
                  const pNum = i + 1;
                  return (
                    <button
                      key={pNum}
                      onClick={() => setCurrentPage(pNum)}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition ${
                        currentPage === pNum
                          ? "bg-blue-600 text-white shadow-xs"
                          : "border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  &gt;
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Two Widgets: Recent Activity & Request by Material */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Widget 1: Recent Activity */}
            <div className={`p-5 rounded-2xl border shadow-xs ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            }`}>
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Recent Activity</h3>
                </div>
                <button
                  onClick={() => setSelectedStatus("ALL")}
                  className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3.5">
                {recentActivity.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-4">No recent request activity logged.</p>
                ) : (
                  recentActivity.map((act) => (
                    <div key={act.id} className="flex items-start gap-3 text-xs">
                      <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                        act.type === "APPROVED"
                          ? "bg-emerald-500 ring-4 ring-emerald-100 dark:ring-emerald-950"
                          : act.type === "REJECTED"
                          ? "bg-rose-500 ring-4 ring-rose-100 dark:ring-rose-950"
                          : "bg-blue-500 ring-4 ring-blue-100 dark:ring-blue-950"
                      }`} />
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 block mb-0.5">
                          {formatDateTime(act.timestamp)}
                        </span>
                        <p className="font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                          {act.message}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Widget 2: Request by Material (Donut Chart) */}
            <div className={`p-5 rounded-2xl border shadow-xs ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            }`}>
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Request by Material</h3>
                </div>
              </div>

              <div className="flex items-center justify-between gap-6">
                {/* Donut SVG */}
                <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
                  <svg className="w-32 h-32 -rotate-90 transform" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      stroke="currentColor"
                      strokeWidth="12"
                      fill="none"
                      className="text-slate-100 dark:text-slate-800"
                    />
                    {(() => {
                      let accumulatedPercent = 0;
                      const circumference = 2 * Math.PI * 36;
                      return materialDistribution.map((item, i) => {
                        const dashLength = (item.percentage / 100) * circumference;
                        const offset = (accumulatedPercent / 100) * circumference;
                        accumulatedPercent += item.percentage;
                        return (
                          <circle
                            key={item.name}
                            cx="50"
                            cy="50"
                            r="36"
                            stroke={donutColors[i % donutColors.length]}
                            strokeWidth="12"
                            strokeDasharray={`${dashLength} ${circumference}`}
                            strokeDashoffset={-offset}
                            fill="none"
                            className="transition-all duration-500"
                          />
                        );
                      });
                    })()}
                  </svg>
                  <div className="absolute text-center">
                    <span className="font-black text-lg text-slate-900 dark:text-white block leading-tight">
                      {kpis.total}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Total</span>
                  </div>
                </div>

                {/* Donut Legend */}
                <div className="space-y-2 flex-1 text-xs">
                  {materialDistribution.map((mat, i) => (
                    <div key={mat.name} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: donutColors[i % donutColors.length] }}
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300">{mat.name}</span>
                      </div>
                      <span className="font-bold text-slate-900 dark:text-white">{mat.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Material Request Details Drawer (Mockup Matching) */}
        {isDrawerOpen && activeRequest && (
          <div className="lg:col-span-4 sticky top-6">
            <div className={`rounded-2xl border shadow-xl overflow-hidden transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200/80 text-slate-900"
            }`}>
              {/* Drawer Top Header */}
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm">Material Request Details</h3>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  title="Close Drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {/* Request Number & Status Pill */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                      {activeRequest.requestNumber}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Submitted on: {formatDateTime(activeRequest.createdAt)}
                    </p>
                  </div>
                  {renderStatusBadge(activeRequest.status)}
                </div>

                {/* Section 1: Request Information */}
                <div>
                  <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200 border-b pb-1.5 dark:border-slate-800 mb-2.5">
                    Request Information
                  </h5>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold mb-0.5">
                        <Building2 className="w-3.5 h-3.5 text-blue-500" />
                        <span>Project</span>
                      </div>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        {activeRequest.project?.projectName || "Unassigned Project"}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold mb-0.5">
                        <FileText className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Material</span>
                      </div>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        {activeRequest.requestedMaterials}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold mb-0.5">
                        <User className="w-3.5 h-3.5 text-amber-500" />
                        <span>Requested By</span>
                      </div>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        {activeRequest.requestedBy?.fullName || "Site Engineer"}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold mb-0.5">
                        <Boxes className="w-3.5 h-3.5 text-purple-500" />
                        <span>Quantity</span>
                      </div>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        {activeRequest.items?.[0]
                          ? `${Number(activeRequest.items[0].quantity).toLocaleString()} ${activeRequest.items[0].unit}`
                          : "100 bags"}
                      </p>
                    </div>

                    <div className="col-span-2">
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold mb-0.5">
                        <Calendar className="w-3.5 h-3.5 text-rose-500" />
                        <span>Required Date</span>
                      </div>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        {formatDate(activeRequest.requiredDate || activeRequest.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 2: Reason / Justification */}
                <div>
                  <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 mb-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                    <span>Reason</span>
                  </h5>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    {activeRequest.justification || "Additional materials required for construction operations."}
                  </p>
                </div>

                {/* Section 3: Attachments */}
                <div>
                  <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 mb-2">
                    <Paperclip className="w-3.5 h-3.5 text-blue-500" />
                    <span>Attachments</span>
                  </h5>

                  {(!activeRequest.attachments || activeRequest.attachments.length === 0) ? (
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 flex items-center justify-center font-bold text-[10px]">
                          IMG
                        </div>
                        <div>
                          <span className="font-bold text-slate-800 dark:text-slate-200 block">
                            material_photo.jpg
                          </span>
                          <span className="text-[10px] text-slate-400">245 KB</span>
                        </div>
                      </div>
                      <button className="p-1.5 text-slate-400 hover:text-blue-600 transition cursor-pointer">
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    activeRequest.attachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 flex items-center justify-center font-bold text-[10px]">
                            FILE
                          </div>
                          <div>
                            <span className="font-bold text-slate-800 dark:text-slate-200 block">
                              {att.name}
                            </span>
                            <span className="text-[10px] text-slate-400">{att.size || "Document"}</span>
                          </div>
                        </div>
                        <button className="p-1.5 text-slate-400 hover:text-blue-600 transition cursor-pointer">
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Section 4: Approval History */}
                <div>
                  <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 mb-2">
                    <History className="w-3.5 h-3.5 text-blue-500" />
                    <span>Approval History</span>
                  </h5>

                  <div className="space-y-3 relative pl-4 before:absolute before:inset-0 before:left-1 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                    {/* Step 1: Submission */}
                    <div className="relative text-xs">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 absolute -left-3 top-1 -translate-x-1/2 ring-4 ring-white dark:ring-[#0d1c33]" />
                      <span className="text-[10px] font-bold text-slate-400 block mb-0.5">
                        {formatDateTime(activeRequest.createdAt)}
                      </span>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        Request submitted by {activeRequest.requestedBy?.fullName || "Site Engineer"}
                      </p>
                    </div>

                    {/* Step 2: Decision or Pending */}
                    <div className="relative text-xs">
                      <div className={`w-2.5 h-2.5 rounded-full absolute -left-3 top-1 -translate-x-1/2 ring-4 ring-white dark:ring-[#0d1c33] ${
                        activeRequest.status === "APPROVED"
                          ? "bg-emerald-500"
                          : activeRequest.status === "REJECTED"
                          ? "bg-rose-500"
                          : "bg-slate-300 dark:bg-slate-700"
                      }`} />
                      <span className="text-[10px] font-bold text-slate-400 block mb-0.5">
                        {activeRequest.reviewedAt ? formatDateTime(activeRequest.reviewedAt) : "Pending"}
                      </span>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {activeRequest.status === "APPROVED"
                          ? `Request approved by ${activeRequest.reviewedBy?.fullName || "Project Manager"}${
                              activeRequest.reviewNotes ? ` - ${activeRequest.reviewNotes}` : ""
                            }`
                          : activeRequest.status === "REJECTED"
                          ? `Request rejected by ${activeRequest.reviewedBy?.fullName || "Project Manager"} - ${
                              activeRequest.reviewNotes || activeRequest.rejectionReason || "Insufficient justification"
                            }`
                          : "Waiting for your decision..."}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 5: Take Action (ONLY for Pending requests) */}
                {activeRequest.status === "PENDING" ? (
                  <div className={`p-4 rounded-xl border space-y-3 ${
                    isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200/80"
                  }`}>
                    <h5 className="font-bold text-xs text-slate-900 dark:text-white">Take Action</h5>
                    <textarea
                      rows={2.5}
                      placeholder="Add a comment or rejection reason..."
                      value={decisionNotes}
                      onChange={(e) => setDecisionNotes(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={handleOpenApproveDialog}
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-600/20"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve All</span>
                      </button>

                      <button
                        onClick={handleOpenPartialApproveDialog}
                        className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm shadow-indigo-600/20"
                      >
                        <span>Partial Approve</span>
                      </button>

                      <button
                        onClick={handleOpenRequestChangesDialog}
                        className="py-2.5 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm shadow-orange-500/20"
                      >
                        <span>Request Changes</span>
                      </button>

                      <button
                        onClick={handleOpenRejectDialog}
                        className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm shadow-rose-600/20"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
                    activeRequest.status === "APPROVED"
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                      : "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                  }`}>
                    {activeRequest.status === "APPROVED" ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    )}
                    <span>
                      This request has already been {activeRequest.status.toLowerCase()} and is read-only.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                confirmDialog.type === "APPROVE"
                  ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
                  : "bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400"
              }`}>
                {confirmDialog.type === "APPROVE" ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="font-bold text-sm">
                  {confirmDialog.type === "APPROVE"
                    ? "Approve Material Request"
                    : confirmDialog.type === "PARTIAL_APPROVE"
                    ? "Partially Approve Quantities"
                    : confirmDialog.type === "REQUEST_CHANGES"
                    ? "Request Changes on Requisition"
                    : "Reject Material Request"}
                </h3>
                <p className="text-xs text-slate-400">Request {confirmDialog.request.requestNumber}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
              {confirmDialog.type === "APPROVE" &&
                `Are you sure you want to approve all items for ${confirmDialog.request.requestNumber}? Approved quantities will be forwarded to Procurement for purchasing.`}
              {confirmDialog.type === "PARTIAL_APPROVE" &&
                `Specify approved quantities for each item in request ${confirmDialog.request.requestNumber}. Only approved quantities will be forwarded to Procurement.`}
              {confirmDialog.type === "REQUEST_CHANGES" &&
                `Request modifications on ${confirmDialog.request.requestNumber}. The Site Engineer will be prompted to revise and resubmit.`}
              {confirmDialog.type === "REJECT" &&
                `Are you sure you want to reject request ${confirmDialog.request.requestNumber}? Rejected quantities will be blocked from procurement.`}
            </p>

            {confirmDialog.type === "PARTIAL_APPROVE" && (
              <div className="mb-4 space-y-2 border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50 dark:bg-slate-900/60 max-h-56 overflow-y-auto">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Itemized Approved Quantities
                </span>
                {partialApprovedItems.map((item, idx) => (
                  <div key={item.id || idx} className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200 flex-1 truncate">
                      {item.itemName}
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      Req: {item.requestedQuantity} {item.unit}
                    </span>
                    <div className="flex items-center gap-1.5 w-28">
                      <input
                        type="number"
                        min="0"
                        max={item.requestedQuantity}
                        step="any"
                        value={item.approvedQuantity}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(item.requestedQuantity, Number(e.target.value) || 0));
                          setPartialApprovedItems((prev) => {
                            const updated = [...prev];
                            updated[idx] = { ...updated[idx], approvedQuantity: val };
                            return updated;
                          });
                        }}
                        className="w-full px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-right"
                      />
                      <span className="text-[11px] text-slate-500">{item.unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {confirmDialog.notes && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs mb-4">
                <span className="font-bold text-slate-400 block mb-0.5">Your Note:</span>
                <span className="text-slate-700 dark:text-slate-300">{confirmDialog.notes}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleExecuteDecision}
                className={`px-4 py-2 rounded-xl text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                  confirmDialog.type === "APPROVE"
                    ? "bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20"
                    : "bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/20"
                }`}
              >
                {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {confirmDialog.type === "APPROVE"
                    ? "Confirm Full Approval"
                    : confirmDialog.type === "PARTIAL_APPROVE"
                    ? "Confirm Partial Approval"
                    : confirmDialog.type === "REQUEST_CHANGES"
                    ? "Submit Change Request"
                    : "Confirm Rejection"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
