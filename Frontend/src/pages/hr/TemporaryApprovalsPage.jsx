import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { hrApi } from "../../services/hr/hrApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import {
  ClipboardCheck, Clock, CheckCircle2, XCircle, RotateCcw,
  Building2, MapPin, User, Search, Filter, Eye, Check, X,
  AlertCircle, Shield, HardHat, Phone, Calendar, ArrowRight,
  CheckCheck, FileText, ChevronRight, Sparkles, UserCheck
} from "lucide-react";

export default function TemporaryApprovalsPage() {
  const { isDark } = useTheme();

  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, returned: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ text: "", type: "" });

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  // Action Modals
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionModal, setActionModal] = useState({ open: false, type: "", request: null }); // type: "APPROVE", "REJECT", "RETURN"
  const [actionReason, setActionReason] = useState("");
  const [processing, setProcessing] = useState(false);

  // Bulk Approve Modal
  const [bulkModal, setBulkModal] = useState({ open: false, count: 0 });
  const [bulkProcessing, setBulkProcessing] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    loadRequests();
  }, [statusFilter, projectFilter, searchQuery, pagination.page]);

  const loadProjects = async () => {
    try {
      const res = await hrApi.getProjects();
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data.projects || []);
        setProjects(list);
      }
    } catch {
      console.warn("Could not load projects list");
    }
  };

  const loadRequests = async () => {
    setLoading(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await hrApi.getTemporaryRequests({
        status: statusFilter,
        projectId: projectFilter,
        search: searchQuery,
        page: pagination.page,
        limit: pagination.limit,
      });

      if (res.success && res.data) {
        setRequests(res.data.requests || []);
        if (res.data.counts) {
          setCounts(res.data.counts);
        }
        if (res.data.pagination) {
          setPagination((prev) => ({
            ...prev,
            page: res.data.pagination.page,
            total: res.data.pagination.total,
            totalPages: res.data.pagination.totalPages,
          }));
        }
      } else {
        setStatusMsg({ text: res.error || "Failed to load requests", type: "error" });
      }
    } catch {
      setStatusMsg({ text: "Failed to load worker approval requests", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Notify layout sidebar badge of changes
  const notifySidebar = () => {
    window.dispatchEvent(new Event("approvals-updated"));
  };

  const handleApprove = async (request) => {
    setProcessing(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await hrApi.approveEmployee(request.id);
      if (res.success) {
        setStatusMsg({
          text: `Worker ${request.fullName} (${request.employeeCode}) approved and activated into active site workforce.`,
          type: "success",
        });
        setActionModal({ open: false, type: "", request: null });
        notifySidebar();
        await loadRequests();
      } else {
        setStatusMsg({ text: res.error || "Approval failed", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to approve request", type: "error" });
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectOrReturn = async () => {
    if (!actionReason.trim()) {
      setStatusMsg({ text: "A reason or feedback note is required to proceed.", type: "error" });
      return;
    }

    setProcessing(true);
    setStatusMsg({ text: "", type: "" });
    try {
      let res;
      if (actionModal.type === "REJECT") {
        res = await hrApi.rejectEmployee(actionModal.request.id, actionReason.trim());
      } else {
        res = await hrApi.returnTemporaryRequest(actionModal.request.id, actionReason.trim());
      }

      if (res.success) {
        setStatusMsg({
          text: actionModal.type === "REJECT"
            ? `Application for ${actionModal.request.fullName} rejected and logged in audit history.`
            : `Application returned to Site Supervisor with revision feedback.`,
          type: "success",
        });
        setActionModal({ open: false, type: "", request: null });
        setActionReason("");
        notifySidebar();
        await loadRequests();
      } else {
        setStatusMsg({ text: res.error || "Action failed", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Operation failed", type: "error" });
    } finally {
      setProcessing(false);
    }
  };

  // Bulk Approve all pending requests on the current view
  const pendingRequestsList = useMemo(() => {
    return requests.filter((r) => ["PENDING_APPROVAL", "PENDING"].includes(r.status));
  }, [requests]);

  const handleBulkApprove = async () => {
    if (pendingRequestsList.length === 0) return;
    setBulkProcessing(true);
    let successCount = 0;
    try {
      for (const req of pendingRequestsList) {
        const res = await hrApi.approveEmployee(req.id);
        if (res.success) successCount++;
      }
      setStatusMsg({
        text: `Successfully approved ${successCount} worker(s) into active workforce!`,
        type: "success",
      });
      setBulkModal({ open: false, count: 0 });
      notifySidebar();
      await loadRequests();
    } catch (err) {
      setStatusMsg({ text: err.message || "Some approvals could not be completed", type: "error" });
    } finally {
      setBulkProcessing(false);
    }
  };

  // Sort requests: PENDING always pinned to top
  const sortedRequests = useMemo(() => {
    const statusPriority = {
      PENDING_APPROVAL: 1,
      PENDING: 1,
      RETURNED: 2,
      ACTIVE: 3,
      APPROVED: 3,
      REJECTED: 4,
    };
    return [...requests].sort((a, b) => {
      const pA = statusPriority[a.status] || 99;
      const pB = statusPriority[b.status] || 99;
      if (pA !== pB) return pA - pB;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [requests]);

  // Total count
  const totalAll = (counts.pending || 0) + (counts.approved || 0) + (counts.returned || 0) + (counts.rejected || 0);

  return (
    <div className="w-full space-y-6">

      {/* ── Top Header Actions ── */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          {counts.pending > 0 && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {counts.pending} Pending
            </span>
          )}
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {counts.pending > 0 && (
            <button
              type="button"
              onClick={() => setBulkModal({ open: true, count: pendingRequestsList.length || counts.pending })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-medium shadow-xs transition-all cursor-pointer"
              title="Bulk approve all pending worker applications"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Bulk Approve ({counts.pending})</span>
            </button>
          )}

          <Link
            to="/hr/workers"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
              isDark
                ? "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs"
            }`}
          >
            <HardHat className="w-3.5 h-3.5 opacity-70" />
            <span>Workers</span>
          </Link>
        </div>
      </div>

      {/* ── Status Banner / Notifications ── */}
      {statusMsg.text && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between shadow-xs animate-in fade-in ${
            statusMsg.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMsg.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          <button
            onClick={() => setStatusMsg({ text: "", type: "" })}
            className="p-1 hover:opacity-70 transition-opacity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Interactive KPI Status Cards Above the Table (Filter On Click) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {/* 1. Pending Review */}
        <div
          onClick={() => setStatusFilter(statusFilter === "PENDING_APPROVAL" ? "ALL" : "PENDING_APPROVAL")}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === "PENDING_APPROVAL"
              ? "ring-2 ring-amber-500 border-amber-500 bg-amber-500/15 shadow-md shadow-amber-500/10"
              : isDark
              ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200 shadow-xs hover:border-amber-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Pending Review</span>
            </span>
            {counts.pending > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            )}
          </div>
          <p className="text-2xl font-black text-amber-500 mt-2">{counts.pending}</p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
            <span>Action Required</span>
            <span>{totalAll > 0 ? `${Math.round((counts.pending / totalAll) * 100)}%` : "0%"}</span>
          </div>
        </div>

        {/* 2. Approved */}
        <div
          onClick={() => setStatusFilter(statusFilter === "ACTIVE" ? "ALL" : "ACTIVE")}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === "ACTIVE"
              ? "ring-2 ring-emerald-500 border-emerald-500 bg-emerald-500/15 shadow-md shadow-emerald-500/10"
              : isDark
              ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200 shadow-xs hover:border-emerald-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approved</span>
            </span>
          </div>
          <p className="text-2xl font-black text-emerald-500 mt-2">{counts.approved}</p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
            <span>Active on Site</span>
            <span>{totalAll > 0 ? `${Math.round((counts.approved / totalAll) * 100)}%` : "0%"}</span>
          </div>
        </div>

        {/* 3. Returned for Correction */}
        <div
          onClick={() => setStatusFilter(statusFilter === "RETURNED" ? "ALL" : "RETURNED")}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === "RETURNED"
              ? "ring-2 ring-blue-500 border-blue-500 bg-blue-500/15 shadow-md shadow-blue-500/10"
              : isDark
              ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200 shadow-xs hover:border-blue-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Returned</span>
            </span>
          </div>
          <p className="text-2xl font-black text-blue-500 mt-2">{counts.returned}</p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
            <span>Needs Supervisor Fix</span>
            <span>{totalAll > 0 ? `${Math.round((counts.returned / totalAll) * 100)}%` : "0%"}</span>
          </div>
        </div>

        {/* 4. Rejected */}
        <div
          onClick={() => setStatusFilter(statusFilter === "REJECTED" ? "ALL" : "REJECTED")}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === "REJECTED"
              ? "ring-2 ring-rose-500 border-rose-500 bg-rose-500/15 shadow-md shadow-rose-500/10"
              : isDark
              ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200 shadow-xs hover:border-rose-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" />
              <span>Rejected</span>
            </span>
          </div>
          <p className="text-2xl font-black text-rose-500 mt-2">{counts.rejected}</p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
            <span>Declined Applications</span>
            <span>{totalAll > 0 ? `${Math.round((counts.rejected / totalAll) * 100)}%` : "0%"}</span>
          </div>
        </div>

        {/* 5. Total Processed */}
        <div
          onClick={() => setStatusFilter("ALL")}
          className={`col-span-2 lg:col-span-1 p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === "ALL"
              ? "ring-2 ring-indigo-500 border-indigo-500 bg-indigo-500/15 shadow-md shadow-indigo-500/10"
              : isDark
              ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200 shadow-xs hover:border-indigo-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-500 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>All Requests</span>
            </span>
            <span className="text-[10px] font-mono text-slate-400">Total</span>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{totalAll}</p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
            <span>All Statuses</span>
            <span className="font-bold text-indigo-400">View All</span>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
        isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
      }`}>
        <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by worker name, EMP code, trade or supervisor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-10 pr-8 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                isDark
                  ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500"
                  : "bg-slate-50 border-slate-200 text-slate-900"
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          {/* Project Site Filter */}
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
            }`}
          >
            <option value="ALL">All Project Sites ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
            }`}
          >
            <option value="ALL">All Application Statuses</option>
            <option value="PENDING_APPROVAL">Pending Review</option>
            <option value="ACTIVE">Approved / Active</option>
            <option value="RETURNED">Returned for Revision</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {/* Clear Filter Indicator */}
        {(statusFilter !== "ALL" || projectFilter !== "ALL" || searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter("ALL");
              setProjectFilter("ALL");
              setSearchQuery("");
            }}
            className="flex items-center gap-1 text-xs text-amber-500 hover:text-amber-400 font-bold px-3 py-2 rounded-xl border border-amber-500/20 bg-amber-500/10 shrink-0 self-start sm:self-auto"
          >
            <X className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* ── Main Approvals Table (Professional, Clean, No Weird Effects) ── */}
      <div className={`rounded-2xl border overflow-hidden ${
        isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
              }`}>
                <th className="py-3 px-4">Applicant Worker</th>
                <th className="py-3 px-4">Trade &amp; Crew</th>
                <th className="py-3 px-4">Target Project Site</th>
                <th className="py-3 px-4">Submitted By (Creator)</th>
                <th className="py-3 px-3 text-right">Proposed Rate</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span className="text-xs font-semibold">Loading worker applications...</span>
                  </td>
                </tr>
              ) : sortedRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <ClipboardCheck className="w-10 h-10 mx-auto mb-2 opacity-30 text-amber-500" />
                    <p className="text-sm font-bold text-slate-300">No worker approval requests found</p>
                    <p className="text-xs text-slate-500 mt-1">
                      New worker registrations created by Site Supervisors will appear here for formal HR review.
                    </p>
                  </td>
                </tr>
              ) : (
                sortedRequests.map((r) => {
                  const isPending = ["PENDING_APPROVAL", "PENDING"].includes(r.status);
                  const isReturned = r.status === "RETURNED";
                  const isApproved = ["ACTIVE", "APPROVED"].includes(r.status);
                  const isRejected = r.status === "REJECTED";

                  return (
                    <tr
                      key={r.id}
                      className={`transition-colors ${
                        isPending
                          ? isDark
                            ? "bg-amber-500/[0.04] hover:bg-amber-500/[0.08]"
                            : "bg-amber-50/40 hover:bg-amber-50/70"
                          : isDark
                          ? "hover:bg-slate-800/40"
                          : "hover:bg-slate-50/80"
                      }`}
                    >
                      {/* 1. Worker Identity */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 shadow-xs ${
                            isPending
                              ? "bg-amber-500 text-slate-950"
                              : isApproved
                              ? "bg-emerald-600 text-white"
                              : isReturned
                              ? "bg-blue-600 text-white"
                              : "bg-slate-700 text-white"
                          }`}>
                            {r.fullName ? r.fullName.charAt(0).toUpperCase() : "W"}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[170px]">
                              {r.fullName}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400">
                              {r.employeeCode || "—"} • {r.phone || "No phone"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* 2. Trade & Work Crew */}
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20">
                          {r.trade?.replace(/_/g, " ")}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[130px]">
                          {r.workTeam || "Site Crew"}
                        </p>
                      </td>

                      {/* 3. Target Construction Site */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[160px]" title={r.projectName}>
                            {r.projectName}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1 truncate max-w-[160px]">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{r.projectLocation || "Site Location"}</span>
                        </p>
                      </td>

                      {/* 4. WHO CREATED & SENT WORKER FOR APPROVAL */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                            {r.submittedBy?.name || "Site Supervisor"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-500 dark:text-cyan-400 border border-cyan-500/25">
                            {r.submittedBy?.role?.replace(/_/g, " ") || "SUPERVISOR"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {r.submittedBy?.submittedAt ? new Date(r.submittedBy.submittedAt).toLocaleDateString() : "—"}
                          </span>
                        </div>
                      </td>

                      {/* 5. Proposed Daily Wage */}
                      <td className="py-3 px-3 text-right">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {Number(r.dailyRate || 400).toLocaleString()} ETB
                        </span>
                        <span className="block text-[10px] text-slate-400">per day</span>
                      </td>

                      {/* 6. Status Badge */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isPending
                              ? "bg-amber-500/15 text-amber-500 border border-amber-500/30"
                              : isApproved
                              ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                              : isReturned
                              ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                              : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isPending ? "bg-amber-500" : isApproved ? "bg-emerald-500" : isReturned ? "bg-blue-400" : "bg-rose-400"
                          }`} />
                          {isPending ? "Pending Review" : r.status?.replace(/_/g, " ")}
                        </span>
                      </td>

                      {/* 7. Action Buttons */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPending ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(r)}
                                disabled={processing}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-xs transition-all hover:scale-[1.02] cursor-pointer"
                                title="Approve & Authorize Worker"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActionModal({ open: true, type: "RETURN", request: r });
                                  setActionReason("");
                                }}
                                disabled={processing}
                                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 font-semibold text-xs transition-colors cursor-pointer"
                                title="Return to Supervisor with Revision Note"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Return</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActionModal({ open: true, type: "REJECT", request: r });
                                  setActionReason("");
                                }}
                                disabled={processing}
                                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-semibold text-xs transition-colors cursor-pointer"
                                title="Decline Application"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-400 px-2 py-1">
                              Processed
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedRequest(r)}
                            className={`p-1.5 rounded-lg border text-xs transition-colors ${
                              isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                            title="Inspect Complete Application Dossier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination Footer ── */}
        <div className={`p-4 border-t flex items-center justify-between text-xs ${
          isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-600"
        }`}>
          <div>
            Showing Page <strong className="text-slate-900 dark:text-white">{pagination.page}</strong> of{" "}
            <strong className="text-slate-900 dark:text-white">{pagination.totalPages}</strong> ({pagination.total} total records)
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Previous
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ── MODAL 1: RETURN OR REJECT WITH REASON ── */}
      {actionModal.open && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className={`max-w-md w-full rounded-2xl p-6 border shadow-2xl ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {actionModal.type === "REJECT" ? (
                  <XCircle className="w-5 h-5 text-rose-500" />
                ) : (
                  <RotateCcw className="w-5 h-5 text-blue-500" />
                )}
                <h3 className="text-base font-black">
                  {actionModal.type === "REJECT"
                    ? `Reject Worker: ${actionModal.request?.fullName}`
                    : `Return for Correction: ${actionModal.request?.fullName}`}
                </h3>
              </div>
              <button
                onClick={() => setActionModal({ open: false, type: "", request: null })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 mb-4">
              {actionModal.type === "REJECT"
                ? "State the reason for rejecting this worker application. This decision is permanent and logged in the audit history."
                : "Provide feedback explaining what information or documents the Site Supervisor must rectify."}
            </p>

            {/* Quick Reasons Chips */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {[
                "Missing National ID / Kebele Verification",
                "Daily Wage exceeds site budget allocation",
                "Trade classification mismatch for site requirements",
                "Duplicate worker registration detected",
              ].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setActionReason(reason)}
                  className={`text-[10px] font-semibold px-2 py-1 rounded-md border transition-all ${
                    actionReason === reason
                      ? "bg-amber-500/20 border-amber-500 text-amber-500 dark:text-amber-300"
                      : isDark
                      ? "bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              required
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="Enter detailed feedback or instruction..."
              className={`w-full p-3 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 mb-4 ${
                isDark ? "bg-slate-900 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
              }`}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActionModal({ open: false, type: "", request: null })}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRejectOrReturn}
                disabled={processing || !actionReason.trim()}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md text-white ${
                  actionModal.type === "REJECT"
                    ? "bg-rose-600 hover:bg-rose-500"
                    : "bg-blue-600 hover:bg-blue-500"
                } disabled:opacity-50`}
              >
                {processing ? "Recording..." : actionModal.type === "REJECT" ? "Confirm Rejection" : "Return to Supervisor"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: BULK APPROVE CONFIRMATION ── */}
      {bulkModal.open && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className={`max-w-md w-full rounded-2xl p-6 border shadow-2xl ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                <CheckCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black">Bulk Approve Worker Applications</h3>
                <p className="text-xs text-slate-400">Batch Onboarding Authorization</p>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 my-4 leading-relaxed">
              Are you sure you want to approve all <strong>{pendingRequestsList.length}</strong> pending worker applications?
              All approved workers will be authorized and activated on their respective construction project sites immediately.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBulkModal({ open: false, count: 0 })}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkApprove}
                disabled={bulkProcessing}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20"
              >
                {bulkProcessing ? "Authorizing..." : `Confirm & Approve All (${pendingRequestsList.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: INSPECT WORKER & SUBMITTER DETAILS ── */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className={`max-w-lg w-full rounded-2xl p-6 border shadow-2xl relative ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <button
              onClick={() => setSelectedRequest(null)}
              className="absolute right-5 top-5 p-1 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header Identity */}
            <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-slate-950 font-black text-xl flex items-center justify-center shadow-md">
                {selectedRequest.fullName?.charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 className="text-lg font-black">{selectedRequest.fullName}</h3>
                <p className="text-xs font-mono text-emerald-500">
                  {selectedRequest.employeeCode || "No Code"} • {selectedRequest.trade?.replace(/_/g, " ")}
                </p>
              </div>
            </div>

            {/* Profile Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs mb-5">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Project Site</span>
                <span className="font-bold mt-0.5 block">{selectedRequest.projectName}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Site Location</span>
                <span className="font-bold mt-0.5 block">{selectedRequest.projectLocation || "Main Site"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Phone Number</span>
                <span className="font-bold mt-0.5 block">{selectedRequest.phone || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Proposed Daily Wage</span>
                <span className="font-bold text-amber-500 mt-0.5 block">{selectedRequest.dailyRate} ETB/day</span>
              </div>

              {/* Creator & Submitter Box (Full Width) */}
              <div className={`col-span-2 p-3 rounded-xl border ${isDark ? "bg-amber-500/10 border-amber-500/25" : "bg-amber-50/70 border-amber-200"}`}>
                <span className="text-amber-600 dark:text-amber-400 block text-[10px] uppercase font-bold">
                  Created &amp; Submitted For Approval By
                </span>
                <div className="flex items-center justify-between mt-1">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-amber-500 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {selectedRequest.submittedBy?.name || "Site Supervisor"}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Role: {selectedRequest.submittedBy?.role || "Site Supervisor"}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {selectedRequest.submittedBy?.submittedAt
                      ? new Date(selectedRequest.submittedBy.submittedAt).toLocaleString()
                      : "—"}
                  </span>
                </div>
                {selectedRequest.submittedBy?.notes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-amber-500/20 italic">
                    "{selectedRequest.submittedBy.notes}"
                  </p>
                )}
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">National ID / Kebele</span>
                <span className="font-bold mt-0.5 block">{selectedRequest.nationalId || "Not Provided"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Emergency Contact</span>
                <span className="font-bold mt-0.5 block">
                  {selectedRequest.emergencyContactName || "N/A"}{" "}
                  {selectedRequest.emergencyContactPhone ? `(${selectedRequest.emergencyContactPhone})` : ""}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
