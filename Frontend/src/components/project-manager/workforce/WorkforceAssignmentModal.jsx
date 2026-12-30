import { useState } from "react";
import { UserPlus, X } from "lucide-react";

const TRADE_OPTIONS = [
  "FOREMAN", "SURVEYOR", "SAFETY_OFFICER", "CARPENTER", "MASON", "ELECTRICIAN", "PLUMBER", "WELDER",
  "HEAVY_EQUIPMENT_OPERATOR", "SITE_LABORER", "STEEL_FIXER", "PAINTER", "SCAFFOLDER", "PLASTERER", "TILER", "GLAZIER", "ROOFER", "DRIVER",
];

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

export default function WorkforceAssignmentModal({
  isDark,
  mode,
  assignment,
  employees = [],
  activities = [],
  initialActivityId = "",
  initialEmployeeId = "",
  saving,
  error,
  onClose,
  onSave,
  onRequestFromHr,
}) {
  const initialEmployee = employees.find((e) => e.id === (assignment?.employeeId || initialEmployeeId));
  const [form, setForm] = useState({
    employeeId: assignment?.employeeId || initialEmployeeId || "",
    trade: assignment?.trade || initialEmployee?.trade || "",
    activityId: assignment?.activityId || initialActivityId || "",
    startDate: assignment?.startDate
      ? String(assignment.startDate).slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    endDate: assignment?.endDate ? String(assignment.endDate).slice(0, 10) : "",
    dailyRate: assignment?.dailyRate ?? initialEmployee?.dailyRate ?? "",
    notes: assignment?.notes || "",
  });

  const handleWorkerChange = (employeeId) => {
    const selected = employees.find((e) => e.id === employeeId);
    setForm((c) => ({
      ...c,
      employeeId,
      trade: selected?.trade || c.trade,
      dailyRate: selected?.dailyRate ?? c.dailyRate,
    }));
  };

  const submit = (event) => {
    event.preventDefault();
    onSave({
      employeeId: form.employeeId,
      trade: form.trade,
      activityId: form.activityId || null,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      dailyRate: form.dailyRate ? Number(form.dailyRate) : null,
      notes: form.notes,
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form
        onSubmit={submit}
        className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">{mode === "add" ? "Assign worker" : "Edit assignment"}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Select an activity and assign an available project worker.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
            <select
              value={form.activityId}
              onChange={(event) => setForm((c) => ({ ...c, activityId: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            >
              <option value="">Project-level (no specific activity)</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block col-span-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                Available Worker ({employees.length})
              </span>
              {onRequestFromHr && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestFromHr(form.activityId);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-600 dark:text-cyan-400 hover:underline"
                >
                  <UserPlus className="w-3 h-3" /> Request additional from HR
                </button>
              )}
            </div>
            <select
              value={form.employeeId}
              onChange={(event) => handleWorkerChange(event.target.value)}
              className={`mt-1 ${inputClass(isDark)}`}
              required
              disabled={mode === "edit"}
            >
              <option value="">
                {employees.length ? "Select a worker on this projectâ€¦" : "No workers assigned to this project yet"}
              </option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode}) Â· {emp.trade}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Trade</span>
            <input
              list="pm-assignment-trades"
              value={form.trade}
              onChange={(event) => setForm((c) => ({ ...c, trade: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
              placeholder="MASON"
              required
            />
            <datalist id="pm-assignment-trades">
              {TRADE_OPTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Daily rate (ETB)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.dailyRate}
              onChange={(event) => setForm((c) => ({ ...c, dailyRate: event.target.value }))}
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
              required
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
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Notes</span>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(event) => setForm((c) => ({ ...c, notes: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Assignment notes."
            />
          </label>
        </div>

        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-3">{error}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Savingâ€¦" : mode === "add" ? "Assign" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
