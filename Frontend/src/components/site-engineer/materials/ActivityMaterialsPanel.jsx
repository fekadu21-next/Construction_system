import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Layers, Loader2, Package, Plus, RefreshCw, X } from "lucide-react";
import { siteEngineerService } from "../../../services/siteEngineerService.js";
import ResourceRequestModal from "../resources/ResourceRequestModal.jsx";
import ResourceRequestsList from "../resources/ResourceRequestsList.jsx";

const REQUEST_STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  APPROVED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  CHANGES_REQUESTED:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  SENT_TO_PROCUREMENT:
    "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-900",
};

const inputClass = (isDark) =>
  `w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
    isDark
      ? "bg-slate-800/70 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
  }`;

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

function UsageModal({ materials, isDark, onClose, onSubmit }) {
  const usable = useMemo(() => materials.filter((item) => item.remaining > 0), [materials]);
  const [rows, setRows] = useState(() =>
    usable.map((item) => ({ materialId: item.materialId, used: "", damaged: "", returned: "" }))
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const byId = useMemo(() => new Map(materials.map((item) => [item.materialId, item])), [materials]);

  const updateRow = (materialId, field, value) =>
    setRows((prev) => prev.map((row) => (row.materialId === materialId ? { ...row, [field]: value } : row)));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    const lines = [];
    for (const row of rows) {
      const used = Number(row.used) || 0;
      const damaged = Number(row.damaged) || 0;
      const returned = Number(row.returned) || 0;
      if (used < 0 || damaged < 0 || returned < 0) return setError("Quantities cannot be negative.");
      if (used + damaged + returned <= 0) continue;
      const material = byId.get(row.materialId);
      if (!material) continue;
      if (used + damaged > material.remaining) {
        return setError(
          `Only ${formatQty(material.remaining)} ${material.unit} of ${material.materialName} is available on this activity.`
        );
      }
      lines.push({
        materialId: row.materialId,
        quantity: used,
        wastedQuantity: damaged,
        returnedQuantity: returned,
        notes: note.trim() || undefined,
      });
    }
    if (lines.length === 0) return setError("Enter a used, damaged or returned quantity for at least one material.");

    setSaving(true);
    const result = await onSubmit({ items: lines });
    setSaving(false);
    if (result.success) onClose();
    else setError(result.error || "Unable to record material usage.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className={`relative w-full max-w-2xl rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Record material usage</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Used, damaged and returned quantities are deducted/applied against this activity&apos;s approved material.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {usable.length === 0 ? (
            <p className="text-xs font-semibold text-slate-500">No approved material remains available to record.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wide text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 px-2 font-bold">Material</th>
                    <th className="py-2 px-2 font-bold">Remaining</th>
                    <th className="py-2 px-2 font-bold">Used</th>
                    <th className="py-2 px-2 font-bold">Damaged</th>
                    <th className="py-2 px-2 font-bold">Returned</th>
                  </tr>
                </thead>
                <tbody>
                  {usable.map((material) => {
                    const row = rows.find((item) => item.materialId === material.materialId) || {};
                    return (
                      <tr key={material.materialId} className="border-b border-slate-100 dark:border-slate-800/70">
                        <td className="py-2 px-2">
                          <p className="font-bold text-slate-800 dark:text-slate-100">{material.materialName}</p>
                          <p className="text-[10px] text-slate-500">{material.unit}</p>
                        </td>
                        <td className="py-2 px-2 font-semibold text-slate-600 dark:text-slate-300">
                          {formatQty(material.remaining)}
                        </td>
                        {["used", "damaged", "returned"].map((field) => (
                          <td key={field} className="py-2 px-1.5">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={row[field] ?? ""}
                              onChange={(e) => updateRow(material.materialId, field, e.target.value)}
                              className={`${inputClass(isDark)} !px-2 !py-1.5`}
                              placeholder="0"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Note (optional)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass(isDark)} placeholder="e.g. slab casting, batch 2" />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || usable.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Record usage
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ActivityMaterialsPanel({ activityId, isDark, onChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const [resourceRefresh, setResourceRefresh] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await siteEngineerService.getActivityMaterials(activityId);
    if (result.success) {
      setData(result.data);
      setError("");
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, [activityId]);

  useEffect(() => {
    let active = true;
    siteEngineerService.getActivityMaterials(activityId).then((result) => {
      if (!active) return;
      if (result.success) {
        setData(result.data);
        setError("");
      } else {
        setError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activityId]);

  const materials = data?.materials || [];
  const requests = data?.requests || [];

  const handleResourceSubmitted = () => {
    setNotice("Resource request sent to the Project Manager for review.");
    setResourceRefresh((current) => current + 1);
    onChange?.();
  };

  const handleUsage = async (payload) => {
    const result = await siteEngineerService.recordActivityMaterialUsage(activityId, payload);
    if (result.success) {
      setData(result.data);
      setNotice("Material usage recorded.");
      onChange?.();
    }
    return result;
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-10 text-slate-500 text-xs">
        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading materials...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
          <Package className="w-4 h-4" /> Allocated materials
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={load}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setModal("usage")}
            disabled={!materials.some((item) => item.remaining > 0)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold disabled:opacity-50"
          >
            <Plus className="w-3 h-3" /> Record usage
          </button>
          <button
            onClick={() => setModal("resources")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold"
          >
            <Layers className="w-3 h-3" /> Request resources
          </button>
        </div>
      </div>

      {notice && (
        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl px-3 py-2">
          {notice}
        </div>
      )}
      {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

      {materials.length === 0 ? (
        <div className={`p-5 rounded-xl border text-center ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
          <p className="text-xs font-semibold text-slate-500">
            No materials have been allocated to this activity yet. Ask your Project Manager to allocate planned materials.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2 px-2 font-bold">Material</th>
                <th className="py-2 px-2 font-bold">Planned</th>
                <th className="py-2 px-2 font-bold">Add. approved</th>
                <th className="py-2 px-2 font-bold">Total approved</th>
                <th className="py-2 px-2 font-bold">Used</th>
                <th className="py-2 px-2 font-bold">Damaged</th>
                <th className="py-2 px-2 font-bold">Remaining</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((item) => (
                <tr key={item.allocationId} className="border-b border-slate-100 dark:border-slate-800/70">
                  <td className="py-2.5 px-2">
                    <p className="font-bold text-slate-800 dark:text-slate-100">{item.materialName}</p>
                    <p className="text-[10px] text-slate-500">
                      {item.materialCode} · {item.unit}
                    </p>
                  </td>
                  <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{formatQty(item.plannedQuantity)}</td>
                  <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{formatQty(item.approvedAdditionalQuantity)}</td>
                  <td className="py-2.5 px-2 font-bold text-slate-800 dark:text-slate-100">{formatQty(item.totalApproved)}</td>
                  <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{formatQty(item.used)}</td>
                  <td className={`py-2.5 px-2 ${item.wasted > 0 ? "text-rose-600 font-semibold" : "text-slate-600 dark:text-slate-300"}`}>
                    {formatQty(item.wasted)}
                  </td>
                  <td className={`py-2.5 px-2 font-bold ${item.remaining > 0 ? "text-emerald-600" : "text-slate-400"}`}>
                    {formatQty(item.remaining)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Resource requests</h3>
        <ResourceRequestsList activityId={activityId} isDark={isDark} refreshToken={resourceRefresh} />
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Additional material requests</h3>
        {requests.length === 0 ? (
          <p className="text-xs text-slate-500">No additional material requests for this activity.</p>
        ) : (
          requests.map((request) => (
            <div
              key={request.id}
              className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">{request.requestNumber}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${REQUEST_STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                    {request.status.replaceAll("_", " ")}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">
                  {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : ""}
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                {request.items.map((item) => (
                  <p key={item.id} className="text-[11px] text-slate-600 dark:text-slate-300">
                    {item.itemName}: requested <strong>{formatQty(item.quantity)} {item.unit}</strong>
                    {item.approvedQuantity !== null && (
                      <> · approved <strong className="text-emerald-600">{formatQty(item.approvedQuantity)} {item.unit}</strong></>
                    )}
                  </p>
                ))}
              </div>
              {request.justification && <p className="text-[11px] text-slate-500 italic mt-1">&ldquo;{request.justification}&rdquo;</p>}
              {request.rejectionReason && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> {request.rejectionReason}
                </p>
              )}
              {request.reviewNotes && !request.rejectionReason && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">PM note: {request.reviewNotes}</p>
              )}
            </div>
          ))
        )}
      </div>

      {modal === "resources" && (
        <ResourceRequestModal
          activityId={activityId}
          isDark={isDark}
          onClose={() => setModal(null)}
          onSubmitted={handleResourceSubmitted}
        />
      )}
      {modal === "usage" && (
        <UsageModal
          materials={materials}
          isDark={isDark}
          onClose={() => setModal(null)}
          onSubmit={handleUsage}
        />
      )}
    </div>
  );
}
