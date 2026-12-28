import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Truck,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";

const REQUEST_STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  SENT_TO_PROCUREMENT: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-900",
  FULFILLED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const ACTIONABLE = new Set(["PENDING", "CHANGES_REQUESTED"]);

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
  }`;

const panelClass = (isDark) =>
  `rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`;

function RequestMaterialModal({ activityId, planOptions, isDark, onClose, onSubmitted }) {
  const [rows, setRows] = useState([{ materialId: "", itemName: "", unit: "", quantity: "", isNew: false }]);
  const [urgency, setUrgency] = useState("NORMAL");
  const [justification, setJustification] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const update = (index, field, value) =>
    setRows((prev) => prev.map((row, rowIndex) => (rowIndex === index ? { ...row, [field]: value } : row)));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const items = rows
      .map((row) => {
        const quantity = Number(row.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) return null;
        if (row.isNew) {
          if (row.itemName.trim().length < 2 || !row.unit.trim()) return null;
          return { itemName: row.itemName.trim(), unit: row.unit.trim(), quantity };
        }
        if (!row.materialId) return null;
        return { materialId: row.materialId, quantity, unit: rows.find((item) => item.materialId === row.materialId)?.unit };
      })
      .filter(Boolean);

    if (items.length === 0) {
      setError("Select at least one material with a quantity greater than zero.");
      return;
    }

    setSaving(true);
    const result = await siteEngineerService.submitActivityMaterialRequest(activityId, {
      items,
      urgency,
      justification: justification.trim() || undefined,
    });
    setSaving(false);
    if (result.success) {
      onSubmitted?.(result.message || "Material request submitted.");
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
            <h2 className="text-sm font-black tracking-tight">Request material</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Send additional materials to your Project Manager for approval.</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          {rows.map((row, index) => {
            const selected = planOptions.find((option) => option.materialId === row.materialId);
            return (
              <div key={index} className={`rounded-xl border p-3 space-y-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Item {index + 1}</span>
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
                  <label className="sm:col-span-8 block">
                    <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Material</span>
                    <select
                      value={row.isNew ? "NEW" : row.materialId}
                      onChange={(event) => {
                        const value = event.target.value;
                        update(index, "isNew", value === "NEW");
                        update(index, "materialId", value === "NEW" ? "" : value);
                        if (value !== "NEW" && selected) {
                          update(index, "itemName", selected.materialName);
                          update(index, "unit", selected.unit);
                        }
                      }}
                      className={`${inputClass(isDark)} mt-1`}
                      disabled={saving}
                    >
                      <option value="">Select from plan…</option>
                      {planOptions.map((option) => (
                        <option key={option.materialId} value={option.materialId}>
                          {option.materialName} · {Number(option.availableToAllocate).toLocaleString()} {option.unit} available
                        </option>
                      ))}
                      <option value="NEW">New material (not in plan)</option>
                    </select>
                  </label>
                  {row.isNew ? (
                    <>
                      <label className="sm:col-span-3 block">
                        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Item name</span>
                        <input
                          value={row.itemName}
                          onChange={(event) => update(index, "itemName", event.target.value)}
                          className={`${inputClass(isDark)} mt-1`}
                          placeholder="e.g. Rebar 12mm"
                          disabled={saving}
                        />
                      </label>
                      <label className="sm:col-span-1 block">
                        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Unit</span>
                        <input
                          value={row.unit}
                          onChange={(event) => update(index, "unit", event.target.value)}
                          className={`${inputClass(isDark)} mt-1`}
                          placeholder="m"
                          disabled={saving}
                        />
                      </label>
                    </>
                  ) : (
                    <label className="sm:col-span-3 block">
                      <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Unit</span>
                      <input value={selected?.unit || ""} className={`${inputClass(isDark)} mt-1`} disabled />
                    </label>
                  )}
                  <label className="sm:col-span-3 block">
                    <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Quantity</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.quantity}
                      onChange={(event) => update(index, "quantity", event.target.value)}
                      className={`${inputClass(isDark)} mt-1 tabular-nums`}
                      placeholder="0"
                      disabled={saving}
                    />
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
            <Plus className="w-3.5 h-3.5" /> Add another item
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Urgency</span>
              <select value={urgency} onChange={(event) => setUrgency(event.target.value)} className={`${inputClass(isDark)} mt-1`} disabled={saving}>
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="EMERGENCY">Emergency</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Justification</span>
              <input
                value={justification}
                onChange={(event) => setJustification(event.target.value)}
                className={`${inputClass(isDark)} mt-1`}
                placeholder="Why are these materials needed?"
                disabled={saving}
              />
            </label>
          </div>

          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? "Submitting…" : "Submit request"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function UsageModal({ materials, isDark, onClose, onSubmit }) {
  const usable = materials.filter((item) => item.remaining > 0);
  const [rows, setRows] = useState(() =>
    usable.map((item) => ({ materialId: item.materialId, used: "", damaged: "", returned: "" }))
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const update = (materialId, field, value) =>
    setRows((prev) => prev.map((row) => (row.materialId === materialId ? { ...row, [field]: value } : row)));

  const submit = async (submitEvent) => {
    submitEvent.preventDefault();
    setError("");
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
    const result = await onSubmit({ items: lines, notes: note.trim() || undefined });
    setSaving(false);
    if (result.success) onClose();
    else setError(result.error || "Unable to record material usage.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form onSubmit={submit} className={`relative w-full max-w-2xl rounded-2xl border shadow-2xl ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Record material usage</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Used, damaged and returned quantities are checked against approved allocations.</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 space-y-3">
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
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Note</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="Work activity or location" />
          </label>
          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={saving || usable.length === 0} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Record usage
          </button>
        </footer>
      </form>
    </div>
  );
}

function ConfirmDeliveryModal({ delivery, isDark, onClose, onConfirmed }) {
  const [received, setReceived] = useState(String(delivery.remainingToReceive || ""));
  const [damaged, setDamaged] = useState("");
  const [missing, setMissing] = useState("");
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
      <form onSubmit={submit} className={`relative w-full max-w-lg rounded-2xl border shadow-2xl ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Confirm received delivery</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{delivery.deliveryNumber} · {delivery.materialName}</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Ordered</p>
              <p className="font-black">{formatQty(delivery.orderedQuantity)}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Remaining</p>
              <p className="font-black">{formatQty(delivery.remainingToReceive)}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Unit</p>
              <p className="font-black">{delivery.unit}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Received</span>
              <input type="number" min="0" step="0.01" value={received} onChange={(event) => setReceived(event.target.value)} className={`${inputClass(isDark)} mt-1 tabular-nums`} />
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
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Discrepancy reason</span>
            <input value={reason} onChange={(event) => setReason(event.target.value)} className={`${inputClass(isDark)} mt-1`} placeholder="Required for damaged or missing quantity" />
          </label>
          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60">
            {saving ? "Confirming…" : "Confirm receipt"}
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
  const [tab, setTab] = useState("allocations");
  const [activityData, setActivityData] = useState(null);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingActivity, setLoadingActivity] = useState(false);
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
    } catch (err) {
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
      setLoadingActivity(true);
      const [materials, materialRequests] = await Promise.all([
        siteEngineerService.getActivityMaterials(selectedActivityId),
        siteEngineerService.getActivityMaterialRequests(),
      ]);
      if (!active) return;
      if (materials.success) setActivityData(materials.data);
      else setError(materials.error);
      if (materialRequests.success) setRequests(materialRequests.data || []);
      setLoadingActivity(false);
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
  const selectedActivity = activities.find((activity) => activity.id === selectedActivityId) || null;
  const materials = activityData?.materials || [];
  const planOptions = activityData?.planOptions || [];
  const pendingRequests = requests.filter((request) => ACTIONABLE.has(request.status));
  const totalAllocated = materials.reduce((sum, item) => sum + Number(item.totalApproved || 0), 0);
  const totalUsed = materials.reduce((sum, item) => sum + Number(item.used || 0), 0);
  const totalAvailable = materials.reduce((sum, item) => sum + Math.max(0, Number(item.remaining || 0)), 0);
  const currency = project?.currency || "ETB";

  const openRequest = () => setModal({ type: "request" });
  const openUsage = () => setModal({ type: "usage" });
  const openDelivery = (delivery) => setModal({ type: "delivery", delivery });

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
            className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"}`}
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

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</label>
        <select
          value={selectedActivityId}
          onChange={(event) => setSelectedActivityId(event.target.value)}
          disabled={activitiesForProject.length === 0}
          className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 min-w-[240px] ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"}`}
        >
          {activitiesForProject.length === 0 ? <option value="">No activities</option> : activitiesForProject.map((activity) => (
            <option key={activity.id} value={activity.id}>{activity.title || activity.activityDescription || activity.name || activity.id}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <PageLoadingSkeleton isDark={isDark} kpiLabels={["Allocated", "Available", "Pending", "Used"]} message="Loading materials..." />
      ) : error ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <Package className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">Unable to load materials</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Allocated Materials</p>
              <p className="text-2xl font-black tabular-nums mt-1">{materials.length}</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">{formatQty(totalAllocated)} total approved</p>
            </div>
            <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Available Materials</p>
              <p className="text-2xl font-black tabular-nums mt-1">{formatQty(totalAvailable)}</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Remaining on this activity</p>
            </div>
            <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Pending Requests</p>
              <p className="text-2xl font-black tabular-nums mt-1">{pendingRequests.length}</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Awaiting Project Manager</p>
            </div>
            <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Materials Used</p>
              <p className="text-2xl font-black tabular-nums mt-1">{formatQty(totalUsed)}</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Recorded consumption</p>
            </div>
          </div>

          {notice && (
            <div className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${isDark ? "bg-emerald-950/40 border-emerald-900 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>
              {notice}
            </div>
          )}

          <div className={`flex items-center gap-1 border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 -mb-px ${
                    active ? "border-blue-600 text-blue-700 dark:text-blue-300" : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {item.label}
                </button>
              );
            })}
          </div>

          {tab === "allocations" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black tracking-tight">Allocated materials</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Materials approved for this activity.</p>
                </div>
                <button onClick={openRequest} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700">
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
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Planned</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Add. approved</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Total approved</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Used</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Damaged</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Remaining</th>
                        </tr>
                      </thead>
                      <tbody>
                        {materials.map((item) => (
                          <tr key={item.allocationId || item.materialId} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                            <td className="px-5 py-3">
                              <p className="text-xs font-bold">{item.materialName}</p>
                              <p className="text-[10px] font-semibold text-slate-400">{item.materialCode} · {item.unit}</p>
                            </td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.plannedQuantity)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.approvedAdditionalQuantity)}</td>
                            <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">{formatQty(item.totalApproved)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.used)}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums text-rose-600">{formatQty(item.wasted)}</td>
                            <td className={`px-3 py-3 text-right text-xs font-bold tabular-nums ${item.remaining > 0 ? "text-emerald-600" : "text-slate-400"}`}>{formatQty(item.remaining)}</td>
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
                  <h2 className="text-sm font-black tracking-tight">Material requests</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Requests you have raised across assigned activities.</p>
                </div>
                <button onClick={openRequest} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700">
                  <Plus className="w-3.5 h-3.5" /> Request Material
                </button>
              </div>
              <div className={panelClass(isDark)}>
                {requests.length === 0 ? (
                  <div className="p-10 text-center">
                    <ClipboardList className="w-6 h-6 mx-auto text-slate-400" />
                    <p className="text-sm font-bold mt-2">No material requests</p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">Submit a request and the Project Manager will review it.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                          <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Request</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Items</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Status</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Date</th>
                          <th className="px-5 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.map((request) => (
                          <tr key={request.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                            <td className="px-5 py-3">
                              <p className="font-mono text-[11px] font-bold">{request.requestNumber}</p>
                              <p className="text-[10px] font-semibold text-slate-400">{request.urgency || "NORMAL"}</p>
                            </td>
                            <td className="px-3 py-3 text-xs font-semibold">
                              <p className="max-w-[220px] truncate">{request.activityTitle || request.projectName || "—"}</p>
                            </td>
                            <td className="px-3 py-3 text-xs">
                              <p className="font-bold tabular-nums">{request.items?.length || 0}</p>
                              <p className="text-[10px] text-slate-400">
                                {(request.items || []).map((item) => `${formatQty(item.quantity)} ${item.unit} ${item.itemName}`).join(" · ")}
                              </p>
                            </td>
                            <td className="px-3 py-3">
                              <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${REQUEST_STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                                {request.status.replaceAll("_", " ")}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-[11px] font-semibold text-slate-500 whitespace-nowrap">{formatDate(request.createdAt)}</td>
                            <td className="px-5 py-3 text-right">
                              {ACTIONABLE.has(request.status) ? (
                                <button
                                  onClick={() => cancelRequest(request.id)}
                                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  Cancel
                                </button>
                              ) : (
                                <span className="text-[11px] font-semibold text-slate-400">—</span>
                              )}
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

          {tab === "usage" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black tracking-tight">Usage and deliveries</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Record consumption and confirm deliveries for this activity.</p>
                </div>
                <button onClick={openUsage} disabled={!materials.some((item) => item.remaining > 0)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50">
                  <Plus className="w-3.5 h-3.5" /> Record Usage
                </button>
              </div>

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
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Returned</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Remaining</th>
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
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(item.returned)}</td>
                            <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">{formatQty(item.remaining)}</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                onClick={openUsage}
                                disabled={item.remaining <= 0}
                                className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 disabled:opacity-40"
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

              <div className={panelClass(isDark)}>
                <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black tracking-tight">Deliveries</h3>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Confirm what actually arrived.</p>
                  </div>
                  <Truck className="w-4 h-4 text-slate-400" />
                </div>
                {deliveries.length === 0 ? (
                  <p className="p-6 text-xs font-semibold text-slate-500">No deliveries for this project.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                          <th className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Delivery</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Material</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Ordered</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Remaining</th>
                          <th className="px-3 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-400">Status</th>
                          <th className="px-5 py-2.5 text-right text-[10px] font-black uppercase tracking-wide text-slate-400">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deliveries.map((delivery) => (
                          <tr key={delivery.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                            <td className="px-5 py-3 font-mono text-[11px] font-bold">{delivery.deliveryNumber}</td>
                            <td className="px-3 py-3 text-xs font-semibold">{delivery.materialName}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(delivery.orderedQuantity)} {delivery.unit}</td>
                            <td className="px-3 py-3 text-right text-xs tabular-nums">{formatQty(delivery.remainingToReceive)}</td>
                            <td className="px-3 py-3 text-xs font-semibold">{delivery.deliveryStatus}</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                onClick={() => openDelivery(delivery)}
                                disabled={Number(delivery.remainingToReceive) <= 0}
                                className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40"
                              >
                                Confirm Receipt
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
          activityId={selectedActivityId}
          planOptions={planOptions}
          isDark={isDark}
          onClose={() => setModal(null)}
          onSubmitted={submitRequest}
        />
      )}

      {modal?.type === "usage" && (
        <UsageModal
          materials={materials}
          isDark={isDark}
          onClose={() => setModal(null)}
          onSubmit={async (payload) => {
            const result = await siteEngineerService.recordActivityMaterialUsage(selectedActivityId, payload);
            if (result.success) {
              const refreshed = await siteEngineerService.getActivityMaterials(selectedActivityId);
              if (refreshed.success) setActivityData(refreshed.data);
              setNotice("Material usage recorded.");
              window.setTimeout(() => setNotice(""), 3500);
            }
            return result;
          }}
        />
      )}

      {modal?.type === "delivery" && (
        <ConfirmDeliveryModal
          delivery={modal.delivery}
          isDark={isDark}
          onClose={() => setModal(null)}
          onConfirmed={confirmDelivery}
        />
      )}
    </div>
  );
}