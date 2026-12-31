import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const RESOURCE_TYPES = [
  { key: "MATERIAL", label: "Material", icon: Package },
  { key: "EQUIPMENT", label: "Equipment", icon: Truck },
  { key: "WORKFORCE", label: "Workforce", icon: Users },
];

const TYPE_STYLES = {
  MATERIAL: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  EQUIPMENT: "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-900",
  WORKFORCE: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
};

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
};

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const optionsForType = (options, type) => {
  if (!options) return [];
  if (type === "MATERIAL") return options.materials || [];
  if (type === "WORKFORCE") return options.workforce || [];
  return options.equipment || [];
};

export default function ResourceRequestsPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const requestedActivityParam = searchParams.get("activityId") || "";

  const [activities, setActivities] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Request builder state
  const [selectedActivityId, setSelectedActivityId] = useState("");
  const [options, setOptions] = useState(null);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [type, setType] = useState("MATERIAL");
  const [resourceId, setResourceId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [rows, setRows] = useState([]);
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // List filters
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
    isDark
      ? "bg-slate-900/70 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
  }`;

  const loadAll = useCallback(async ({ force = false } = {}) => {
    setError("");
    const [actRes, reqRes] = await Promise.all([
      siteEngineerService.getScheduleActivities({}, { force }),
      siteEngineerService.getAllResourceRequests({}, { force }),
    ]);

    if (actRes.success) {
      const list = (actRes.data || []).filter((a) => !["COMPLETED", "CANCELLED"].includes(a.status));
      setActivities(list);
      setSelectedActivityId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        if (requestedActivityParam && list.some((a) => a.id === requestedActivityParam)) return requestedActivityParam;
        return list[0]?.id || "";
      });
    }
    if (reqRes.success) {
      setRequests(reqRes.data || []);
    } else {
      setError(reqRes.error || "Unable to load resource requests.");
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedActivityId) {
      setOptions(null);
      return;
    }
    let active = true;
    setOptionsLoading(true);
    setOptionsError("");
    setRows([]);
    siteEngineerService.getActivityResourceOptions(selectedActivityId).then((res) => {
      if (!active) return;
      if (res.success) {
        setOptions(res.data);
        const initialList = optionsForType(res.data, type);
        setResourceId(initialList[0]?.resourceId || "");
      } else {
        setOptions(null);
        setOptionsError(res.error || "Unable to load resources for this activity.");
      }
      setOptionsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [selectedActivityId]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const currentOptions = useMemo(() => optionsForType(options, type), [options, type]);
  const selectedResource = currentOptions.find((item) => item.resourceId === resourceId) || null;

  const switchType = (nextType) => {
    setType(nextType);
    const nextList = optionsForType(options, nextType);
    setResourceId(nextList[0]?.resourceId || "");
    setQuantity(nextType === "EQUIPMENT" ? "1" : "");
    setFormError("");
  };

  const addItem = () => {
    setFormError("");
    if (!selectedResource) return setFormError("Select a resource to add.");
    const val = Number(quantity);
    if (!Number.isFinite(val) || val <= 0) return setFormError("Enter a quantity greater than zero.");
    if (type === "EQUIPMENT" && !Number.isInteger(val)) {
      return setFormError("Equipment quantity must be 1 unit.");
    }
    if (type === "EQUIPMENT" && val !== 1) {
      return setFormError("Each equipment line is 1 unit.");
    }
    if (type === "WORKFORCE" && !Number.isInteger(val)) {
      return setFormError("Workforce quantity must be a whole number of workers.");
    }
    if (selectedResource.availableQuantity > 0 && val > selectedResource.availableQuantity) {
      return setFormError(`Only ${formatQty(selectedResource.availableQuantity)} ${selectedResource.unit} available.`);
    }
    if (rows.some((r) => r.type === type && r.resourceId === selectedResource.resourceId)) {
      return setFormError("This resource is already added to your request.");
    }
    setRows((prev) => [
      ...prev,
      {
        type,
        resourceId: selectedResource.resourceId,
        resourceName: selectedResource.resourceName,
        unit: selectedResource.unit,
        quantity: val,
      },
    ]);
    setQuantity(type === "EQUIPMENT" ? "1" : "");
  };

  const submitRequest = async (event) => {
    event.preventDefault();
    setFormError("");
    if (!selectedActivityId) return setFormError("Select an activity first.");
    if (rows.length === 0) return setFormError("Add at least one material, equipment, or workforce item.");
    if (reason.trim().length < 3) return setFormError("Enter a short reason (at least 3 characters).");

    setSubmitting(true);
    const res = await siteEngineerService.createActivityResourceRequest(selectedActivityId, {
      items: rows.map((r) => ({ type: r.type, resourceId: r.resourceId, quantity: r.quantity })),
      reason: reason.trim(),
    });
    setSubmitting(false);

    if (res.success) {
      setRows([]);
      setReason("");
      setToast("Resource request submitted to Project Manager.");
      loadAll({ force: true });
    } else {
      setFormError(res.error || "Unable to submit resource request.");
    }
  };

  const summary = useMemo(() => {
    const pending = requests.filter((r) => r.status === "PENDING").length;
    const approved = requests.filter((r) => ["APPROVED", "PARTIALLY_APPROVED"].includes(r.status)).length;
    const rejected = requests.filter((r) => r.status === "REJECTED").length;
    return { total: requests.length, pending, approved, rejected };
  }, [requests]);

  const visibleRequests = useMemo(
    () =>
      requests.filter((req) => {
        if (statusFilter !== "ALL" && req.status !== statusFilter) return false;
        if (typeFilter !== "ALL" && !(req.items || []).some((i) => i.type === typeFilter)) return false;
        return true;
      }),
    [requests, statusFilter, typeFilter]
  );

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems: pagedRequests,
  } = usePagination(visibleRequests, {
    initialPageSize: 5,
    resetKey: `${statusFilter}|${typeFilter}`,
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[80]">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">Resource Requests</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Select an activity to request additional materials, equipment, and workforce from the Project Manager.
          </p>
        </div>
        <button
          onClick={() => {
            setRefreshing(true);
            loadAll({ force: true });
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
            isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {loading ? (
        <PageLoadingSkeleton
          isDark={isDark}
          kpiLabels={["Total Requests", "Pending PM Review", "Approved / Partial", "Rejected"]}
          message="Loading activities & resource requests..."
        />
      ) : (
        <>
          <KpiGrid>
            <KpiCard
              icon={ClipboardList}
              label="Total Requests"
              value={summary.total}
              hint="Submitted requests"
              tone="blue"
            />
            <KpiCard
              icon={Clock}
              label="Pending PM Review"
              value={summary.pending}
              hint="Awaiting decision"
              tone="amber"
            />
            <KpiCard
              icon={CheckCircle2}
              label="Approved / Partial"
              value={summary.approved}
              hint="Routed to HR and Procurement"
              tone="emerald"
            />
            <KpiCard
              icon={AlertTriangle}
              label="Rejected"
              value={summary.rejected}
              hint="Declined requests"
              tone="rose"
            />
          </KpiGrid>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {/* New Request Builder */}
          <form
            onSubmit={submitRequest}
            className={`rounded-2xl border p-5 space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-500" />
                <h2 className="text-sm font-black">New Resource Request</h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                Approved materials &amp; equipment route to Procurement · Workforce routes to HR
              </span>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1">
                1. Select Activity
              </label>
              <select
                value={selectedActivityId}
                onChange={(e) => setSelectedActivityId(e.target.value)}
                className={inputClass}
              >
                {activities.length === 0 ? (
                  <option value="">No active activities assigned</option>
                ) : (
                  activities.map((act) => (
                    <option key={act.id} value={act.id}>
                      {act.project?.projectCode ? `${act.project.projectCode} · ` : ""}
                      {act.project?.projectName ? `${act.project.projectName} — ` : ""}
                      {act.title} ({act.status})
                    </option>
                  ))
                )}
              </select>
            </div>

            {optionsLoading ? (
              <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> Loading available materials, equipment, and workforce...
              </div>
            ) : optionsError ? (
              <p className="text-xs font-semibold text-rose-500">{optionsError}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {RESOURCE_TYPES.map((t) => {
                    const Icon = t.icon;
                    const active = type === t.key;
                    const count = optionsForType(options, t.key).length;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => switchType(t.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/25"
                            : isDark
                            ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {t.label}
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? "bg-white/20" : "bg-slate-200/70 dark:bg-slate-800"}`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-7">
                    <label className="block text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1">
                      2. Select {type.toLowerCase()}
                    </label>
                    <select
                      value={resourceId}
                      onChange={(e) => setResourceId(e.target.value)}
                      className={inputClass}
                      disabled={currentOptions.length === 0}
                    >
                      {currentOptions.length === 0 ? (
                        <option value="">No {type.toLowerCase()} options available</option>
                      ) : (
                        currentOptions.map((opt) => (
                          <option key={opt.resourceId} value={opt.resourceId}>
                            {opt.resourceName} ({formatQty(opt.availableQuantity)} {opt.unit} available)
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1">
                      Quantity {selectedResource?.unit ? `(${selectedResource.unit})` : ""}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step={type === "MATERIAL" ? "0.01" : "1"}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder={type === "EQUIPMENT" ? "1" : "Enter qty"}
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={addItem}
                      disabled={!selectedResource}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </div>
              </>
            )}

            {rows.length > 0 && (
              <div className={`rounded-xl border divide-y ${isDark ? "border-slate-800 divide-slate-800 bg-slate-900/40" : "border-slate-200 divide-slate-200 bg-slate-50/70"}`}>
                {rows.map((row, idx) => (
                  <div key={`${row.type}-${row.resourceId}`} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${TYPE_STYLES[row.type]}`}>
                        {row.type}
                      </span>
                      <span className="font-bold truncate">{row.resourceName}</span>
                      <span className="text-slate-500">
                        {formatQty(row.quantity)} {row.unit}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-9">
                <label className="block text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1">
                  3. Reason / Justification
                </label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why additional materials, equipment, or workers are needed..."
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={submitting || rows.length === 0}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Submit Request
                </button>
              </div>
            </div>

            {formError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{formError}</p>}
          </form>

          {/* Submitted Requests List */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
            <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-blue-500" />
                <h2 className="text-sm font-black">My Submitted Resource Requests</h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {["ALL", "PENDING", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"].map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                      statusFilter === status
                        ? "bg-blue-600 text-white"
                        : isDark
                        ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {status.replaceAll("_", " ")}
                  </button>
                ))}
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                    isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <option value="ALL">All types</option>
                  <option value="MATERIAL">Material</option>
                  <option value="EQUIPMENT">Equipment</option>
                  <option value="WORKFORCE">Workforce</option>
                </select>
              </div>
            </div>

            {visibleRequests.length === 0 ? (
              <div className="p-10 text-center text-xs font-semibold text-slate-500">
                No resource requests match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {pagedRequests.map((req) => (
                  <div key={req.id} className="p-4 sm:p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-100">
                          {req.requestNumber}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLES[req.status] || ""}`}>
                          {req.status.replaceAll("_", " ")}
                        </span>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {req.projectName} · {req.activityTitle}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : ""}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">{req.reason}</p>

                    <div className="flex flex-wrap gap-2">
                      {(req.items || []).map((item) => (
                        <div
                          key={item.id}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center gap-1.5 ${
                            isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${TYPE_STYLES[item.type] || ""}`}>
                            {item.type}
                          </span>
                          <span className="font-bold">{item.resourceName}</span>
                          <span className="text-slate-500">
                            {formatQty(item.requestedQuantity)} {item.unit}
                          </span>
                          {item.approvedQuantity !== null && (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              → {formatQty(item.approvedQuantity)} {item.unit} approved
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {req.reviewNotes && (
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        PM Note: {req.reviewNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {visibleRequests.length > 0 && (
              <div className="px-4 border-t border-slate-200/70 dark:border-slate-800">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  totalItems={visibleRequests.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  itemLabel="resource requests"
                  isDark={isDark}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
