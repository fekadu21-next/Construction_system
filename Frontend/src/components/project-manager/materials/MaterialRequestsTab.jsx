import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, X } from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED:
    "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  CHANGES_REQUESTED:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  FULFILLED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const ACTIONABLE = new Set(["PENDING", "PARTIALLY_APPROVED", "CHANGES_REQUESTED"]);

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "â€”" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

function ReviewModal({ request, isDark, saving, error, onClose, onSubmit }) {
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries((request.items || []).map((item) => [item.id, String(item.quantity)]))
  );
  const [notes, setNotes] = useState(request.reviewNotes || "");

  const update = (itemId, value) => setQuantities((prev) => ({ ...prev, [itemId]: value }));

  const [localError, setLocalError] = useState("");
  const submit = (decision) => {
    setLocalError("");
    if (decision === "REJECTED" && notes.trim().length < 3) {
      setLocalError("Enter a rejection reason (at least 3 characters).");
      return;
    }
    const items = (request.items || [])
      .map((item) => ({ id: item.id, approvedQuantity: Number(quantities[item.id] || 0) }))
      .filter((item) => item.approvedQuantity > 0);
    if (decision === "APPROVED" && items.length === 0) {
      setLocalError("Approve at least one item or reject the request.");
      return;
    }
    onSubmit(decision, items, notes.trim());
  };

  const isPartial = (request.items || []).some((item) => {
    const qty = Number(quantities[item.id] || 0);
    return qty > 0 && qty < Number(item.quantity || 0);
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className={`relative w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Review material request</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {request.requestNumber} Â· {request.activityTitle || request.projectName || "Project"} Â· {request.requestedByName || "Site Engineer"}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Status</p>
              <p className="font-black">{request.status.replaceAll("_", " ")}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Urgency</p>
              <p className="font-black">{request.urgency || "NORMAL"}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Requested</p>
              <p className="font-black">{formatDate(request.createdAt)}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Items</p>
              <p className="font-black">{request.items?.length || 0}</p>
            </div>
          </div>

          {request.justification && (
            <p className={`text-xs font-semibold ${isDark ? "text-slate-300" : "text-slate-600"}`}>
              <span className="font-black uppercase tracking-wide text-[10px]">Justification: </span>
              {request.justification}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Item</th>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Requested</th>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Approve qty</th>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Approved</th>
                </tr>
              </thead>
              <tbody>
                {(request.items || []).map((item) => (
                  <tr key={item.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="py-2.5 px-2 font-bold">
                      {item.itemName}
                      {!item.materialId && <span className="ml-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-700 dark:text-amber-300">New</span>}
                    </td>
                    <td className="py-2.5 px-2 tabular-nums">{formatQty(item.quantity)} {item.unit}</td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min="0"
                        max={item.quantity}
                        step="0.01"
                        value={quantities[item.id] ?? ""}
                        onChange={(event) => update(item.id, event.target.value)}
                        className={`${inputClass(isDark)} w-24 !px-2 !py-1.5 tabular-nums`}
                        disabled={saving}
                      />
                    </td>
                    <td className="py-2.5 px-2 tabular-nums text-emerald-700 dark:text-emerald-300">
                      {item.approvedQuantity === null || item.approvedQuantity === undefined ? "â€”" : `${formatQty(item.approvedQuantity)} ${item.unit}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Review notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${inputClass(isDark)} mt-1 resize-none`}
              placeholder="Approval conditions, delivery requirements or rejection reason"
              disabled={saving}
            />
          </label>

          {(localError || error) && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{localError || error}</p>}
        </div>

        <footer className={`px-5 py-4 border-t flex flex-wrap items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">
            Cancel
          </button>
          <button type="button" onClick={() => submit("REJECTED")} disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60">
            {saving ? "Savingâ€¦" : "Reject request"}
          </button>
          <button type="button" onClick={() => submit("APPROVED")} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
            <CheckCircle2 className="w-3.5 h-3.5" /> {saving ? "Savingâ€¦" : isPartial ? "Partially Approve & Forward" : "Approve & Forward to Procurement"}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default function MaterialRequestsTab({ isDark, projectId, requests, onRefresh, onChanged }) {
  const [items, setItems] = useState(requests || []);
  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setItems(requests || []);
  }, [requests]);

  useEffect(() => {
    let active = true;
    if (!projectId) {
      setItems([]);
      return;
    }
    (async () => {
      setLocalLoading(true);
      setLocalError("");
      const response = await projectManagerService.getMaterialRequests(projectId);
      if (!active) return;
      if (response.success) {
        setItems(response.data || []);
      } else {
        setLocalError(response.error || "Failed to load material requests.");
      }
      setLocalLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [projectId, onRefresh]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems,
  } = usePagination(items, {
    initialPageSize: 5,
    resetKey: `${projectId || "all"}|${items.length}|${items[0]?.id || ""}`,
  });

  const openReview = (request) => {
    setActionError("");
    setSelected(request);
  };

  const submitReview = async (decision, items, notes) => {
    if (!selected) return;
    setSaving(true);
    setActionError("");
    const response = await projectManagerService.decideActivityMaterialRequest(selected.id, {
      decision,
      reviewNotes: notes,
      items,
    });
    setSaving(false);
    if (response.success) {
      setSelected(null);
      onChanged?.();
    } else {
      setActionError(response.error || "Unable to review the material request.");
    }
  };

  return (
    <div className="space-y-4">
      {(localError || actionError) && (
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{localError || actionError}</p>
      )}

      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black tracking-tight">Material requests</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Review Site Engineer requests, approve or partially approve quantities to forward to Procurement, or reject with a reason.
            </p>
          </div>
          <button
            onClick={onRefresh}
            disabled={localLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${localLoading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>

        {items.length === 0 ? (
          <div className="p-10 text-center">
            <Clock className="w-6 h-6 mx-auto text-slate-400" />
            <p className="text-sm font-bold mt-2">No material requests</p>
            <p className="text-xs font-semibold text-slate-500 mt-1">Requests raised by Site Engineers will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Request</th>
                  <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</th>
                  <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Requested by</th>
                  <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Items</th>
                  <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Status</th>
                  <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Date</th>
                  <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map((request) => (
                  <tr key={request.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-3">
                      <p className="font-mono text-[11px] font-bold">{request.requestNumber}</p>
                      <p className="text-[10px] font-semibold text-slate-400">{request.urgency || "NORMAL"}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      <p className="max-w-[220px] truncate">{request.activityTitle || "Project request"}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">{request.requestedByName || "â€”"}</td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-bold tabular-nums">{request.items?.length || 0}</p>
                      <p className="text-[10px] text-slate-400">
                        {(request.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} total qty
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {request.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[11px] font-semibold text-slate-500 whitespace-nowrap">{formatDate(request.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      {ACTIONABLE.has(request.status) ? (
                        <button
                          onClick={() => openReview(request)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-teal-600 text-white hover:bg-teal-700"
                        >
                          Review <AlertTriangle className="w-3 h-3" />
                        </button>
                      ) : ["APPROVED", "PARTIALLY_APPROVED"].includes(request.status) ? (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Forwarded</span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">â€”</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {items.length > 0 && (
          <div className="px-4 border-t border-slate-200/70 dark:border-slate-800">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={items.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="material requests"
              isDark={isDark}
            />
          </div>
        )}
      </div>

      {selected && (
        <ReviewModal
          request={selected}
          isDark={isDark}
          saving={saving}
          error={actionError}
          onClose={() => !saving && setSelected(null)}
          onSubmit={submitReview}
        />
      )}
    </div>
  );
}