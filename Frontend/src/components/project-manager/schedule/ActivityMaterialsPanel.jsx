import { useEffect, useState } from "react";
import { AlertTriangle, Check, Layers, Package, Plus, Trash2, X } from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import ResourceRequestsReview from "./ResourceRequestsReview.jsx";

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  PARTIALLY_APPROVED: "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  REJECTED: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
};

const num = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const isDecidable = (status) => ["PENDING", "PARTIALLY_APPROVED", "CHANGES_REQUESTED"].includes(status);

function Panel({ isDark, children, className = "" }) {
  return (
    <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"} ${className}`}>
      {children}
    </div>
  );
}

export default function ActivityMaterialsPanel({ isDark, activityId, notify, onChanged }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ materialId: "", quantity: "" });
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [confirmRemove, setConfirmRemove] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const response = await projectManagerService.getActivityMaterials(activityId);
      if (!active) return;
      if (response.success) {
        setData(response.data);
        const drafts = {};
        for (const request of response.data.requests || []) {
          if (isDecidable(request.status)) {
            drafts[request.id] = {
              note: "",
              quantities: Object.fromEntries(
                (request.items || []).map((item) => [item.id, String(item.quantity)])
              ),
            };
          }
        }
        setReviewDrafts(drafts);
        setError("");
      } else {
        setError(response.error || "Failed to load activity materials.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [activityId]);

  const applyData = (payload) => {
    setData(payload);
    const drafts = {};
    for (const request of payload.requests || []) {
      if (isDecidable(request.status)) {
        drafts[request.id] = {
          note: "",
          quantities: Object.fromEntries((request.items || []).map((item) => [item.id, String(item.quantity)])),
        };
      }
    }
    setReviewDrafts(drafts);
  };

  const refreshMaterials = async () => {
    const response = await projectManagerService.getActivityMaterials(activityId);
    if (response.success) applyData(response.data);
  };

  const allocate = async () => {
    const quantity = Number(form.quantity);
    if (!form.materialId || !Number.isFinite(quantity) || quantity <= 0) {
      notify?.("error", "Choose a material and enter a quantity greater than zero.");
      return;
    }
    setBusy(true);
    const response = await projectManagerService.allocateActivityMaterial(activityId, {
      materialId: form.materialId,
      quantity,
    });
    setBusy(false);
    if (response.success) {
      applyData(response.data);
      setForm({ materialId: "", quantity: "" });
      notify?.("success", "Material allocated to this activity.");
    } else {
      notify?.("error", response.error || "Unable to allocate material.");
    }
  };

  const removeAllocation = async (allocationId) => {
    setBusy(true);
    const response = await projectManagerService.removeActivityMaterialAllocation(allocationId);
    setBusy(false);
    setConfirmRemove("");
    if (response.success) {
      applyData(response.data);
      notify?.("success", "Allocation removed.");
    } else {
      notify?.("error", response.error || "Unable to remove the allocation.");
    }
  };

  const decide = async (request, decision) => {
    const draft = reviewDrafts[request.id] || { note: "", quantities: {} };
    setBusy(true);
    const payload =
      decision === "APPROVED"
        ? {
            decision,
            reviewNotes: draft.note?.trim() || undefined,
            items: (request.items || []).map((item) => ({
              id: item.id,
              approvedQuantity: Number(draft.quantities?.[item.id] ?? item.quantity),
            })),
          }
        : {
            decision,
            reviewNotes: draft.note?.trim() || "Rejected by project manager",
          };

    const response = await projectManagerService.decideActivityMaterialRequest(request.id, payload);
    setBusy(false);
    if (response.success) {
      const refreshed = await projectManagerService.getActivityMaterials(activityId);
      if (refreshed.success) applyData(refreshed.data);
      notify?.(
        "success",
        decision === "APPROVED" ? "Request approved and allocation updated." : "Request rejected."
      );
    } else {
      notify?.("error", response.error || "Unable to review the request.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-8">
        <p className="text-sm font-bold text-slate-500">{error || "Materials unavailable."}</p>
      </div>
    );
  }

  const { materials = [], planOptions = [], requests = [] } = data;
  const allocatable = planOptions.filter((option) => option.availableToAllocate > 0);
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const inputClass = `rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

  return (
    <div className="space-y-4">
      <Panel isDark={isDark}>
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-teal-600" />
          <h3 className="text-xs font-black uppercase tracking-wide text-slate-400">Resource requests</h3>
        </div>
        <ResourceRequestsReview
          activityId={activityId}
          isDark={isDark}
          notify={notify}
          onChanged={() => {
            refreshMaterials();
            onChanged?.();
          }}
        />
      </Panel>

      <Panel isDark={isDark}>
        <div className="flex items-center gap-2 mb-3">
          <Package className="w-4 h-4 text-teal-600" />
          <h3 className="text-xs font-black uppercase tracking-wide text-slate-400">Allocate from project plan</h3>
        </div>
        {allocatable.length === 0 ? (
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            No unallocated plan quantities remain. Revise the project plan from Manage Materials to add more.
          </p>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex-1 min-w-[180px]">
              <span className={`block text-[10px] font-bold uppercase tracking-wide ${mutedText} mb-1`}>Material</span>
              <select
                value={form.materialId}
                onChange={(event) => setForm((current) => ({ ...current, materialId: event.target.value }))}
                className={`${inputClass} w-full`}
                disabled={busy}
              >
                <option value="">Select materialâ€¦</option>
                {allocatable.map((option) => (
                  <option key={option.materialId} value={option.materialId}>
                    {option.materialName} â€” {num(option.availableToAllocate)} {option.unit} available
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={`block text-[10px] font-bold uppercase tracking-wide ${mutedText} mb-1`}>Quantity</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.quantity}
                onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                className={`${inputClass} w-28 tabular-nums`}
                placeholder="0"
                disabled={busy}
              />
            </label>
            <button
              onClick={allocate}
              disabled={busy}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" /> Allocate
            </button>
          </div>
        )}
      </Panel>

      <Panel isDark={isDark}>
        <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-3">Allocated materials</h3>
        {materials.length === 0 ? (
          <p className={`text-[11px] font-semibold ${mutedText}`}>No materials allocated to this activity yet.</p>
        ) : (
          <div className="overflow-x-auto -mx-4">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  {["Material", "Planned", "Additional", "Total", "Used", "Damaged", "Remaining", ""].map((header, index) => (
                    <th
                      key={`${header}-${index}`}
                      className={`px-3 py-2 text-[10px] font-black uppercase tracking-wide ${mutedText} ${
                        index > 0 && index < 7 ? "text-right" : ""
                      } ${index === 0 ? "pl-4" : ""}`}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {materials.map((row) => (
                  <tr key={row.allocationId} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="pl-4 pr-3 py-2.5">
                      <p className="text-xs font-bold">{row.materialName}</p>
                      <p className={`text-[10px] font-semibold ${mutedText}`}>{row.materialCode}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">{num(row.plannedQuantity)}</td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">{num(row.approvedAdditionalQuantity)}</td>
                    <td className="px-3 py-2.5 text-right text-xs font-bold tabular-nums">{num(row.totalApproved)}</td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">{num(row.used)}</td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">{num(row.wasted)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-black tabular-nums">
                        {num(row.remaining)} {row.unit}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {confirmRemove === row.allocationId ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            onClick={() => removeAllocation(row.allocationId)}
                            disabled={busy}
                            className="px-1.5 py-1 rounded text-[10px] font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmRemove("")}
                            className="p-1 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setConfirmRemove(row.allocationId)}
                          title={row.used > 0 ? "Material already used; removal is blocked" : "Remove allocation"}
                          className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel isDark={isDark}>
        <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-3">Additional material requests</h3>
        {requests.length === 0 ? (
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            No additional requests. Site Engineers raise them from their activity when more material is needed.
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => {
              const draft = reviewDrafts[request.id];
              const decidable = isDecidable(request.status);
              return (
                <div key={request.id} className={`rounded-xl border p-3 ${isDark ? "border-slate-700" : "border-slate-200"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black">{request.requestNumber}</p>
                      <p className={`text-[10px] font-semibold ${mutedText}`}>
                        {request.requestedByName || "Site Engineer"}
                        {request.urgency ? ` Â· ${request.urgency}` : ""}
                      </p>
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${
                        STATUS_STYLES[request.status] || ""
                      }`}
                    >
                      {request.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {request.justification && (
                    <p className={`text-[11px] font-semibold ${mutedText} mt-1.5`}>{request.justification}</p>
                  )}

                  <div className="mt-2 space-y-1.5">
                    {(request.items || []).map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <p className="flex-1 min-w-0 text-[11px] font-bold truncate">
                          {item.itemName}
                          <span className={`ml-1 font-semibold ${mutedText}`}>
                            Â· requested {num(item.quantity)} {item.unit}
                          </span>
                        </p>
                        {decidable ? (
                          <label className="flex items-center gap-1 shrink-0">
                            <span className={`text-[9px] font-bold uppercase ${mutedText}`}>Approve</span>
                            <input
                              type="number"
                              min="0"
                              max={item.quantity}
                              step="0.01"
                              value={draft?.quantities?.[item.id] ?? item.quantity}
                              onChange={(event) =>
                                setReviewDrafts((current) => ({
                                  ...current,
                                  [request.id]: {
                                    ...current[request.id],
                                    quantities: {
                                      ...current[request.id]?.quantities,
                                      [item.id]: event.target.value,
                                    },
                                  },
                                }))
                              }
                              className={`${inputClass} w-20 tabular-nums`}
                              disabled={busy}
                            />
                            <span className={`text-[10px] font-semibold ${mutedText}`}>{item.unit}</span>
                          </label>
                        ) : (
                          <span className="text-[10px] font-bold tabular-nums shrink-0">
                            approved {item.approvedQuantity === null ? "â€”" : num(item.approvedQuantity)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {decidable && (
                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      <input
                        type="text"
                        value={draft?.note || ""}
                        onChange={(event) =>
                          setReviewDrafts((current) => ({
                            ...current,
                            [request.id]: { ...current[request.id], note: event.target.value },
                          }))
                        }
                        placeholder="Review note (optional for approval, reason for rejection)"
                        className={`${inputClass} flex-1 min-w-[200px]`}
                        disabled={busy}
                      />
                      <button
                        onClick={() => decide(request, "APPROVED")}
                        disabled={busy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Check className="w-3 h-3" /> Approve
                      </button>
                      <button
                        onClick={() => decide(request, "REJECTED")}
                        disabled={busy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
                      >
                        <X className="w-3 h-3" /> Reject
                      </button>
                    </div>
                  )}

                  {request.reviewNotes && (
                    <p className={`text-[10px] font-semibold ${mutedText} mt-2`}>Review: {request.reviewNotes}</p>
                  )}
                  {request.rejectionReason && (
                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {request.rejectionReason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
