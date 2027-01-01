import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Package,
  PackageCheck,
  RefreshCw,
  Truck,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";

const REQUEST_STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED:
    "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  APPROVED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  CHANGES_REQUESTED:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  SENT_TO_PROCUREMENT:
    "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  FULFILLED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const DELIVERY_STATUS_STYLES = {
  SCHEDULED: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  IN_TRANSIT: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  PARTIAL: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  CANCELLED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
};

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const inputClass = (isDark) =>
  `w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
    isDark
      ? "bg-slate-800/70 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
  }`;

function ConfirmDeliveryModal({ delivery, isDark, onClose, onConfirmed }) {
  const [received, setReceived] = useState(String(delivery.remainingToReceive || ""));
  const [damaged, setDamaged] = useState("");
  const [missing, setMissing] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const receivedQty = Number(received) || 0;
  const damagedQty = Number(damaged) || 0;
  const missingQty = Number(missing) || 0;
  const usable = Math.max(0, receivedQty - damagedQty - missingQty);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!(receivedQty > 0)) return setError("Enter the quantity that actually arrived.");
    if (receivedQty > delivery.remainingToReceive) {
      return setError(`Received quantity cannot exceed ${delivery.remainingToReceive} ${delivery.unit}.`);
    }
    if (damagedQty < 0 || missingQty < 0) return setError("Damaged and missing quantities cannot be negative.");
    if (damagedQty + missingQty > receivedQty) {
      return setError("Damaged plus missing quantity cannot exceed the received quantity.");
    }
    if ((damagedQty > 0 || missingQty > 0) && !reason.trim()) {
      return setError("Explain the missing or damaged quantity.");
    }

    setSaving(true);
    const result = await siteEngineerService.confirmMaterialDelivery(delivery.id, {
      receivedQuantity: receivedQty,
      damagedQuantity: damagedQty,
      missingQuantity: missingQty,
      discrepancyReason: reason.trim() || undefined,
    });
    setSaving(false);
    if (result.success) {
      onConfirmed(result.message || "Delivery confirmed.");
      onClose();
    } else {
      setError(result.error || "Unable to confirm the delivery.");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className={`relative w-full max-w-lg rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Confirm received quantities</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {delivery.deliveryNumber} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {delivery.materialName} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {delivery.projectName}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Ordered</p>
              <p className="font-black text-slate-800 dark:text-slate-100">{formatQty(delivery.orderedQuantity)}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Confirmed</p>
              <p className="font-black text-slate-800 dark:text-slate-100">{formatQty(delivery.confirmedQuantity)}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Remaining</p>
              <p className="font-black text-amber-600">{formatQty(delivery.remainingToReceive)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Received ({delivery.unit})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={received}
                onChange={(e) => setReceived(e.target.value)}
                className={inputClass(isDark)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Damaged</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={damaged}
                onChange={(e) => setDamaged(e.target.value)}
                className={inputClass(isDark)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Missing</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={missing}
                onChange={(e) => setMissing(e.target.value)}
                className={inputClass(isDark)}
                placeholder="0"
              />
            </div>
          </div>

          <div className={`rounded-xl border p-3 text-xs ${isDark ? "border-emerald-900 bg-emerald-950/30" : "border-emerald-200 bg-emerald-50"}`}>
            <p className="font-bold text-emerald-700 dark:text-emerald-300">
              Usable stock will increase by {formatQty(usable)} {delivery.unit}
            </p>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
              Only usable quantity enters stock. Damaged and missing quantities are recorded, not added to stock.
            </p>
          </div>

          {(damagedQty > 0 || missingQty > 0) && (
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Missing / damaged reason
              </label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={inputClass(isDark)}
                placeholder="e.g. 3 bags torn in transit"
              />
            </div>
          )}

          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Confirm receipt
          </button>
        </div>
      </form>
    </div>
  );
}

export default function MaterialRequestsPage() {
  const { isDark } = useTheme();
  const [tab, setTab] = useState("REQUESTS");
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [confirming, setConfirming] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    const [requestRes, deliveryRes] = await Promise.all([
      siteEngineerService.getActivityMaterialRequests(),
      siteEngineerService.getMaterialDeliveries(),
    ]);
    if (requestRes.success) setRequests(requestRes.data || []);
    if (deliveryRes.success) setDeliveries(deliveryRes.data || []);
    if (!requestRes.success || !deliveryRes.success) {
      setError(requestRes.error || deliveryRes.error || "Unable to load material data.");
    } else {
      setError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      siteEngineerService.getActivityMaterialRequests(),
      siteEngineerService.getMaterialDeliveries(),
    ]).then(([requestRes, deliveryRes]) => {
      if (!active) return;
      if (requestRes.success) setRequests(requestRes.data || []);
      if (deliveryRes.success) setDeliveries(deliveryRes.data || []);
      setError(
        !requestRes.success || !deliveryRes.success
          ? requestRes.error || deliveryRes.error || "Unable to load material data."
          : ""
      );
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const awaitingReceipt = useMemo(
    () => deliveries.filter((item) => item.remainingToReceive > 0).length,
    [deliveries]
  );

  const pendingRequests = useMemo(
    () =>
      requests.filter((item) => ["PENDING", "PARTIALLY_APPROVED", "CHANGES_REQUESTED"].includes(item.status)).length,
    [requests]
  );

  const visibleRequests = useMemo(
    () =>
      requests.filter((item) => statusFilter === "ALL" || item.status === statusFilter),
    [requests, statusFilter]
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[80]">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Material Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track the additional materials you requested per activity and confirm what actually arrived on site.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={load}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
              isDark
                ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <Link
            to="/site-engineer/activities"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold"
          >
            <Package className="w-3.5 h-3.5" /> Request from Activity
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className={`p-4 rounded-2xl border flex items-center justify-between ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Requests awaiting approval</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{pendingRequests}</p>
          </div>
          <ClipboardList className="w-8 h-8 text-amber-500" />
        </div>
        <div className={`p-4 rounded-2xl border flex items-center justify-between ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Deliveries awaiting receipt</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{awaitingReceipt}</p>
          </div>
          <Truck className="w-8 h-8 text-teal-500" />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {[
          { key: "REQUESTS", label: `Requests (${requests.length})` },
          { key: "DELIVERIES", label: `Deliveries (${deliveries.length})` },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              tab === item.key
                ? "bg-gradient-to-r from-teal-600 to-teal-600 text-white shadow-sm shadow-teal-600/30"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <PageLoadingSkeleton
          isDark={isDark}
          kpiCount={2}
          kpiLabels={["Requests awaiting approval", "Deliveries awaiting receipt"]}
          message="Loading material data..."
        />
      ) : tab === "REQUESTS" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {["ALL", "PENDING", "PARTIALLY_APPROVED", "APPROVED", "REJECTED", "SENT_TO_PROCUREMENT"].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap ${
                  statusFilter === status
                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                    : "text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800"
                }`}
              >
                {status.replaceAll("_", " ")}
              </button>
            ))}
          </div>

          {visibleRequests.length === 0 ? (
            <div className={`p-10 rounded-2xl border text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <Package className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No material requests here</p>
              <p className="text-xs text-slate-500 mt-1">
                Open an activity in <Link to="/site-engineer/activities" className="text-teal-600 underline">My Activities</Link> ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢
                Materials to request more material.
              </p>
            </div>
          ) : (
            visibleRequests.map((request) => (
              <div
                key={request.id}
                className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">{request.requestNumber}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${REQUEST_STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {request.status.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">
                      {request.projectName} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {request.activityTitle || "Activity"}
                    </p>
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : ""}
                  </div>
                </div>

                <div className="space-y-1">
                  {request.items.map((item) => (
                    <p key={item.id} className="text-xs text-slate-600 dark:text-slate-300">
                      {item.itemName}: requested <strong>{formatQty(item.quantity)} {item.unit}</strong>
                      {item.approvedQuantity !== null && (
                        <> ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· approved <strong className="text-emerald-600">{formatQty(item.approvedQuantity)} {item.unit}</strong></>
                      )}
                    </p>
                  ))}
                </div>

                {request.justification && (
                  <p className="text-[11px] text-slate-500 italic mt-2">&ldquo;{request.justification}&rdquo;</p>
                )}
                {request.rejectionReason && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">Reason: {request.rejectionReason}</p>
                )}
                {request.reviewNotes && !request.rejectionReason && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">PM note: {request.reviewNotes}</p>
                )}

                {request.activityId && (
                  <Link
                    to={`/site-engineer/activities?activityId=${request.activityId}`}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    Open activity materials <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {deliveries.length === 0 ? (
            <div className={`p-10 rounded-2xl border text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <Truck className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No deliveries on the way</p>
              <p className="text-xs text-slate-500 mt-1">
                Deliveries appear here once Procurement orders your approved requests.
              </p>
            </div>
          ) : (
            deliveries.map((delivery) => (
              <div
                key={delivery.id}
                className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">{delivery.deliveryNumber}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${DELIVERY_STATUS_STYLES[delivery.deliveryStatus] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {String(delivery.deliveryStatus || "SCHEDULED").replaceAll("_", " ")}
                      </span>
                      {delivery.remainingToReceive === 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-100 text-emerald-800 border-emerald-200">
                          RECEIVED
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mt-1">
                      {delivery.materialName} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {delivery.projectName}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Supplier: {delivery.supplierName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Expected: {delivery.expectedDeliveryDate ? new Date(delivery.expectedDeliveryDate).toLocaleDateString() : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}
                      {delivery.purchaseOrderId ? ` ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· PO ${delivery.purchaseOrderId}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-xs text-right">
                      <p className="text-[10px] uppercase font-bold text-slate-500">Ordered / Confirmed</p>
                      <p className="font-black text-slate-800 dark:text-slate-100">
                        {formatQty(delivery.orderedQuantity)} / {formatQty(delivery.confirmedQuantity)} {delivery.unit}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Remaining {formatQty(delivery.remainingToReceive)} {delivery.unit}
                      </p>
                    </div>
                    {delivery.remainingToReceive > 0 ? (
                      <button
                        onClick={() => setConfirming(delivery)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap"
                      >
                        <PackageCheck className="w-3.5 h-3.5" /> Confirm receipt
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Fully received
                      </span>
                    )}
                  </div>
                </div>

                {(delivery.damagedQuantity > 0 || delivery.missingQuantity > 0) && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-2">
                    Damaged {formatQty(delivery.damagedQuantity)} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Missing {formatQty(delivery.missingQuantity)} {delivery.unit}
                    {delivery.discrepancyReason ? ` ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ${delivery.discrepancyReason}` : ""}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {confirming && (
        <ConfirmDeliveryModal
          delivery={confirming}
          isDark={isDark}
          onClose={() => setConfirming(null)}
          onConfirmed={(message) => {
            setToast(message);
            load();
          }}
        />
      )}
    </div>
  );
}
