import { useState } from "react";
import { Link2, Pencil, Plus, X } from "lucide-react";

const inputBase =
  "w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-teal-500/30";

const MODE_META = {
  add: { title: "Add planned material", icon: Plus, confirm: "Add to plan" },
  revise: { title: "Revise planned material", icon: Pencil, confirm: "Save revision" },
  link: { title: "Link to material catalogue", icon: Link2, confirm: "Link material" },
};

export default function PlanItemModal({ isDark, mode = "add", line, catalogue = [], saving, error, onClose, onSave }) {
  const meta = MODE_META[mode] || MODE_META.add;
  const Icon = meta.icon;

  const [materialId, setMaterialId] = useState(line?.materialId || "");
  const [materialName, setMaterialName] = useState("");
  const [unit, setUnit] = useState("");
  const [plannedQuantity, setPlannedQuantity] = useState(line ? String(line.plannedQuantity) : "");
  const [estimatedUnitRate, setEstimatedUnitRate] = useState(
    line?.estimatedUnitRate ? String(line.estimatedUnitRate) : ""
  );
  const [notes, setNotes] = useState(line?.notes || "");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  const inputClass = `${inputBase} ${
    isDark
      ? "bg-[#0b172d] border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
  }`;

  const submit = (event) => {
    event.preventDefault();
    setLocalError("");

    const payload = {};

    if (mode === "add") {
      if (materialName.trim().length < 2) {
        setLocalError("Enter a material name with at least 2 characters.");
        return;
      }
      if (!unit.trim()) {
        setLocalError("Enter the unit for this material.");
        return;
      }
      payload.materialName = materialName.trim();
      payload.unit = unit.trim();
    }

    if (mode === "link") {
      if (!materialId) {
        setLocalError("Select a material from the catalogue.");
        return;
      }
      payload.materialId = materialId;
    }

    if (mode === "add" || mode === "revise") {
      const quantity = Number(plannedQuantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        setLocalError("Planned quantity must be greater than zero.");
        return;
      }
      payload.plannedQuantity = quantity;
      if (estimatedUnitRate !== "") {
        const rate = Number(estimatedUnitRate);
        if (!Number.isFinite(rate) || rate < 0) {
          setLocalError("Estimated unit rate cannot be negative.");
          return;
        }
        payload.estimatedUnitRate = rate;
        payload.estimatedTotalCost = Math.round(quantity * rate * 100) / 100;
      }
    }

    if (mode === "revise" || mode === "link") {
      payload.reason = reason.trim() || undefined;
    }

    payload.notes = notes.trim();

    onSave(payload);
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
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-teal-600/10 text-teal-600 flex items-center justify-center">
              <Icon className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-black tracking-tight">{meta.title}</h2>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {mode === "add"
                  ? "Enter the material, quantity and unit"
                  : mode === "link"
                  ? "Match this plan line to a catalogue material"
                  : line?.materialName || "Planned material"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          {mode === "add" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Material name</span>
                <input
                  type="text"
                  value={materialName}
                  onChange={(event) => setMaterialName(event.target.value)}
                  className={`${inputClass} mt-1`}
                  placeholder="e.g. Portland Cement 42.5R"
                  disabled={saving}
                  autoFocus
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Unit</span>
                <input
                  type="text"
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                  className={`${inputClass} mt-1`}
                  placeholder="e.g. Bag, Ton, mÂ³"
                  disabled={saving}
                />
              </label>
            </div>
          )}

          {mode === "link" && (
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Catalogue material</span>
              <select
                value={materialId}
                onChange={(event) => setMaterialId(event.target.value)}
                className={`${inputClass} mt-1`}
                disabled={saving}
              >
                <option value="">Select a materialâ€¦</option>
                {catalogue.map((material) => (
                  <option key={material.id} value={material.id}>
                    {material.name} ({material.unit})
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode !== "link" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                  Planned quantity{" "}
                  {mode === "add" ? (unit.trim() ? `(${unit.trim()})` : "") : line?.unit ? `(${line.unit})` : ""}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={plannedQuantity}
                  onChange={(event) => setPlannedQuantity(event.target.value)}
                  className={`${inputClass} mt-1 tabular-nums`}
                  placeholder="e.g. 500"
                  disabled={saving}
                />
                {line?.allocatedQuantity > 0 && (
                  <p className="text-[10px] font-semibold text-slate-500 mt-1">
                    Already allocated {line.allocatedQuantity} {line.unit}
                    {line.approvedAdditionalQuantity > 0
                      ? ` and ${line.approvedAdditionalQuantity} ${line.unit} approved additional`
                      : ""}
                    .
                  </p>
                )}
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                  Estimated unit rate
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={estimatedUnitRate}
                  onChange={(event) => setEstimatedUnitRate(event.target.value)}
                  className={`${inputClass} mt-1 tabular-nums`}
                  placeholder="e.g. 850"
                  disabled={saving}
                />
                {Number(plannedQuantity) > 0 && Number(estimatedUnitRate) > 0 && (
                  <p className="text-[10px] font-semibold text-teal-600 dark:text-cyan-400 mt-1">
                    Est. total: {(Number(plannedQuantity) * Number(estimatedUnitRate)).toLocaleString()}
                  </p>
                )}
              </label>
            </div>
          )}

          {(mode === "revise" || mode === "link") && (
            <label className="block">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Revision reason</span>
              <input
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={`${inputClass} mt-1`}
                placeholder="Why is the plan changing?"
                disabled={saving}
              />
            </label>
          )}

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Notes</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${inputClass} mt-1 resize-none`}
              placeholder="Specification, delivery notes or justification"
              disabled={saving}
            />
          </label>

          {(localError || error) && (
            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{localError || error}</p>
          )}
        </div>

        <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Savingâ€¦" : meta.confirm}
          </button>
        </footer>
      </form>
    </div>
  );
}
