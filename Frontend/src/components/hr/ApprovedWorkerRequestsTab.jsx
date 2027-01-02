import { useEffect, useState, useMemo } from "react";
import {
  CheckCircle2, AlertCircle, RefreshCw, Eye, UserPlus, History, Search, X, Building2,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { workerRequestApi } from "../../services/workerRequestApi.js";

const STATUS_BADGES = {
  APPROVED: { label: "Pending Assignment", cls: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
  PARTIALLY_APPROVED: { label: "Pending Assignment", cls: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
  PARTIALLY_FULFILLED: { label: "Partially Fulfilled", cls: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" },
  FULFILLED: { label: "Fulfilled", cls: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30" },
};

export default function ApprovedWorkerRequestsTab({ onWorkersAssigned }) {
  const { isDark } = useTheme();
  const [summary, setSummary] = useState({
    totalApprovedRequests: 0,
    pendingAssignment: 0,
    partiallyAssigned: 0,
    fullyFulfilled: 0,
    overdueRequests: 0,
  });
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ text: "", type: "" });

  const [viewingReq, setViewingReq] = useState(null);
  const [assignModalReq, setAssignModalReq] = useState(null);
  const [eligibleWorkers, setEligibleWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);

  // Batch Assignment state: { [workerRequestItemId]: string[] }
  const [selectedByItem, setSelectedByItem] = useState({});
  const [activeItemId, setActiveItemId] = useState("");
  const [workerSearch, setWorkerSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tradeFilter, setTradeFilter] = useState("");
  const [deployMeta, setDeployMeta] = useState({
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    workTeam: "Main Site Crew",
    workShift: "DAY",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadApproved = async () => {
    setLoading(true);
    const res = await workerRequestApi.getHrApprovedRequests();
    if (res.success && res.data) {
      setSummary(res.data.summary || {});
      setRequests(Array.isArray(res.data.requests) ? res.data.requests : []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadApproved();
  }, []);

  const openAssignModal = async (req) => {
    setAssignModalReq(req);
    setSelectedByItem({});
    setWorkerSearch("");
    setCategoryFilter("");
    setTradeFilter("");
    const firstPendingItem = (req.items || []).find((i) => i.remainingQuantity > 0) || req.items?.[0];
    setActiveItemId(firstPendingItem?.id || "");
    setDeployMeta({
      startDate: req.requiredStartDate
        ? new Date(req.requiredStartDate).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      endDate: req.expectedEndDate ? new Date(req.expectedEndDate).toISOString().split("T")[0] : "",
      workTeam: firstPendingItem?.workTeam || "Main Site Crew",
      workShift: firstPendingItem?.workShift || "DAY",
      notes: "",
    });
    setLoadingWorkers(true);
    const res = await workerRequestApi.getEligibleWorkers(req.id);
    if (res.success) {
      setEligibleWorkers(Array.isArray(res.data) ? res.data : []);
    } else {
      setEligibleWorkers([]);
    }
    setLoadingWorkers(false);
  };

  const activeItem = useMemo(
    () => (assignModalReq?.items || []).find((i) => i.id === activeItemId) || null,
    [assignModalReq, activeItemId]
  );

  const allSelectedIds = useMemo(() => {
    const set = new Set();
    Object.values(selectedByItem).forEach((arr) => (arr || []).forEach((id) => set.add(id)));
    return Array.from(set);
  }, [selectedByItem]);

  const filteredWorkers = useMemo(() => {
    const q = workerSearch.trim().toLowerCase();
    return eligibleWorkers.filter((w) => {
      if (categoryFilter && w.workerCategory !== categoryFilter) return false;
      if (tradeFilter && w.trade !== tradeFilter) return false;
      if (activeItem && !categoryFilter && !tradeFilter) {
        // Show matching trade first, or all eligible workers for the request
        const matchesActive = w.trade === activeItem.trade;
        if (!matchesActive) return false;
      }
      if (!q) return true;
      return (
        (w.fullName || "").toLowerCase().includes(q) ||
        (w.employeeCode || "").toLowerCase().includes(q) ||
        (w.trade || "").toLowerCase().includes(q)
      );
    });
  }, [eligibleWorkers, workerSearch, categoryFilter, tradeFilter, activeItem]);

  const toggleWorkerForActiveItem = (workerId) => {
    if (!activeItem) return;
    setSelectedByItem((prev) => {
      const current = prev[activeItem.id] || [];
      if (current.includes(workerId)) {
        return { ...prev, [activeItem.id]: current.filter((id) => id !== workerId) };
      }
      // Prevent selecting worker already selected under another item
      const usedElsewhere = Object.entries(prev).some(
        ([k, arr]) => k !== activeItem.id && (arr || []).includes(workerId)
      );
      if (usedElsewhere) return prev;
      if (current.length >= activeItem.remainingQuantity) {
        setFeedback({
          text: `Limit reached: only ${activeItem.remainingQuantity} approved slot(s) remaining for ${activeItem.trade}.`,
          type: "error",
        });
        return prev;
      }
      return { ...prev, [activeItem.id]: [...current, workerId] };
    });
  };

  const selectAllForActiveItem = () => {
    if (!activeItem) return;
    setSelectedByItem((prev) => {
      const usedElsewhere = new Set(
        Object.entries(prev)
          .filter(([k]) => k !== activeItem.id)
          .flatMap(([, arr]) => arr || [])
      );
      const candidates = filteredWorkers
        .map((w) => w.id)
        .filter((id) => !usedElsewhere.has(id))
        .slice(0, activeItem.remainingQuantity);
      return { ...prev, [activeItem.id]: candidates };
    });
  };

  const deselectAllForActiveItem = () => {
    if (!activeItem) return;
    setSelectedByItem((prev) => ({ ...prev, [activeItem.id]: [] }));
  };

  const handleAssignSelected = async (e) => {
    e.preventDefault();
    if (!assignModalReq || allSelectedIds.length === 0) return;
    setSubmitting(true);
    setFeedback({ text: "", type: "" });
    try {
      const assignments = Object.entries(selectedByItem)
        .filter(([, ids]) => Array.isArray(ids) && ids.length > 0)
        .map(([workerRequestItemId, employeeIds]) => ({ workerRequestItemId, employeeIds }));

      const res = await workerRequestApi.assignWorkers(assignModalReq.id, {
        assignments,
        ...deployMeta,
      });

      if (res.success) {
        setFeedback({
          text: `${res.data?.assignedCount || allSelectedIds.length} worker(s) assigned to ${assignModalReq.project?.projectName} (${assignModalReq.requestNumber}).`,
          type: "success",
        });
        setAssignModalReq(null);
        await loadApproved();
        onWorkersAssigned?.();
      } else {
        setFeedback({ text: res.error || "Failed to assign workers.", type: "error" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cardCls = `p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`;

  return (
    <div className="space-y-5">
      {feedback.text && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.type === "error"
              ? "bg-rose-500/10 border-rose-500/30 text-rose-500"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback({ text: "", type: "" })}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Dashboard Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className={cardCls}>
          <span className="text-[10px] font-bold uppercase text-slate-400">Total Approved</span>
          <p className="text-2xl font-black mt-1">{summary.totalApprovedRequests || 0}</p>
        </div>
        <div className={cardCls}>
          <span className="text-[10px] font-bold uppercase text-amber-500">Pending Assignment</span>
          <p className="text-2xl font-black mt-1 text-amber-500">{summary.pendingAssignment || 0}</p>
        </div>
        <div className={cardCls}>
          <span className="text-[10px] font-bold uppercase text-indigo-400">Partially Assigned</span>
          <p className="text-2xl font-black mt-1 text-indigo-400">{summary.partiallyAssigned || 0}</p>
        </div>
        <div className={cardCls}>
          <span className="text-[10px] font-bold uppercase text-emerald-500">Fully Fulfilled</span>
          <p className="text-2xl font-black mt-1 text-emerald-500">{summary.fullyFulfilled || 0}</p>
        </div>
        <div className={cardCls}>
          <span className="text-[10px] font-bold uppercase text-rose-500">Overdue Requests</span>
          <p className="text-2xl font-black mt-1 text-rose-500">{summary.overdueRequests || 0}</p>
        </div>
      </div>

      {/* Approved Requests Table */}
      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black">Approved Worker Requests</h3>
            <p className="text-[11px] text-slate-400">Only requests approved by Project Managers appear here for HR worker assignment</p>
          </div>
          <button
            type="button"
            onClick={loadApproved}
            className={`p-2 rounded-xl border ${isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-600"}`}
            title="Refresh approved requests"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[780px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Site Engineer</th>
                <th className="py-3 px-3 text-right">Approved</th>
                <th className="py-3 px-3 text-right">Assigned</th>
                <th className="py-3 px-3 text-right">Remaining</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
              {loading ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-400">Loading approved worker requests...</td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-400">No approved worker requests waiting for assignment.</td></tr>
              ) : (
                requests.map((r) => {
                  const badge = STATUS_BADGES[r.status] || STATUS_BADGES.APPROVED;
                  return (
                    <tr key={r.id} className={isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50"}>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold">{r.requestNumber}</div>
                        {r.description && (
                          <div className="text-[10px] text-slate-400 font-medium truncate max-w-[200px]" title={r.description}>
                            {r.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold whitespace-nowrap">{r.project?.projectName}</td>
                      <td className="py-3 px-4 whitespace-nowrap">{r.siteEngineer?.fullName}</td>
                      <td className="py-3 px-3 text-right font-bold">{r.totalApproved}</td>
                      <td className="py-3 px-3 text-right font-bold text-teal-500">{r.totalAssigned}</td>
                      <td className="py-3 px-3 text-right font-bold text-amber-500">{r.totalRemaining}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingReq(r)}
                            className="p-1.5 rounded-lg border border-slate-500/20 hover:bg-slate-500/10"
                            title="View Details & History"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {r.totalRemaining > 0 && (
                            <button
                              type="button"
                              onClick={() => openAssignModal(r)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs"
                            >
                              <UserPlus className="w-3.5 h-3.5" /> Assign Workers
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Request Details Modal */}
      {viewingReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="p-5 border-b border-slate-700/40 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Approved Request {viewingReq.requestNumber}</h3>
                <p className="text-xs text-slate-400">{viewingReq.project?.projectName} · {viewingReq.siteEngineer?.fullName}</p>
              </div>
              <button onClick={() => setViewingReq(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-700/40 text-[10px] text-slate-400 uppercase">
                    <th className="py-2">Category</th>
                    <th className="py-2">Trade</th>
                    <th className="py-2 text-right">Requested</th>
                    <th className="py-2 text-right">Approved</th>
                    <th className="py-2 text-right">Assigned</th>
                    <th className="py-2 text-right">Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/30">
                  {viewingReq.items?.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2">{it.workerCategory}</td>
                      <td className="py-2 font-bold">{it.trade}</td>
                      <td className="py-2 text-right">{it.requestedQuantity}</td>
                      <td className="py-2 text-right text-emerald-500 font-bold">{it.approvedQuantity}</td>
                      <td className="py-2 text-right text-teal-500 font-bold">{it.assignedQuantity}</td>
                      <td className="py-2 text-right text-amber-500 font-bold">{it.remainingQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {viewingReq.items?.some((it) => it.assignments?.length > 0) && (
                <div>
                  <h4 className="text-[10px] font-bold uppercase text-slate-400 mb-2 flex items-center gap-1">
                    <History className="w-3.5 h-3.5" /> Assignment History
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingReq.items.flatMap((it) => it.assignments || []).map((a) => (
                      <span key={a.id} className="px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 font-semibold">
                        {a.employee?.fullName} ({a.employee?.employeeCode}) · {a.jobRole}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Batch Assign Workers Modal */}
      {assignModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="p-5 border-b border-slate-700/40 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Assign Workers — {assignModalReq.requestNumber}</h3>
                <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <Building2 className="w-3.5 h-3.5 text-teal-500" />
                  <span>
                    {assignModalReq.project?.projectName} ({assignModalReq.project?.projectCode}) · {assignModalReq.project?.location || "Site"} · Requested by {assignModalReq.siteEngineer?.fullName}
                  </span>
                </p>
              </div>
              <button onClick={() => setAssignModalReq(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleAssignSelected} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Approved Trade Slots */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2">
                  Select Approved Trade Slot to Fulfill
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {assignModalReq.items?.filter((i) => i.remainingQuantity > 0).map((it) => {
                    const selectedCount = (selectedByItem[it.id] || []).length;
                    const isActive = it.id === activeItemId;
                    return (
                      <button
                        type="button"
                        key={it.id}
                        onClick={() => setActiveItemId(it.id)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                          isActive
                            ? "border-teal-500 bg-teal-500/10"
                            : isDark
                            ? "border-slate-800 bg-slate-900/40 hover:bg-slate-800"
                            : "border-slate-200 bg-slate-50 hover:bg-white"
                        }`}
                      >
                        <div>
                          <p className="font-bold">{it.trade}</p>
                          <p className="text-[10px] text-slate-400">{it.workerCategory} · Remaining: {it.remainingQuantity}</p>
                        </div>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400">
                          {selectedCount} / {it.remainingQuantity}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Eligible Workers Multi-Select */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Available Matching Workers ({filteredWorkers.length} available · {allSelectedIds.length} total selected)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllForActiveItem}
                      className="px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 font-bold text-[11px]"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={deselectAllForActiveItem}
                      className="px-2.5 py-1 rounded-lg border border-slate-600/30 font-bold text-[11px] text-slate-400"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={workerSearch}
                      onChange={(e) => setWorkerSearch(e.target.value)}
                      placeholder="Search name, code, trade..."
                      className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                  >
                    <option value="">All Categories</option>
                    <option value="DAILY_LABORER">Daily Laborer</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="PERMANENT">Permanent</option>
                  </select>
                  <select
                    value={tradeFilter}
                    onChange={(e) => setTradeFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                  >
                    <option value="">Match Selected Trade ({activeItem?.trade || "All"})</option>
                    {[...new Set(eligibleWorkers.map((w) => w.trade))].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className={`rounded-xl border max-h-48 overflow-y-auto divide-y ${isDark ? "border-slate-800 bg-slate-900/40 divide-slate-800/70" : "border-slate-200 bg-slate-50 divide-slate-200"}`}>
                  {loadingWorkers ? (
                    <div className="p-4 text-center text-slate-400">Loading eligible workers...</div>
                  ) : filteredWorkers.length === 0 ? (
                    <div className="p-4 text-center text-slate-400">No matching available unassigned workers found.</div>
                  ) : (
                    filteredWorkers.map((w) => {
                      const checked = (selectedByItem[activeItemId] || []).includes(w.id);
                      return (
                        <label
                          key={w.id}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2 cursor-pointer ${checked ? "bg-teal-500/15" : ""}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleWorkerForActiveItem(w.id)}
                              className="w-4 h-4 rounded text-teal-600"
                            />
                            <div>
                              <span className="font-bold">{w.fullName}</span>{" "}
                              <span className="font-mono text-slate-400">({w.employeeCode})</span>
                              {w.phone && <span className="text-slate-400 ml-2">· {w.phone}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-500/10 text-[10px] font-semibold">{w.trade}</span>
                            <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 text-[10px] font-bold">{w.workerCategory}</span>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Assignment Info */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={deployMeta.startDate}
                    onChange={(e) => setDeployMeta({ ...deployMeta, startDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">Expected End Date</label>
                  <input
                    type="date"
                    value={deployMeta.endDate}
                    onChange={(e) => setDeployMeta({ ...deployMeta, endDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">Work Team / Crew</label>
                  <input
                    type="text"
                    value={deployMeta.workTeam}
                    onChange={(e) => setDeployMeta({ ...deployMeta, workTeam: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">Work Shift</label>
                  <select
                    value={deployMeta.workShift}
                    onChange={(e) => setDeployMeta({ ...deployMeta, workShift: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                  >
                    <option value="DAY">Day</option>
                    <option value="NIGHT">Night</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-1">Deployment Notes</label>
                <input
                  type="text"
                  value={deployMeta.notes}
                  onChange={(e) => setDeployMeta({ ...deployMeta, notes: e.target.value })}
                  placeholder="Optional deployment remarks..."
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
              </div>

              <div className="pt-3 border-t border-slate-700/40 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalReq(null)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold ${isDark ? "border-slate-700 text-slate-300" : "border-slate-200 text-slate-600"}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || allSelectedIds.length === 0}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-md shadow-teal-600/25 disabled:opacity-50"
                >
                  {submitting ? "Assigning..." : `Assign Selected Workers (${allSelectedIds.length})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
