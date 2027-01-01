import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Boxes,
  ClipboardCheck,
  Eye,
  ClipboardList,
  History,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Truck,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import { invalidateQueryCache } from "../../lib/queryCache.js";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const REQUEST_STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  SENT_TO_PROCUREMENT: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  FULFILLED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const ACTIONABLE = new Set(["PENDING", "CHANGES_REQUESTED"]);

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const formatDate = (value) => {
  if (!value) return "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
  }`;

const panelClass = (isDark) =>
  `rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`;

function RequestMaterialModal({ activities = [], initialActivityId, initialRequest = null, planOptions, isDark, onClose, onSubmitted }) {
  const editing = Boolean(initialRequest);
  const [activityId, setActivityId] = useState(initialRequest?.activityId || initialActivityId || activities[0]?.id || "");
  const [rows, setRows] = useState(() =>
    editing && initialRequest?.items?.length
      ? initialRequest.items.map((it) => ({
          materialId: it.materialId || "",
          itemName: it.itemName || "",
          unit: it.unit || "",
          quantity: String(it.quantity ?? ""),
          isNew: !it.materialId,
        }))
      : [{ materialId: "", itemName: "", unit: "", quantity: "", isNew: false }]
  );
  const [requiredDate, setRequiredDate] = useState(
    initialRequest?.requiredDate ? String(initialRequest.requiredDate).slice(0, 10) : ""
  );
  const [urgency, setUrgency] = useState(initialRequest?.urgency || "NORMAL");
  const [justification, setJustification] = useState(initialRequest?.justification || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const update = (index, field, value) =>
    setRows((prev) => prev.map((row, rowIndex) => (rowIndex === index ? { ...row, [field]: value } : row)));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!activityId) return setError("Select a related activity.");
    const items = rows
      .map((row) => {
        const quantity = Number(row.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) return null;
        if (row.isNew) {
          if (row.itemName.trim().length < 2 || !row.unit.trim()) return null;
          return { itemName: row.itemName.trim(), unit: row.unit.trim(), quantity };
        }
        if (!row.materialId) return null;
        const opt = planOptions.find((item) => item.materialId === row.materialId);
        return { materialId: row.materialId, quantity, unit: opt?.unit || row.unit };
      })
      .filter(Boolean);

    if (items.length === 0) {
      setError("Select at least one material with a quantity greater than zero.");
      return;
    }

    setSaving(true);
    const payload = {
      items,
      urgency,
      requiredDate: requiredDate || undefined,
      justification: justification.trim() || undefined,
    };
    const result = editing
      ? await siteEngineerService.updateActivityMaterialRequest(initialRequest.id, payload)
      : await siteEngineerService.submitActivityMaterialRequest(activityId, payload);
    setSaving(false);
    if (result.success) {
      onSubmitted?.(result.message || (editing ? "Material request updated." : "Material request submitted."));
      onClose();
    } else {
      setError(result.error || "Unable to submit the material request.");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form onSubmit={submit} className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">{editing ? `Edit request ${initialRequest.requestNumber}` : "Request material"}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Send material requests linked to an activity for Project Manager review.</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Related activity</span>
            <select
              value={activityId}
              onChange={(event) => setActivityId(event.target.value)}
              className={`${inputClass(isDark)} mt-1`}
              disabled={saving || editing}
              required
            >
              <option value="">Select an activityÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>{act.title || act.name}</option>
              ))}
            </select>
          </label>

          {rows.map((row, index) => {
            const selected = planOptions.find((option) => option.materialId === row.materialId);
            return (
              <div key={index} className={`rounded-xl border p-3 space-y-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Material {index + 1}</span>
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index))}
                    disabled={rows.length === 1 || saving}
                    className="text-[10px] font-bold text-rose-500 disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <label className="sm:col-span-6 block">
                    <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Material</span>
                    <select
                      value={row.isNew ? "NEW" : row.materialId}
                      onChange={(event) => {
                        const value = event.target.value;
                        const opt = planOptions.find((o) => o.materialId === value);
                        update(index, "isNew", value === "NEW");
                        update(index, "materialId", value === "NEW" ? "" : value);
                        if (value !== "NEW" && opt) {
                          update(index, "itemName", opt.materialName);
                          update(index, "unit", opt.unit);
                        }
                      }}
                      className={`${inputClass(isDark)} mt-1`}
                      disabled={saving}
                    >
                      <option value="">Select from planÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</option>
                      {planOptions.map((option) => (
                        <option key={option.materialId} value={option.materialId}>
                          {option.materialName} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {Number(option.availableToAllocate).toLocaleString()} {option.unit} available
                        </option>
                      ))}
                      <option value="NEW">New material (not in plan)</option>
                    </select>
                  </label>
                  {row.isNew ? (
                    <>
                      <label className="sm:col-span-3 block">
                        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Item name</span>
                        <input value={row.itemName} onChange={(event) => update(index, "itemName", event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="e.g. Rebar 12mm" disabled={saving} />
                      </label>
                      <label className="sm:col-span-1 block">
                        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Unit</span>
                        <input value={row.unit} onChange={(event) => update(index, "unit", event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="m" disabled={saving} />
                      </label>
                    </>
                  ) : (
                    <label className="sm:col-span-3 block">
                      <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Unit</span>
                      <input value={selected?.unit || row.unit || ""} className={`${inputClass(isDark)} mt-1`} readOnly disabled />
                    </label>
                  )}
                  <label className="sm:col-span-2 block">
                    <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Required qty</span>
                    <input type="number" min="0" step="0.01" value={row.quantity} onChange={(event) => update(index, "quantity", event.target.value)} className={`${inputClass(isDark)} mt-1 tabular-nums`} placeholder="0" disabled={saving} />
                  </label>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, { materialId: "", itemName: "", unit: "", quantity: "", isNew: false }])}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Add another material
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Required date</span>
              <input type="date" value={requiredDate} onChange={(event) => setRequiredDate(event.target.value)} className={`${inputClass(isDark)} mt-1`} disabled={saving} />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Priority</span>
              <select value={urgency} onChange={(event) => setUrgency(event.target.value)} className={`${inputClass(isDark)} mt-1`} disabled={saving}>
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="EMERGENCY">Emergency</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Reason / notes</span>
            <textarea rows={2} value={justification} onChange={(event) => setJustification(event.target.value)} className={`${inputClass(isDark)} mt-1 resize-none`} placeholder="Why are these materials needed?" disabled={saving} />
          </label>

          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? "SavingÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦" : editing ? "Save changes" : "Submit request"}
          </button>
        </footer>
      </form>
    </div>
  );
}
function UsageModal({ activities = [], initialActivityId = "", materials: initialMaterials = [], isDark, onClose, onSubmit }) {
  const [activityId, setActivityId] = useState(initialActivityId || activities[0]?.id || "");
  const [activityMaterials, setActivityMaterials] = useState(initialMaterials);
  const [loadingMats, setLoadingMats] = useState(false);
  const usable = activityMaterials.filter((item) => item.remaining > 0);
  const [rows, setRows] = useState(() =>
    usable.map((item) => ({ materialId: item.materialId, used: "", damaged: "", returned: "" }))
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleActivityChange = async (nextId) => {
    setActivityId(nextId);
    setError("");
    if (!nextId) {
      setActivityMaterials([]);
      setRows([]);
      return;
    }
    setLoadingMats(true);
    const res = await siteEngineerService.getActivityMaterials(nextId);
    setLoadingMats(false);
    const nextMats = res.success ? res.data?.materials || [] : [];
    setActivityMaterials(nextMats);
    setRows(
      nextMats
        .filter((item) => item.remaining > 0)
        .map((item) => ({ materialId: item.materialId, used: "", damaged: "", returned: "" }))
    );
  };

  const update = (materialId, field, value) =>
    setRows((prev) => prev.map((row) => (row.materialId === materialId ? { ...row, [field]: value } : row)));

  const submit = async (submitEvent) => {
    submitEvent.preventDefault();
    setError("");
    if (!activityId) return setError("Select an activity.");
    const lines = rows
      .map((row) => ({
        materialId: row.materialId,
        quantity: Number(row.used) || 0,
        wastedQuantity: Number(row.damaged) || 0,
        returnedQuantity: Number(row.returned) || 0,
      }))
      .filter((line) => line.quantity > 0 || line.wastedQuantity > 0 || line.returnedQuantity > 0);
    if (lines.length === 0) return setError("Enter a used, damaged or returned quantity.");
    setSaving(true);
    const result = await onSubmit(activityId, { items: lines, notes: note.trim() || undefined });
    setSaving(false);
    if (result.success) onClose();
    else setError(result.error || "Unable to record material usage.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form onSubmit={submit} className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Record material usage</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Select an activity and record used, damaged, or returned quantities.</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 space-y-3">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Select Activity</span>
            <select
              value={activityId}
              onChange={(event) => handleActivityChange(event.target.value)}
              className={`${inputClass(isDark)} mt-1`}
              disabled={saving}
              required
            >
              <option value="">Select an activityÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>{act.title || act.name}</option>
              ))}
            </select>
          </label>
          {loadingMats ? (
            <p className="text-xs text-slate-500 py-4 text-center">Loading activity materialsÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</p>
          ) : usable.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No available allocated materials for this activity.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead>
                  <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Material</th>
                    <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Remaining</th>
                    <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Used</th>
                    <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Damaged</th>
                    <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Returned</th>
                  </tr>
                </thead>
                <tbody>
                  {usable.map((material) => {
                    const row = rows.find((item) => item.materialId === material.materialId) || {};
                    return (
                      <tr key={material.materialId} className={`border-b ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                        <td className="py-2.5 px-2 font-bold">
                          {material.materialName}
                          <span className="ml-1 text-[10px] font-semibold text-slate-400">{material.unit}</span>
                        </td>
                        <td className="py-2.5 px-2 tabular-nums">{formatQty(material.remaining)}</td>
                        {["used", "damaged", "returned"].map((field) => (
                          <td key={field} className="py-2 px-1.5">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={row[field] ?? ""}
                              onChange={(event) => update(material.materialId, field, event.target.value)}
                              className={`${inputClass(isDark)} !px-2 !py-1.5 tabular-nums`}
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
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Note</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="Work activity or location" />
          </label>
          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={saving || usable.length === 0} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Record usage
          </button>
        </footer>
      </form>
    </div>
  );
}
function MaterialDetailModal({ material, history = [], currency = "ETB", isDark, onClose }) {
  const items = history.filter((h) => h.materialId === material.materialId);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">{material.materialName}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{material.materialCode || "Material"} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {material.unit}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Allocated</p>
              <p className="font-black">{formatQty(material.totalApproved)} {material.unit}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Received</p>
              <p className="font-black">{formatQty(material.received)} {material.unit}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Used</p>
              <p className="font-black">{formatQty(material.used)} {material.unit}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Available</p>
              <p className="font-black text-emerald-600">{formatQty(material.remaining)} {material.unit}</p>
            </div>
          </div>
          <div className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
            <span>Procurement Unit Price: <strong>{material.unitPrice > 0 ? `${Number(material.unitPrice).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</strong></span>
            <span>Usage Cost: <strong>{material.usageCost > 0 ? `${Number(material.usageCost).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</strong></span>
          </div>
          <div>
            <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-2">Stock History</h3>
            {items.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No stock movements recorded yet for this material.</p>
            ) : (
              <div className="space-y-1.5">
                {items.map((h) => (
                  <div key={h.id} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <div>
                      <p className="font-bold">{h.type} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {formatQty(h.quantity)} {h.unit}</p>
                      <p className="text-[10px] text-slate-500">{h.activityTitle || h.source || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {h.recordedBy || "System"}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">{formatDate(h.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RequestViewModal({ row, currency = "ETB", isDark, onClose }) {
  const { request, delivery, displayStatus } = row;
  const items = request?.items || [];
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">{row.materialLabel}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {request ? `${request.requestNumber} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${request.activityTitle || "Activity"}` : delivery?.deliveryNumber}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Requested</p>
              <p className="font-black">{row.requestedText}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Approved</p>
              <p className="font-black">{row.approvedText}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Delivered</p>
              <p className="font-black">{row.deliveredText}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Status</p>
              <p className="font-black">{displayStatus}</p>
            </div>
          </div>
          {request && (
            <div className="space-y-2">
              {request.requiredDate && <p><strong>Required date:</strong> {formatDate(request.requiredDate)}</p>}
              {request.urgency && <p><strong>Priority:</strong> {request.urgency}</p>}
              {request.justification && <p><strong>Reason / notes:</strong> {request.justification}</p>}
              {request.reviewNotes && <p><strong>PM review notes:</strong> {request.reviewNotes}</p>}
              {request.rejectionReason && (
                <div className={`rounded-xl border p-3 ${isDark ? "border-rose-900 bg-rose-950/30 text-rose-300" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                  <p className="font-bold">Rejection Reason</p>
                  <p className="mt-0.5">{request.rejectionReason}</p>
                </div>
              )}
              {items.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Requested Items</p>
                  {items.map((it) => (
                    <div key={it.id} className={`flex items-center justify-between rounded-lg border px-3 py-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                      <span className="font-bold">{it.itemName}</span>
                      <span>Req: {formatQty(it.quantity)} {it.unit} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· App: {it.approvedQuantity != null ? `${formatQty(it.approvedQuantity)} ${it.unit}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {delivery && (
            <div className={`rounded-xl border p-3 space-y-1.5 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Delivery &amp; Receipt Report</p>
              <p><strong>Delivery #:</strong> {delivery.deliveryNumber} {delivery.poNumber ? `(PO ${delivery.poNumber})` : ""}</p>
              <p><strong>Unit price:</strong> {delivery.unitPrice > 0 ? `${Number(delivery.unitPrice).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· <strong>Total delivery cost:</strong> {delivery.deliveryCost > 0 ? `${Number(delivery.deliveryCost).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</p>
              <p><strong>Accepted:</strong> {formatQty(delivery.acceptedQuantity)} {delivery.unit} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· <strong>Damaged:</strong> {formatQty(delivery.damagedQuantity)} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· <strong>Missing:</strong> {formatQty(delivery.missingQuantity)}</p>
              {delivery.receivedCondition && <p><strong>Condition:</strong> {delivery.receivedCondition}</p>}
              {delivery.actualDeliveryDate && <p><strong>Receipt date:</strong> {formatDate(delivery.actualDeliveryDate)}</p>}
              {delivery.inspectionNotes && <p><strong>Receipt report:</strong> {delivery.inspectionNotes}</p>}
              {delivery.discrepancyReason && <p className="text-rose-600 dark:text-rose-400"><strong>Discrepancy:</strong> {delivery.discrepancyReason}</p>}
              {Array.isArray(delivery.documents) && delivery.documents.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {delivery.documents.map((doc, idx) => (
                    <a key={idx} href={doc} target="_blank" rel="noreferrer" className="text-teal-600 dark:text-teal-400 font-bold hover:underline">Photo / Attachment {idx + 1}</a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ConfirmDeliveryModal({ delivery, approvedQuantity, currency = "ETB", isDark, onClose, onConfirmed }) {
  const [received, setReceived] = useState(String(delivery.remainingToReceive || ""));
  const [damaged, setDamaged] = useState("");
  const [missing, setMissing] = useState("");
  const [receivedCondition, setReceivedCondition] = useState("Good");
  const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const receivedQty = Number(received) || 0;
    const damagedQty = Number(damaged) || 0;
    const missingQty = Number(missing) || 0;
    if (receivedQty <= 0) return setError("Enter the quantity that actually arrived.");
    if (receivedQty > delivery.remainingToReceive) return setError(`Received quantity cannot exceed ${formatQty(delivery.remainingToReceive)} ${delivery.unit}.`);
    if (damagedQty < 0 || missingQty < 0) return setError("Damaged and missing quantities cannot be negative.");
    if (damagedQty + missingQty > receivedQty) return setError("Damaged plus missing cannot exceed received quantity.");
    if ((damagedQty > 0 || missingQty > 0) && !reason.trim()) return setError("Explain the damaged or missing quantity.");
    setSaving(true);
    const result = await siteEngineerService.confirmMaterialDelivery(delivery.id, {
      receivedQuantity: receivedQty,
      damagedQuantity: damagedQty,
      missingQuantity: missingQty,
      receivedCondition,
      receivedDate,
      notes: notes.trim() || undefined,
      attachmentUrl: attachmentUrl.trim() || undefined,
      discrepancyReason: reason.trim() || undefined,
    });
    setSaving(false);
    if (result.success) {
      onConfirmed?.(result.message || "Delivery confirmed and stock updated.");
      onClose();
    } else setError(result.error || "Unable to confirm delivery.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form onSubmit={submit} className={`relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Receive Material</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{delivery.deliveryNumber} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {delivery.materialName}</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Material</p>
              <p className="font-black truncate">{delivery.materialName}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Approved qty</p>
              <p className="font-black">{formatQty(approvedQuantity ?? delivery.orderedQuantity)} {delivery.unit}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Delivered qty</p>
              <p className="font-black">{formatQty(delivery.orderedQuantity)} {delivery.unit}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Unit price</p>
              <p className="font-black">{delivery.unitPrice > 0 ? `${Number(delivery.unitPrice).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Total delivery cost</p>
              <p className="font-black">{delivery.deliveryCost > 0 ? `${Number(delivery.deliveryCost).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Delivery date</p>
              <p className="font-black">{formatDate(delivery.expectedDeliveryDate || delivery.actualDeliveryDate)}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Actual received qty</span>
              <input type="number" min="0" step="0.01" value={received} onChange={(event) => setReceived(event.target.value)} className={`${inputClass(isDark)} mt-1 tabular-nums`} required />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Damaged</span>
              <input type="number" min="0" step="0.01" value={damaged} onChange={(event) => setDamaged(event.target.value)} className={`${inputClass(isDark)} mt-1 tabular-nums`} />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Missing</span>
              <input type="number" min="0" step="0.01" value={missing} onChange={(event) => setMissing(event.target.value)} className={`${inputClass(isDark)} mt-1 tabular-nums`} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Material condition</span>
              <select value={receivedCondition} onChange={(event) => setReceivedCondition(event.target.value)} className={`${inputClass(isDark)} mt-1`}>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Damaged">Damaged</option>
                <option value="Partial">Partial</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Receipt date</span>
              <input type="date" value={receivedDate} onChange={(event) => setReceivedDate(event.target.value)} className={`${inputClass(isDark)} mt-1`} required />
            </label>
          </div>
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Receipt report</span>
            <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className={`${inputClass(isDark)} mt-1 resize-none`} placeholder="Summary of delivery inspection and condition" />
          </label>
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Discrepancy reason</span>
            <input value={reason} onChange={(event) => setReason(event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="Required for damaged or missing quantity" />
          </label>
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Supporting photo URL (optional)</span>
            <input value={attachmentUrl} onChange={(event) => setAttachmentUrl(event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="https://..." />
          </label>
          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60">
            {saving ? "ConfirmingÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦" : "Confirm Receipt"}
          </button>
        </footer>
      </form>
    </div>
  );
}
export default function SEMaterialManagementPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [activities, setActivities] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedActivityId, setSelectedActivityId] = useState("");
  const [tab, setTab] = useState(() => {
    const requestedTab = searchParams.get("tab");
    return ["allocations", "requests", "usage"].includes(requestedTab)
      ? requestedTab
      : "allocations";
  });
  const [activityData, setActivityData] = useState(null);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");

  const loadMeta = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [projectResponse, activityResponse] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getActivities(),
      ]);
      const projectList = projectResponse.success ? projectResponse.data?.projects || [] : [];
      const activityList = activityResponse.success ? activityResponse.data || [] : [];
      setProjects(projectList);
      setActivities(activityList);

      const requestedActivity = searchParams.get("activityId");
      const nextProjectId = selectedProjectId || projectList[0]?.id || "";
      const nextActivity =
        activityList.find((activity) => activity.id === requestedActivity) ||
        activityList.find((activity) => (activity.projectId || activity.project?.id) === nextProjectId) ||
        activityList[0];

      setSelectedProjectId(nextProjectId);
      setSelectedActivityId(nextActivity?.id || "");
      if (nextActivity) {
        const data = await siteEngineerService.getActivityMaterials(nextActivity.id);
        if (data.success) setActivityData(data.data);
        else setError(data.error);
      }
    } catch {
      setError("Unable to load material data.");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, searchParams]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    if (!selectedActivityId) return;
    let active = true;
    (async () => {
      const [materials, materialRequests] = await Promise.all([
        siteEngineerService.getActivityMaterials(selectedActivityId),
        siteEngineerService.getActivityMaterialRequests(),
      ]);
      if (!active) return;
      if (materials.success) setActivityData(materials.data);
      else setError(materials.error);
      if (materialRequests.success) setRequests(materialRequests.data || []);
    })();
    return () => {
      active = false;
    };
  }, [selectedActivityId]);

  useEffect(() => {
    if (!selectedProjectId) return;
    let active = true;
    siteEngineerService.getMaterialDeliveries().then((response) => {
      if (!active) return;
      if (response.success) {
        const projectId = selectedProjectId;
        setDeliveries((response.data || []).filter((delivery) => !projectId || delivery.projectId === projectId));
      } else {
        setDeliveries([]);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedProjectId]);

  const project = projects.find((item) => item.id === selectedProjectId) || null;
  const activitiesForProject = activities.filter((activity) => (activity.projectId || activity.project?.id) === selectedProjectId);
  const materials = activityData?.materials || [];
  const planOptions = activityData?.planOptions || [];
  const pendingRequests = requests.filter((request) => ACTIONABLE.has(request.status));
  const totalAllocated = materials.reduce((sum, item) => sum + Number(item.totalApproved || 0), 0);
  const totalUsed = materials.reduce((sum, item) => sum + Number(item.used || 0), 0);
  const totalAvailable = materials.reduce((sum, item) => sum + Math.max(0, Number(item.remaining || 0)), 0);
  const currency = project?.currency || "ETB";

  const openRequest = (initialRequest = null) => setModal({ type: "request", initialRequest });
  const openViewRow = (row) => setModal({ type: "view", row });
  const openDetail = (material) => setModal({ type: "detail", material });
  const openUsage = () => setModal({ type: "usage" });
  const openDelivery = (delivery, approvedQuantity = null) => setModal({ type: "delivery", delivery, approvedQuantity });

  const submitRequest = async () => {
    const [materials, materialRequests] = await Promise.all([
      siteEngineerService.getActivityMaterials(selectedActivityId),
      siteEngineerService.getActivityMaterialRequests(),
    ]);
    if (materials.success) setActivityData(materials.data);
    if (materialRequests.success) setRequests(materialRequests.data || []);
    setNotice("Material request submitted for approval.");
    window.setTimeout(() => setNotice(""), 3500);
  };

  const cancelRequest = async (requestId) => {
    const response = await siteEngineerService.cancelActivityMaterialRequest(requestId);
    if (response.success) {
      setRequests(response.data || []);
      setNotice("Material request cancelled.");
      window.setTimeout(() => setNotice(""), 3500);
    } else {
      setNotice(response.error || "Unable to cancel request.");
      window.setTimeout(() => setNotice(""), 3500);
    }
  };

  const confirmDelivery = async () => {
    const [materials, deliveriesResponse] = await Promise.all([
      siteEngineerService.getActivityMaterials(selectedActivityId),
      siteEngineerService.getMaterialDeliveries(),
    ]);
    if (materials.success) setActivityData(materials.data);
    if (deliveriesResponse.success) {
      setDeliveries((deliveriesResponse.data || []).filter((item) => item.projectId === selectedProjectId));
    }
    setNotice("Delivery confirmed and stock updated.");
    window.setTimeout(() => setNotice(""), 3500);
  };

  const requestRows = (() => {
    const rows = [];
    const usedDeliveryIds = new Set();
    const projectRequests = requests.filter((r) => !selectedProjectId || r.projectId === selectedProjectId);
    for (const req of projectRequests) {
      const linkedDeliveries = deliveries.filter((d) => d.materialRequestId === req.id);
      linkedDeliveries.forEach((d) => usedDeliveryIds.add(d.id));
      const firstItem = req.items?.[0];
      const requestedQty = (req.items || []).reduce((sum, it) => sum + Number(it.quantity || 0), 0);
      const approvedQty = (req.items || []).some((it) => it.approvedQuantity !== null && it.approvedQuantity !== undefined)
        ? (req.items || []).reduce((sum, it) => sum + Number(it.approvedQuantity || 0), 0)
        : null;
      const deliveredQty = linkedDeliveries.reduce((sum, d) => sum + Number(d.orderedQuantity || 0), 0);
      const activeDelivery = linkedDeliveries.find((d) => Number(d.remainingToReceive) > 0) || linkedDeliveries[0] || null;

      let displayStatus = "Pending";
      if (req.status === "REJECTED") displayStatus = "Rejected";
      else if (req.status === "CANCELLED") displayStatus = "Cancelled";
      else if (activeDelivery) {
        if (activeDelivery.inspectionStatus === "CONFIRMED" && Number(activeDelivery.remainingToReceive) <= 0) {
          displayStatus = "Confirmed";
        } else if (Number(activeDelivery.confirmedQuantity || 0) > 0 && Number(activeDelivery.remainingToReceive) > 0) {
          displayStatus = "Partially Received";
        } else {
          displayStatus = "Delivered";
        }
      } else if (["SENT_TO_PROCUREMENT", "PROCESSING"].includes(req.status) || ["ORDERED", "IN_TRANSIT", "PROCESSING"].includes(req.procurementStatus)) {
        displayStatus = "Processing";
      } else if (req.status === "PARTIALLY_APPROVED") displayStatus = "Partially Approved";
      else if (req.status === "APPROVED") displayStatus = "Approved";

      rows.push({
        key: `req-${req.id}`,
        request: req,
        delivery: activeDelivery,
        materialLabel: (req.items || []).map((i) => i.itemName).join(", ") || "Material",
        unit: firstItem?.unit || activeDelivery?.unit || "",
        requestedText: `${formatQty(requestedQty)} ${firstItem?.unit || ""}`.trim(),
        approvedQuantity: approvedQty,
        approvedText: approvedQty === null ? "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â" : `${formatQty(approvedQty)} ${firstItem?.unit || ""}`.trim(),
        deliveredText: `${formatQty(deliveredQty)} ${firstItem?.unit || activeDelivery?.unit || ""}`.trim(),
        displayStatus,
      });
    }
    for (const d of deliveries) {
      if (usedDeliveryIds.has(d.id)) continue;
      const displayStatus =
        d.inspectionStatus === "CONFIRMED" && Number(d.remainingToReceive) <= 0
          ? "Confirmed"
          : Number(d.confirmedQuantity || 0) > 0 && Number(d.remainingToReceive) > 0
            ? "Partially Received"
            : "Delivered";
      rows.push({
        key: `del-${d.id}`,
        request: null,
        delivery: d,
        materialLabel: d.materialName,
        unit: d.unit,
        requestedText: "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â",
        approvedQuantity: d.orderedQuantity,
        approvedText: `${formatQty(d.orderedQuantity)} ${d.unit}`,
        deliveredText: `${formatQty(d.orderedQuantity)} ${d.unit}`,
        displayStatus,
      });
    }
    return rows;
  })();
  const {
    page: requestsPage,
    setPage: setRequestsPage,
    pageSize: requestsPageSize,
    setPageSize: setRequestsPageSize,
    totalPages: requestsTotalPages,
    paginatedItems: pagedRequestRows,
  } = usePagination(requestRows, {
    initialPageSize: 5,
    resetKey: `${selectedProjectId}|${selectedActivityId}|${requests.length}|${deliveries.length}`,
  });
  const tabs = [
    { key: "allocations", label: "Allocated Materials", icon: Package },
    { key: "requests", label: "Requests", icon: ClipboardList },
    { key: "usage", label: "Usage", icon: Truck },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Materials</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Review allocations, request additional materials, record usage and confirm deliveries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(event) => {
              setSelectedProjectId(event.target.value);
              setSelectedActivityId("");
              setActivityData(null);
              setRequests([]);
              setDeliveries([]);
            }}
            className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"}`}
          >
            {projects.map((item) => (
              <option key={item.id} value={item.id}>{item.projectName || item.name}</option>
            ))}
          </select>
          <button
            onClick={loadMeta}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

          <KpiGrid>
            <KpiCard
              icon={Package}
              label="Allocated Materials"
              value={materials.length}
              hint={`${formatQty(totalAllocated)} total approved`}
              tone="blue"
            />
            <KpiCard
              icon={Boxes}
              label="Available Materials"
              value={formatQty(totalAvailable)}
              hint="Remaining on this activity"
              tone="emerald"
            />
            <KpiCard
              icon={ClipboardCheck}
              label="Pending Requests"
              value={pendingRequests.length}
              hint="Awaiting Project Manager"
              tone={pendingRequests.length > 0 ? "amber" : "slate"}
            />
            <KpiCard
              icon={History}
              label="Materials Used"
              value={formatQty(totalUsed)}
              hint="Recorded consumption"
              tone="violet"
            />
          </KpiGrid>

          {notice && (
            <div className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${isDark ? "bg-emerald-950/40 border-emerald-900 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>
              {notice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</label>
            <select
              value={selectedActivityId}
              onChange={(event) => setSelectedActivityId(event.target.value)}
              disabled={activitiesForProject.length === 0}
              className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 min-w-[240px] ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"}`}
            >
              {activitiesForProject.length === 0 ? <option value="">No activities</option> : activitiesForProject.map((activity) => (
                <option key={activity.id} value={activity.id}>{activity.title || activity.activityDescription || activity.name || activity.id}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black border transition ${
                    active
                      ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                      : isDark
                        ? "bg-[#0d1c33] border-slate-800 text-slate-300 hover:bg-slate-800"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {item.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className={`rounded-2xl border p-12 flex flex-col items-center justify-center text-slate-500 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mb-2" />
              <span className="text-xs font-semibold">Loading materials...</span>
            </div>
          ) : error ? (
            <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <Package className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-bold mt-2">Unable to load materials</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
            </div>
          ) : (
            <>
              {tab === "allocations" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black tracking-tight">Allocated materials</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Materials approved for this activity. Stock updates automatically after receipt confirmation and usage.</p>
                </div>
                <button onClick={() => openRequest(null)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700">
                  <Plus className="w-3.5 h-3.5" /> Request Material
                </button>
              </div>
              <div className={panelClass(isDark)}>
                {materials.length === 0 ? (
                  <div className="p-10 text-center">
                    <Package className="w-6 h-6 mx-auto text-slate-400" />
                    <p className="text-sm font-bold mt-2">No materials allocated</p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">Ask your Project Manager to allocate materials, or request additional quantities.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                          <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Material</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Allocated</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Received</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Used</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Damaged</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Available</th>
                          <th className="px-5 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {materials.map((item) => (
                          <tr key={item.allocationId || item.materialId} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                            <td className="px-5 py-3">
                              <p className="text-xs font-bold">{item.materialName}</p>
                              <p className="text-[10px] font-semibold text-slate-400">{item.materialCode} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {item.unit}</p>
                            </td>
                            <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">{formatQty(item.totalApproved)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.received)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.used)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums text-rose-600">{formatQty(item.wasted)}</td>
                            <td className={`px-3 py-3 text-right text-xs font-bold tabular-nums ${item.remaining > 0 ? "text-emerald-600" : "text-slate-400"}`}>{formatQty(item.remaining)}</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openDetail(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                <History className="w-3 h-3" /> History
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          {tab === "requests" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black tracking-tight">Request history</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Send requests, track procurement progress, and receive delivered materials.</p>
                </div>
                <button onClick={() => openRequest(null)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700">
                  <Plus className="w-3.5 h-3.5" /> Request Material
                </button>
              </div>

              <div className={panelClass(isDark)}>
                {requestRows.length === 0 ? (
                  <div className="p-10 text-center">
                    <ClipboardList className="w-6 h-6 mx-auto text-slate-400" />
                    <p className="text-sm font-bold mt-2">No material requests</p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">Click + Request Material to submit a request for an activity.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                          <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Material</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Requested</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Approved</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Delivered</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Status</th>
                          <th className="px-5 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedRequestRows.map((row) => {
                          const st = row.displayStatus;
                          const badgeStyle =
                            st === "Confirmed" ? REQUEST_STATUS_STYLES.APPROVED :
                            st === "Delivered" ? "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900" :
                            st === "Partially Received" ? REQUEST_STATUS_STYLES.PARTIALLY_APPROVED :
                            st === "Processing" ? REQUEST_STATUS_STYLES.SENT_TO_PROCUREMENT :
                            st === "Partially Approved" ? REQUEST_STATUS_STYLES.PARTIALLY_APPROVED :
                            st === "Approved" ? REQUEST_STATUS_STYLES.APPROVED :
                            st === "Rejected" ? REQUEST_STATUS_STYLES.REJECTED :
                            st === "Cancelled" ? REQUEST_STATUS_STYLES.CANCELLED :
                            REQUEST_STATUS_STYLES.PENDING;
                          return (
                            <tr key={row.key} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                              <td className="px-5 py-3">
                                <p className="text-xs font-bold">{row.materialLabel}</p>
                                <p className="text-[10px] font-semibold text-slate-400">
                                  {row.request ? `${row.request.requestNumber} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${row.request.activityTitle || "Activity"}` : row.delivery?.deliveryNumber}
                                </p>
                              </td>
                              <td className="px-3 py-3 text-right text-xs tabular-nums">{row.requestedText}</td>
                              <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{row.approvedText}</td>
                              <td className="px-3 py-3 text-right text-xs tabular-nums">{row.deliveredText}</td>
                              <td className="px-3 py-3">
                                <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${badgeStyle}`}>
                                  {st}
                                </span>
                              </td>
                              <td className="px-5 py-3">
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openViewRow(row)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                  >
                                    <Eye className="w-3 h-3" />
                                    {st === "Confirmed" ? "View receipt report" : st === "Rejected" ? "View rejection reason" : "View"}
                                  </button>
                                  {st === "Pending" && row.request && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openRequest(row.request)}
                                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-teal-200 dark:border-teal-900 text-teal-600 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => cancelRequest(row.request.id)}
                                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  )}
                                  {(st === "Delivered" || st === "Partially Received") && row.delivery && (
                                    <button
                                      type="button"
                                      onClick={() => openDelivery(row.delivery, row.approvedQuantity)}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                                    >
                                      {st === "Partially Received" ? "Receive remaining" : "Receive"}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {requestRows.length > 0 && (
                  <div className="px-4 border-t border-slate-200/70 dark:border-slate-800">
                    <Pagination
                      page={requestsPage}
                      totalPages={requestsTotalPages}
                      totalItems={requestRows.length}
                      pageSize={requestsPageSize}
                      onPageChange={setRequestsPage}
                      onPageSizeChange={setRequestsPageSize}
                      itemLabel="material requests"
                      isDark={isDark}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          {tab === "usage" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black tracking-tight">Material usage &amp; expenditure</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Record consumption against this activity. Usage is validated against confirmed site stock and updates expenditure.</p>
                </div>
                <button onClick={openUsage} disabled={activitiesForProject.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50">
                  <Plus className="w-3.5 h-3.5" /> Record Usage
                </button>
              </div>

              {activityData?.budgetSummary && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className={`rounded-2xl border p-3.5 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                    <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned Material Budget</p>
                    <p className="text-base font-black tabular-nums mt-0.5">{Number(activityData.budgetSummary.plannedMaterialBudget || 0).toLocaleString()} {currency}</p>
                  </div>
                  <div className={`rounded-2xl border p-3.5 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                    <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Actual Expenditure</p>
                    <p className="text-base font-black tabular-nums mt-0.5 text-teal-600 dark:text-teal-400">{Number(activityData.budgetSummary.actualExpenditure || 0).toLocaleString()} {currency}</p>
                  </div>
                  <div className={`rounded-2xl border p-3.5 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                    <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Remaining Budget</p>
                    <p className="text-base font-black tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400">{Number(activityData.budgetSummary.remainingBudget || 0).toLocaleString()} {currency}</p>
                  </div>
                </div>
              )}

              <div className={panelClass(isDark)}>
                <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
                  <h3 className="text-sm font-black tracking-tight">Allocated material usage</h3>
                </div>
                {materials.length === 0 ? (
                  <p className="p-6 text-xs font-semibold text-slate-500">No allocations to record usage against.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                          <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Material</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Approved</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Used</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Damaged</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Available</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Usage Cost</th>
                          <th className="px-5 py-2.5" />
                        </tr>
                      </thead>
                      <tbody>
                        {materials.map((item) => (
                          <tr key={item.allocationId || item.materialId} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                            <td className="px-5 py-3 text-xs font-bold">{item.materialName}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.totalApproved)} {item.unit}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.used)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums text-rose-600">{formatQty(item.wasted)}</td>
                            <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">{formatQty(item.remaining)}</td>
                            <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{item.usageCost > 0 ? `${Number(item.usageCost).toLocaleString()} ${currency}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                onClick={openUsage}
                                disabled={item.remaining <= 0}
                                className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 disabled:opacity-40"
                              >
                                Record
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
            </>
          )}
      {modal?.type === "request" && (
        <RequestMaterialModal
          activities={activitiesForProject}
          initialActivityId={selectedActivityId}
          initialRequest={modal.initialRequest || null}
          planOptions={planOptions}
          isDark={isDark}
          onClose={() => setModal(null)}
          onSubmitted={submitRequest}
        />
      )}

      {modal?.type === "view" && (
        <RequestViewModal
          row={modal.row}
          currency={currency}
          isDark={isDark}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === "usage" && (
        <UsageModal
          activities={activitiesForProject}
          initialActivityId={selectedActivityId}
          materials={materials}
          isDark={isDark}
          onClose={() => setModal(null)}
          onSubmit={async (targetActivityId, payload) => {
            const usedQty = Number(payload?.quantity || 0);
            if (usedQty > 0 && targetActivityId === selectedActivityId) {
              setActivityData((prev) =>
                prev
                  ? {
                      ...prev,
                      materials: (prev.materials || []).map((m) =>
                        m.materialId === payload.materialId
                          ? {
                              ...m,
                              usedQuantity: Number(m.usedQuantity || 0) + usedQty,
                              availableQuantity: Math.max(0, Number(m.availableQuantity || 0) - usedQty),
                            }
                          : m
                      ),
                    }
                  : prev
              );
            }
            const result = await siteEngineerService.recordActivityMaterialUsage(targetActivityId, payload);
            if (result.success) {
              invalidateQueryCache("se:dashboard");
              if (targetActivityId) setSelectedActivityId(targetActivityId);
              siteEngineerService.getActivityMaterials(targetActivityId || selectedActivityId).then((refreshed) => {
                if (refreshed.success) setActivityData(refreshed.data);
              });
              setNotice("Material usage recorded.");
              window.setTimeout(() => setNotice(""), 3500);
            }
            return result;
          }}
        />
      )}

      {modal?.type === "detail" && (
        <MaterialDetailModal
          material={modal.material}
          history={activityData?.history || []}
          currency={currency}
          isDark={isDark}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === "delivery" && (
        <ConfirmDeliveryModal
          delivery={modal.delivery}
          approvedQuantity={modal.approvedQuantity}
          currency={currency}
          isDark={isDark}
          onClose={() => setModal(null)}
          onConfirmed={confirmDelivery}
        />
      )}
    </div>
  );
}