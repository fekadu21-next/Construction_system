import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Inbox,
  Layers,
  Loader2,
  Package,
  RefreshCw,
  Search,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const TYPE_STYLES = {
  MATERIAL: {
    label: "Material",
    route: "Procurement Officer",
    icon: Package,
    bg: "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  },
  WORKFORCE: {
    label: "Workforce",
    route: "HR",
    icon: Users,
    bg: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  },
  EQUIPMENT: {
    label: "Equipment",
    route: "Procurement Officer",
    icon: Truck,
    bg: "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  },
};

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
};

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

function getRoutingDestinations(items = []) {
  const hasProcurement = items.some((item) => item.type === "MATERIAL" || item.type === "EQUIPMENT");
  const hasHr = items.some((item) => item.type === "WORKFORCE");
  const targets = [];
  if (hasProcurement) targets.push({ key: "PROCUREMENT", label: "Procurement Officer" });
  if (hasHr) targets.push({ key: "HR", label: "HR" });
  return targets;
}

function RequestStatusBadge({ status }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
        STATUS_STYLES[status] ||
        "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
      }`}
    >
      {String(status || "").replaceAll("_", " ")}
    </span>
  );
}

function RoutingBadges({ items = [] }) {
  const targets = getRoutingDestinations(items);
  if (targets.length === 0) return <span className="text-[11px] text-slate-400">â€”</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {targets.map((target) => (
        <span
          key={target.key}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
            target.key === "HR"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900"
              : "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900"
          }`}
        >
          <ArrowRight className="w-2.5 h-2.5" />
          {target.label}
        </span>
      ))}
    </div>
  );
}

function ReviewFormModal({ isDark, request, busy, error, onClose, onSave }) {
  const isPending = request.status === "PENDING";
  const [decision, setDecision] = useState(isPending ? "APPROVED" : null);
  const [reviewNotes, setReviewNotes] = useState(request.reviewNotes || "");
  const [localError, setLocalError] = useState("");
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries((request.items || []).map((item) => [item.id, String(item.requestedQuantity)]))
  );

  const routingTargets = useMemo(() => getRoutingDestinations(request.items || []), [request.items]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!isPending) {
      onClose();
      return;
    }
    setLocalError("");

    if (!decision) {
      setLocalError("Choose Approve or Reject.");
      return;
    }

    const note = reviewNotes.trim();
    if (decision === "REJECTED") {
      if (note.length < 3) {
        setLocalError("Enter a rejection reason (at least 3 characters).");
        return;
      }
      await onSave({ decision: "REJECTED", reviewNotes: note });
      return;
    }

    const itemsPayload = [];
    for (const item of request.items || []) {
      const val = Number(quantities[item.id]);
      if (!Number.isFinite(val) || val < 0) {
        setLocalError(`Approved quantity for "${item.resourceName}" cannot be negative.`);
        return;
      }
      if (val > Number(item.requestedQuantity)) {
        setLocalError(`Approved quantity for "${item.resourceName}" cannot exceed ${formatQty(item.requestedQuantity)} ${item.unit}.`);
        return;
      }
      if (["WORKFORCE", "EQUIPMENT"].includes(item.type) && !Number.isInteger(val)) {
        setLocalError(`Approved quantity for "${item.resourceName}" must be a whole number.`);
        return;
      }
      itemsPayload.push({ id: item.id, approvedQuantity: val });
    }

    if (itemsPayload.every((entry) => entry.approvedQuantity <= 0)) {
      setLocalError("Approve at least one item with quantity > 0, or reject the request.");
      return;
    }

    await onSave({
      decision: "APPROVED",
      reviewNotes: note || undefined,
      items: itemsPayload,
    });
  };

  const displayError = localError || error;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <form
        onSubmit={handleSave}
        className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-black">
                {isPending ? "Review Resource Request" : "Resource Request Details"}
              </h2>
              <RequestStatusBadge status={request.status} />
            </div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
              {request.requestNumber} Â· {request.projectName} Â· {request.activityTitle || "Activity"}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Requested by <span className="font-bold text-slate-600 dark:text-slate-300">{request.requestedByName || "Site Engineer"}</span>
              {request.createdAt ? ` on ${new Date(request.createdAt).toLocaleString()}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 mt-4">
          {/* Reason */}
          <div className={`rounded-xl border p-3 ${isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Site Engineer Justification</p>
            <p className="text-xs font-semibold mt-1 text-slate-700 dark:text-slate-200">{request.reason || "â€”"}</p>
          </div>

          {/* Routing destination banner */}
          <div className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${isDark ? "bg-teal-950/20 border-teal-900/50" : "bg-teal-50/70 border-teal-200"}`}>
            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">
              {isPending ? "On approval, items route automatically to:" : "Routing destination:"}
            </span>
            <RoutingBadges items={request.items} />
          </div>

          {/* Requested items */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">
              Requested Items ({(request.items || []).length})
            </p>
            <div className={`rounded-xl border divide-y ${isDark ? "border-slate-800 divide-slate-800" : "border-slate-200 divide-slate-200"}`}>
              {(request.items || []).map((item) => {
                const style = TYPE_STYLES[item.type] || { label: item.type, route: "â€”", icon: Layers, bg: "" };
                const Icon = style.icon;
                return (
                  <div key={item.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${style.bg}`}>
                          <Icon className="w-3 h-3" />
                          {style.label}
                        </span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {item.resourceName}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400">
                          â†’ {style.route}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Requested: <strong>{formatQty(item.requestedQuantity)} {item.unit}</strong>
                        {!isPending && item.approvedQuantity !== null && (
                          <>
                            {" Â· "}Approved:{" "}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {formatQty(item.approvedQuantity)} {item.unit}
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    {isPending && decision === "APPROVED" && (
                      <label className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Approve</span>
                        <input
                          type="number"
                          min="0"
                          max={item.requestedQuantity}
                          step={item.type === "MATERIAL" ? "0.01" : "1"}
                          value={quantities[item.id] ?? item.requestedQuantity}
                          onChange={(e) =>
                            setQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          disabled={busy}
                          className={`w-24 rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                            isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-slate-400">{item.unit}</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Decision controls */}
          {isPending ? (
            <div className="space-y-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Decision</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDecision("APPROVED");
                    setLocalError("");
                  }}
                  disabled={busy}
                  className={`inline-flex items-center gap-1.5 w-full justify-center px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    decision === "APPROVED"
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-600/25"
                      : isDark
                      ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve &amp; Send to {routingTargets.map((t) => t.label).join(" & ") || "Fulfillment"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDecision("REJECTED");
                    setLocalError("");
                  }}
                  disabled={busy}
                  className={`inline-flex items-center gap-1.5 w-full justify-center px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    decision === "REJECTED"
                      ? "bg-rose-600 text-white border-rose-600 shadow-sm shadow-rose-600/25"
                      : isDark
                      ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  Reject Request
                </button>
              </div>

              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                  PM Note {decision === "REJECTED" ? "(Required)" : "(Optional)"}
                </p>
                <textarea
                  rows={2}
                  value={reviewNotes}
                  onChange={(event) => setReviewNotes(event.target.value)}
                  placeholder={
                    decision === "REJECTED"
                      ? "Explain why this request is rejected..."
                      : "Optional note for Site Engineer / Procurement / HR"
                  }
                  disabled={busy}
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
                  } ${decision === "REJECTED" ? "border-rose-500/70" : ""}`}
                />
              </div>
            </div>
          ) : (
            request.reviewNotes && (
              <div className={`rounded-xl border p-3 ${isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">PM Review Note</p>
                <p className="text-xs font-semibold mt-1 text-slate-700 dark:text-slate-200">{request.reviewNotes}</p>
              </div>
            )
          )}

          {displayError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{displayError}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6 pt-3 border-t border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            {isPending ? "Cancel" : "Close"}
          </button>
          {isPending && (
            <button
              type="submit"
              disabled={busy || !decision}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition-all disabled:opacity-60 ${
                decision === "APPROVED" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {busy
                ? "Submitting..."
                : decision === "APPROVED"
                ? "Confirm Approval"
                : "Confirm Rejection"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default function ResourceRequestsPage() {
  const { isDark } = useTheme();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [reviewingId, setReviewingId] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewError, setReviewError] = useState("");

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const notify = (tone, message) => {
    setToast({ tone, message });
  };

  const loadAll = useCallback(async () => {
    setError("");
    const response = await projectManagerService.getAllResourceRequests();
    if (response.success) {
      setRequests(response.data || []);
    } else {
      setError(response.error || "Unable to load resource requests.");
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const summary = useMemo(() => {
    const pending = requests.filter((r) => r.status === "PENDING").length;
    const approved = requests.filter((r) => ["APPROVED", "PARTIALLY_APPROVED"].includes(r.status)).length;
    const rejected = requests.filter((r) => r.status === "REJECTED").length;
    return { total: requests.length, pending, approved, rejected };
  }, [requests]);

  const visibleRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== "ALL" && req.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && !(req.items || []).some((i) => i.type === typeFilter)) return false;
      if (q) {
        const matchesMeta =
          req.requestNumber?.toLowerCase().includes(q) ||
          req.projectName?.toLowerCase().includes(q) ||
          req.activityTitle?.toLowerCase().includes(q) ||
          req.requestedByName?.toLowerCase().includes(q) ||
          req.reason?.toLowerCase().includes(q);
        const matchesItem = (req.items || []).some((i) => i.resourceName?.toLowerCase().includes(q));
        if (!matchesMeta && !matchesItem) return false;
      }
      return true;
    });
  }, [requests, statusFilter, typeFilter, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems: pagedRequests,
  } = usePagination(visibleRequests, {
    initialPageSize: 5,
    resetKey: `${statusFilter}|${typeFilter}|${search.trim()}`,
  });

  const openReview = (request) => {
    setReviewError("");
    setReviewModal(request);
  };

  const closeReview = () => {
    setReviewModal(null);
    setReviewError("");
  };

  const handleReviewDecision = async (request, payload) => {
    setReviewingId(request.id);
    setReviewError("");
    const response = await projectManagerService.decideResourceRequest(request.id, payload);
    setReviewingId(null);

    if (response.success) {
      const updated = response.data;
      const items = updated?.items || request.items || [];
      const approvedItems = items.filter((item) => Number(item.approvedQuantity || 0) > 0);
      const targets = getRoutingDestinations(approvedItems.length > 0 ? approvedItems : items).map((t) => t.label);
      notify(
        "success",
        payload.decision === "APPROVED"
          ? `${request.requestNumber} approved â€” sent to ${targets.join(" and ") || "fulfillment"}.`
          : `${request.requestNumber} rejected. Site Engineer notified.`
      );
      if (updated) {
        setRequests((current) => current.map((row) => (row.id === request.id ? updated : row)));
      } else {
        await loadAll();
      }
      closeReview();
    } else {
      setReviewError(response.error || "Unable to process this request.");
    }
  };

  const typeFilters = [
    { key: "ALL", label: "All types" },
    { key: "MATERIAL", label: "Materials" },
    { key: "EQUIPMENT", label: "Equipment" },
    { key: "WORKFORCE", label: "Workforce" },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[80]">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-xs font-bold text-white border ${
              toast.tone === "error" ? "bg-rose-600 border-rose-500" : "bg-emerald-600 border-emerald-500"
            }`}
          >
            {toast.tone === "error" ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">Resource Requests</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Accept or reject resource requests from Site Engineers. Approved materials &amp; equipment route to Procurement Officer, and approved workforce routes to HR.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setRefreshing(true);
              loadAll();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
              isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

          <KpiGrid>
            <KpiCard
              label="Total Requests"
              value={summary.total}
              hint="Submitted by Site Engineers"
              icon={ClipboardList}
              tone="blue"
            />
            <KpiCard
              label="Pending Review"
              value={summary.pending}
              hint={summary.pending > 0 ? "Awaiting your decision" : "All caught up"}
              icon={Clock}
              tone={summary.pending > 0 ? "amber" : "slate"}
            />
            <KpiCard
              label="Approved / Partial"
              value={summary.approved}
              hint="Sent to Procurement / HR"
              icon={CheckCircle2}
              tone="emerald"
            />
            <KpiCard
              label="Rejected"
              value={summary.rejected}
              hint="Declined requests"
              icon={AlertTriangle}
              tone="rose"
            />
          </KpiGrid>

          <div
            className={`rounded-xl border p-4 flex flex-wrap items-center gap-3 ${
              isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            <Inbox className="w-4 h-4 text-teal-500 shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Routing after approval:
            </span>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Material &amp; Equipment â†’ <strong>Procurement Officer</strong> Â· Workforce â†’ <strong>HR Manager</strong>
            </span>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className={`flex items-center gap-1 border-b overflow-x-auto ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              {["ALL", "PENDING", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 -mb-px whitespace-nowrap transition-colors ${
                    statusFilter === status
                      ? "border-teal-600 text-teal-700 dark:text-teal-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {status.replaceAll("_", " ")}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search requests..."
                  className={`pl-8 pr-3 py-1.5 rounded-lg border text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                    isDark ? "bg-slate-900/70 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              <div className="flex items-center gap-1.5">
                {typeFilters.map((filter) => (
                  <button
                    key={filter.key}
                    onClick={() => setTypeFilter(filter.key)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                      typeFilter === filter.key
                        ? "bg-teal-600 text-white border-teal-600"
                        : isDark
                        ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className={`rounded-2xl border p-12 flex flex-col items-center justify-center text-slate-500 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mb-2" />
              <span className="text-xs font-semibold">Loading resource requests...</span>
            </div>
          ) : visibleRequests.length === 0 ? (
            <div className={`rounded-2xl border p-10 text-center ${isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
              <Inbox className="w-8 h-8 mx-auto text-slate-400" />
              <p className="mt-3 text-sm font-bold text-slate-600 dark:text-slate-300">No requests match this filter</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">New requests from Site Engineers will appear here.</p>
            </div>
          ) : (
            <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[940px] text-left">
                  <thead>
                    <tr className={`text-[10px] font-black uppercase tracking-wide ${isDark ? "bg-slate-900 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                      <th className="px-4 py-3">Request / Engineer</th>
                      <th className="px-4 py-3">Project / Activity</th>
                      <th className="px-4 py-3">Requested Items</th>
                      <th className="px-4 py-3">Routes To</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Submitted</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pagedRequests.map((request) => {
                      const isPending = request.status === "PENDING";
                      return (
                        <tr key={request.id} className={isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/70"}>
                          <td className="px-4 py-3 align-top">
                            <p className="text-xs font-black font-mono">{request.requestNumber}</p>
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                              {request.requestedByName || "Site Engineer"}
                            </p>
                            {request.reason && (
                              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1 max-w-[210px]">{request.reason}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <p className="text-xs font-bold">{request.projectName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{request.activityTitle || "â€”"}</p>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1.5">
                              {(request.items || []).map((item) => {
                                const style = TYPE_STYLES[item.type];
                                const Icon = style?.icon || Layers;
                                return (
                                  <span
                                    key={item.id}
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold ${
                                      style?.bg || "bg-slate-100 text-slate-600 border-slate-200"
                                    }`}
                                  >
                                    <Icon className="w-3 h-3" />
                                    {item.resourceName}
                                    <span className="opacity-75">
                                      Ã—{formatQty(item.requestedQuantity)} {item.unit}
                                    </span>
                                    {item.approvedQuantity !== null && request.status !== "PENDING" && (
                                      <span className="ml-0.5 text-emerald-700 dark:text-emerald-300">
                                        ({formatQty(item.approvedQuantity)} ok)
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <RoutingBadges items={request.items} />
                          </td>
                          <td className="px-4 py-3 align-top">
                            <RequestStatusBadge status={request.status} />
                          </td>
                          <td className="px-4 py-3 align-top text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : "â€”"}
                          </td>
                          <td className="px-4 py-3 align-top text-right">
                            <button
                              onClick={() => openReview(request)}
                              disabled={reviewingId === request.id}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                isPending
                                  ? "bg-teal-600 text-white hover:bg-teal-700"
                                  : isDark
                                  ? "border border-slate-700 text-slate-300 hover:bg-slate-800"
                                  : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {reviewingId === request.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : isPending ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Eye className="w-3 h-3" />
                              )}
                              {isPending ? "Review" : "View"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 border-t border-slate-200/70 dark:border-slate-800">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  totalItems={visibleRequests.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  itemLabel="requests"
                  isDark={isDark}
                />
              </div>
            </div>
          )}

      {reviewModal && (
        <ReviewFormModal
          key={reviewModal.id}
          isDark={isDark}
          request={reviewModal}
          busy={reviewingId === reviewModal.id}
          error={reviewError}
          onClose={closeReview}
          onSave={(payload) => handleReviewDecision(reviewModal, payload)}
        />
      )}
    </div>
  );
}
