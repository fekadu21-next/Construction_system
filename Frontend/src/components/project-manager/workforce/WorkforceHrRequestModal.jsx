import { useState } from "react";
import { Send, X } from "lucide-react";

const TRADE_OPTIONS = [
  "FOREMAN", "SURVEYOR", "SAFETY_OFFICER", "CARPENTER", "MASON", "ELECTRICIAN", "PLUMBER", "WELDER",
  "HEAVY_EQUIPMENT_OPERATOR", "SITE_LABORER", "STEEL_FIXER", "PAINTER", "SCAFFOLDER", "PLASTERER", "TILER", "GLAZIER", "ROOFER", "DRIVER",
];

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

export default function WorkforceHrRequestModal({
  isDark,
  activities = [],
  initialActivityId = "",
  saving,
  error,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    activityId: initialActivityId || "",
    trade: TRADE_OPTIONS[0],
    quantity: 1,
    priority: "NORMAL",
    startDate: "",
    endDate: "",
    reason: "",
  });

  const submit = (event) => {
    event.preventDefault();
    onSubmit({
      activityId: form.activityId || null,
      trade: form.trade,
      quantity: Number(form.quantity),
      priority: form.priority,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      reason: form.reason.trim(),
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
            <h2 className="text-sm font-black">Request Additional Workers from HR</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Send a staffing request directly to HR for this project or activity.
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
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
              Activity (optional)
            </span>
            <select
              value={form.activityId}
              onChange={(event) => setForm((c) => ({ ...c, activityId: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            >
              <option value="">Project-level staffing (no specific activity)</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Trade / Role</span>
            <input
              list="pm-hr-request-trades"
              value={form.trade}
              onChange={(event) => setForm((c) => ({ ...c, trade: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
              placeholder="MASON"
              required
            />
            <datalist id="pm-hr-request-trades">
              {TRADE_OPTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Workers needed</span>
            <input
              type="number"
              min="1"
              max="500"
              value={form.quantity}
              onChange={(event) => setForm((c) => ({ ...c, quantity: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
              required
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Priority</span>
            <select
              value={form.priority}
              onChange={(event) => setForm((c) => ({ ...c, priority: event.target.value }))}
              className={`mt-1 ${inputClass(isDark)}`}
            >
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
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
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Reason / Notes</span>
            <textarea
              rows={3}
              value={form.reason}
              onChange={(event) => setForm((c) => ({ ...c, reason: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Explain why additional workers are needed from HR."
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {saving ? "Sendingâ€¦" : "Send to HR"}
          </button>
        </div>
      </form>
    </div>
  );
}
