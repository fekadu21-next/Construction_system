import { useEffect, useMemo, useState } from "react";
import { Loader2, Package, Send, Trash2, Truck, Users, X } from "lucide-react";
import { siteEngineerService } from "../../../services/siteEngineerService.js";

const TYPES = [
  { key: "MATERIAL", label: "Material", icon: Package },
  { key: "WORKFORCE", label: "Workforce", icon: Users },
  { key: "EQUIPMENT", label: "Equipment", icon: Truck },
];

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const TYPE_STYLES = {
  MATERIAL: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  WORKFORCE: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  EQUIPMENT: "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-900",
};

const inputClass = (isDark) =>
  `w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
    isDark
      ? "bg-slate-800/70 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
  }`;

const optionsForType = (options, type) => {
  if (type === "MATERIAL") return options.materials || [];
  if (type === "WORKFORCE") return options.workforce || [];
  return options.equipment || [];
};

export default function ResourceRequestModal({ activityId, isDark, onClose, onSubmitted }) {
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [type, setType] = useState("MATERIAL");
  const [resourceId, setResourceId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [rows, setRows] = useState([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    siteEngineerService.getActivityResourceOptions(activityId).then((result) => {
      if (!active) return;
      if (result.success) {
        setOptions(result.data);
        setResourceId(result.data?.materials?.[0]?.resourceId || "");
      } else {
        setLoadError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activityId]);

  const currentOptions = useMemo(() => optionsForType(options || {}, type), [options, type]);
  const selected = currentOptions.find((item) => item.resourceId === resourceId) || null;
  const unit = selected?.unit || "";

  const switchType = (nextType) => {
    setType(nextType);
    const nextOptions = optionsForType(options || {}, nextType);
    setResourceId(nextOptions[0]?.resourceId || "");
    setQuantity("");
    setError("");
  };

  const addRow = () => {
    setError("");
    if (!selected) return setError("Select a resource.");
    const value = Number(quantity);
    if (!Number.isFinite(value) || value <= 0) return setError("Enter a quantity greater than zero.");
    if (["WORKFORCE", "EQUIPMENT"].includes(type) && !Number.isInteger(value)) {
      return setError(type === "WORKFORCE" ? "Enter a whole number of workers." : "Enter a whole number of units.");
    }
    if (selected.availableQuantity > 0 && value > selected.availableQuantity) {
      return setError(`Only ${formatQty(selected.availableQuantity)} ${selected.unit} available.`);
    }
    if (rows.some((row) => row.type === type && row.resourceId === selected.resourceId)) {
      return setError("This resource is already in the request.");
    }

    setRows((current) => [
      ...current,
      {
        type,
        resourceId: selected.resourceId,
        resourceName: selected.resourceName,
        unit: selected.unit,
        quantity: value,
      },
    ]);
    setQuantity("");
  };

  const removeRow = (index) => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!rows.length) return setError("Add at least one resource item.");
    if (reason.trim().length < 3) return setError("Enter a short reason for the request.");

    setSaving(true);
    const result = await siteEngineerService.createActivityResourceRequest(activityId, {
      items: rows.map((row) => ({ type: row.type, resourceId: row.resourceId, quantity: row.quantity })),
      reason: reason.trim(),
    });
    setSaving(false);
    if (result.success) {
      onSubmitted?.(result.data);
      onClose();
    } else {
      setError(result.error || "Unable to submit the resource request.");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={submit}
        className={`relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Request resources</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Material, workforce or equipment. The Project Manager reviews each resource before fulfillment.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading resources...
          </div>
        ) : loadError ? (
          <p className="p-5 text-xs font-semibold text-rose-600 dark:text-rose-400">{loadError}</p>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {TYPES.map((item) => {
                const Icon = item.icon;
                const active = type === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => switchType(item.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${
                      active
                        ? "bg-blue-600 border-blue-600 text-white"
                        : isDark
                          ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {item.label}
                  </button>
                );
              })}
            </div>

            {currentOptions.length === 0 ? (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl p-3">
                {type === "MATERIAL"
                  ? "No materials in this project's plan. Ask the Project Manager to add materials first."
                  : type === "WORKFORCE"
                    ? "No active workers are registered in HR."
                    : "No available equipment is registered."}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_90px] gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {type === "MATERIAL" ? "From project plan" : type === "WORKFORCE" ? "Trade" : "Equipment"}
                  </label>
                  <select
                    value={resourceId}
                    onChange={(event) => setResourceId(event.target.value)}
                    className={inputClass(isDark)}
                    disabled={saving}
                  >
                    {currentOptions.map((item) => (
                      <option key={item.resourceId} value={item.resourceId}>
                        {item.resourceName}
                        {item.code ? ` (${item.code})` : ""}
                        {item.availableQuantity > 0 ? ` — ${formatQty(item.availableQuantity)} ${item.unit}` : ""}
                        {item.projectName ? ` · ${item.projectName}` : ""}
                      </option>
                    ))}
                  </select>
                  {selected && (
                    <p className="text-[10px] text-slate-500 mt-1">
                      {type === "EQUIPMENT"
                        ? `${selected.status?.replaceAll("_", " ") || "Available"}${selected.model ? ` · ${selected.model}` : ""}`
                        : `Available: ${formatQty(selected.availableQuantity)} ${selected.unit}`}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="0"
                    step={type === "MATERIAL" ? "0.01" : "1"}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    className={inputClass(isDark)}
                    placeholder="0"
                    disabled={saving}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Unit</label>
                  <input value={unit || "—"} readOnly className={`${inputClass(isDark)} opacity-70`} />
                </div>
              </div>
            )}

            {currentOptions.length > 0 && (
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                + Add item
              </button>
            )}

            <div>
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Items in this request ({rows.length})
              </p>
              {rows.length === 0 ? (
                <p className="text-[11px] text-slate-500">No items added yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {rows.map((row, index) => (
                    <div
                      key={`${row.type}-${row.resourceId}`}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                        isDark ? "border-slate-700 bg-slate-900/40" : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] font-black uppercase ${TYPE_STYLES[row.type]}`}>
                        {row.type}
                      </span>
                      <span className="flex-1 min-w-0 truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                        {row.resourceName}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                        {formatQty(row.quantity)} {row.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRow(index)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Reason</label>
              <textarea
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={inputClass(isDark)}
                placeholder="Why are these resources needed for this activity?"
                disabled={saving}
              />
            </div>

            {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || loading || !!loadError || rows.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Submit request
          </button>
        </div>
      </form>
    </div>
  );
}
