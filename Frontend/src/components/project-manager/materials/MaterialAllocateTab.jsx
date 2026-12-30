import { useState } from "react";
import { Boxes, Eye, History, Pencil, Plus, Trash2, X } from "lucide-react";

const qty = (value, unit = "") =>
  `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "â€”" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

function AllocateMaterialModal({
  isDark,
  activities = [],
  planning = [],
  onClose,
  onSave,
}) {
  const linkablePlans = planning.filter((p) => p.materialId);
  const [activityId, setActivityId] = useState(activities[0]?.id || "");
  const [materialId, setMaterialId] = useState(linkablePlans[0]?.materialId || "");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectedPlan = linkablePlans.find((p) => p.materialId === materialId) || null;
  const plannedQty = Number(selectedPlan?.plannedQuantity || 0);
  const alreadyAllocated = Number(selectedPlan?.allocatedQuantity || 0) + Number(selectedPlan?.approvedAdditionalQuantity || 0);
  const remainingUnallocated = Math.max(0, plannedQty - alreadyAllocated);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!activityId) return setError("Select an activity.");
    if (!materialId) return setError("Select a planned material.");
    const parsed = Number(quantity);
    if (!Number.isFinite(parsed) || parsed <= 0) return setError("Enter a quantity greater than zero.");
    if (parsed > remainingUnallocated) {
      return setError(`Cannot allocate more than the remaining ${qty(remainingUnallocated, selectedPlan?.unit)}.`);
    }
    setSaving(true);
    const res = await onSave(activityId, { materialId, quantity: parsed, notes: note.trim() || undefined });
    setSaving(false);
    if (res?.success) onClose();
    else setError(res?.error || "Unable to allocate material.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form
        onSubmit={submit}
        className={`relative w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <header className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Allocate Material</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Assign planned materials to an activity without exceeding the project plan.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-3.5">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
            <select value={activityId} onChange={(e) => setActivityId(e.target.value)} className={`mt-1 ${inputClass(isDark)}`} disabled={saving} required>
              <option value="">Select an activityâ€¦</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>{a.title || a.name}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Material</span>
            <select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={`mt-1 ${inputClass(isDark)}`} disabled={saving} required>
              <option value="">Select a planned materialâ€¦</option>
              {linkablePlans.map((p) => (
                <option key={p.id} value={p.materialId}>
                  {p.materialName} ({p.unit})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Planned qty</p>
              <p className="font-black mt-0.5">{selectedPlan ? qty(plannedQty, selectedPlan.unit) : "â€”"}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Already allocated</p>
              <p className="font-black mt-0.5">{selectedPlan ? qty(alreadyAllocated, selectedPlan.unit) : "â€”"}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Remaining</p>
              <p className={`font-black mt-0.5 ${remainingUnallocated > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}`}>
                {selectedPlan ? qty(remainingUnallocated, selectedPlan.unit) : "â€”"}
              </p>
            </div>
          </div>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
              Quantity to allocate {selectedPlan?.unit ? `(${selectedPlan.unit})` : ""}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              max={remainingUnallocated || undefined}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={`mt-1 ${inputClass(isDark)} tabular-nums`}
              placeholder="0"
              disabled={saving}
              required
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Note (optional)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={`mt-1 ${inputClass(isDark)}`}
              placeholder="Optional allocation note"
              disabled={saving}
            />
          </label>

          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button type="submit" disabled={saving || !selectedPlan || remainingUnallocated <= 0} className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
            {saving ? "Allocatingâ€¦" : "Allocate"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function ViewAllocationModal({
  isDark,
  allocation,
  history = [],
  onClose,
  onUpdate,
  onRelease,
}) {
  const [editing, setEditing] = useState(false);
  const [editQty, setEditQty] = useState(String(allocation.plannedQuantity ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const used = Number(allocation.used || 0);
  const canRelease = used <= 0 && Number(allocation.approvedAdditionalQuantity || 0) <= 0;
  const relatedHistory = history.filter(
    (h) => h.materialId === allocation.materialId && (!h.activityTitle || h.activityTitle === allocation.activityTitle)
  );

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setError("");
    const parsed = Number(editQty);
    if (!Number.isFinite(parsed) || parsed <= 0) return setError("Quantity must be greater than zero.");
    setBusy(true);
    const res = await onUpdate(allocation.id, { quantity: parsed });
    setBusy(false);
    if (res?.success) {
      setEditing(false);
      onClose();
    } else {
      setError(res?.error || "Unable to update allocation.");
    }
  };

  const handleRelease = async () => {
    if (!window.confirm(`Release unused allocation of ${allocation.materialName} from ${allocation.activityTitle}?`)) return;
    setBusy(true);
    setError("");
    const res = await onRelease(allocation.id);
    setBusy(false);
    if (res?.success) onClose();
    else setError(res?.error || "Unable to release allocation.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <div className={`relative w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">{allocation.materialName}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Activity: {allocation.activityTitle}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Planned Alloc.</p>
              <p className="font-black">{qty(allocation.plannedQuantity, allocation.unit)}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Total Allocated</p>
              <p className="font-black">{qty(allocation.totalApproved, allocation.unit)}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Used</p>
              <p className="font-black">{qty(allocation.used, allocation.unit)}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Remaining</p>
              <p className="font-black text-emerald-600 dark:text-emerald-400">{qty(allocation.remaining, allocation.unit)}</p>
            </div>
          </div>

          {editing && (
            <form onSubmit={handleSaveEdit} className={`rounded-xl border p-3 space-y-2.5 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                  Update planned allocation ({allocation.unit})
                </span>
                <input
                  type="number"
                  min={used || 0.01}
                  step="0.01"
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className={`mt-1 ${inputClass(isDark)} tabular-nums`}
                  disabled={busy}
                  required
                />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditing(false)} disabled={busy} className="px-3 py-1.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700">
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
                  {busy ? "Savingâ€¦" : "Save"}
                </button>
              </div>
            </form>
          )}

          <div>
            <h3 className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Allocation &amp; Usage History
            </h3>
            {relatedHistory.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">No transactions recorded yet for this allocation.</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {relatedHistory.map((h) => (
                  <div key={h.id} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <div>
                      <p className="font-bold">{h.type} Â· {qty(h.quantity, h.unit)}</p>
                      <p className="text-[10px] text-slate-500">{h.activityTitle || h.source || "â€”"} Â· {h.recordedBy || "System"}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">{formatDate(h.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <footer className={`px-5 py-4 border-t flex flex-wrap items-center justify-between gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              disabled={busy}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold border border-teal-200 dark:border-teal-900 text-teal-600 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
            >
              <Pencil className="w-3 h-3" /> Edit unused
            </button>
            <button
              type="button"
              onClick={handleRelease}
              disabled={busy || !canRelease}
              title={canRelease ? "Release unused allocation back to plan" : "Cannot release once usage or additional approved requests exist"}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" /> Release unused
            </button>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 text-white dark:bg-slate-700">
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}

export default function MaterialAllocateTab({
  isDark,
  allocations = [],
  activities = [],
  planning = [],
  history = [],
  onAllocate,
  onUpdateAllocation,
  onReleaseAllocation,
}) {
  const [allocateOpen, setAllocateOpen] = useState(false);
  const [selectedAllocation, setSelectedAllocation] = useState(null);
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-black tracking-tight">Allocate Materials</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Assign planned materials to activities. Allocations do not reduce budget or increase physical stock.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAllocateOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Allocate Material
        </button>
      </div>

      {allocations.length === 0 ? (
        <div className="p-10 text-center">
          <Boxes className={`w-6 h-6 mx-auto ${mutedText}`} />
          <p className="text-sm font-bold mt-2">No material allocations yet</p>
          <p className={`text-xs ${mutedText} mt-1`}>
            Click + Allocate Material to assign planned materials to an activity.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <th className={`px-5 py-2.5 ${headClass}`}>Material</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Allocated</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Used</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Remaining</th>
                <th className={`px-5 py-2.5 ${headClass} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {allocations.map((row) => (
                <tr key={row.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                  <td className="px-5 py-3">
                    <p className="text-xs font-bold">{row.materialName}</p>
                    <p className={`text-[10px] font-semibold ${mutedText}`}>{row.materialCode || "â€”"} Â· {row.unit}</p>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold">{row.activityTitle}</td>
                  <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">{qty(row.totalApproved, row.unit)}</td>
                  <td className="px-3 py-3 text-right text-xs tabular-nums">{qty(row.used, row.unit)}</td>
                  <td className={`px-3 py-3 text-right text-xs font-bold tabular-nums ${Number(row.remaining) > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`}>
                    {qty(row.remaining, row.unit)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedAllocation(row)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Eye className="w-3 h-3" /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {allocateOpen && (
        <AllocateMaterialModal
          isDark={isDark}
          activities={activities}
          planning={planning}
          onClose={() => setAllocateOpen(false)}
          onSave={onAllocate}
        />
      )}

      {selectedAllocation && (
        <ViewAllocationModal
          isDark={isDark}
          allocation={selectedAllocation}
          history={history}
          onClose={() => setSelectedAllocation(null)}
          onUpdate={onUpdateAllocation}
          onRelease={onReleaseAllocation}
        />
      )}
    </div>
  );
}
