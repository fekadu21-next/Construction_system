import { useState } from "react";
import { X } from "lucide-react";

const TRADE_OPTIONS = [
  "FOREMAN", "SURVEYOR", "SAFETY_OFFICER", "CARPENTER", "MASON", "ELECTRICIAN", "PLUMBER", "WELDER",
  "HEAVY_EQUIPMENT_OPERATOR", "SITE_LABORER", "STEEL_FIXER", "PAINTER", "SCAFFOLDER", "PLASTERER", "TILER", "GLAZIER", "ROOFER", "DRIVER",
];

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

export default function WorkforcePlanItemModal({ isDark, mode, line, saving, error, onClose, onSave }) {
  const [form, setForm] = useState({
    trade: line?.trade || TRADE_OPTIONS[0],
    plannedWorkers: line?.plannedWorkers ?? 1,
    estimatedDailyRate: line?.estimatedDailyRate ?? "",
    startDate: line?.startDate ?? "",
    endDate: line?.endDate ?? "",
    status: line?.status ?? "PLANNED",
    notes: line?.notes || "",
  });

  const submit = (event) => {
    event.preventDefault();
    onSave({
      trade: form.trade,
      plannedWorkers: Number(form.plannedWorkers),
      estimatedDailyRate: form.estimatedDailyRate ? Number(form.estimatedDailyRate) : null,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      status: form.status,
      notes: form.notes,
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form onSubmit={submit} className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">{mode === "add" ? "Add workforce plan" : "Revise workforce plan"}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Set the headcount, rate and period this project needs per trade.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Trade</span>
            <input
              list="pm-workforce-trades"
              value={form.trade}
              onChange={(event) => setForm((c) => ({ ...c, trade: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"}`}
              placeholder="MASON"
              required
              disabled={mode === "edit"}
            />
            <datalist id="pm-workforce-trades">
              {TRADE_OPTIONS.map((t) => <option key={t} value={t} />)}
            </datalist>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned workers</span>
            <input
              type="number"
              min="0"
              max="10000"
              value={form.plannedWorkers}
              onChange={(event) => setForm((c) => ({ ...c, plannedWorkers: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
              required
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Daily rate (ETB)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.estimatedDailyRate}
              onChange={(event) => setForm((c) => ({ ...c, estimatedDailyRate: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Start date</span>
            <input
              type="date"
              value={form.startDate}
              onChange={(event) => setForm((c) => ({ ...c, startDate: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">End date</span>
            <input
              type="date"
              value={form.endDate}
              onChange={(event) => setForm((c) => ({ ...c, endDate: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            />
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Status</span>
            <select
              value={form.status}
              onChange={(event) => setForm((c) => ({ ...c, status: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            >
              <option value="PLANNED">Planned</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Notes</span>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(event) => setForm((c) => ({ ...c, notes: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"}`}
              placeholder="Shift coverage, experience level or timing."
            />
          </label>
        </div>

        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-3">{error}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
            {saving ? "Savingâ€¦" : mode === "add" ? "Add plan" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
