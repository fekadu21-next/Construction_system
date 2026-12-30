import { useState } from "react";
import { X } from "lucide-react";

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

export default function WorkforceRequestDecisionModal({ isDark, request, saving, error, onClose, onSubmit }) {
  const [decision, setDecision] = useState("APPROVED");
  const [notes, setNotes] = useState(request?.reviewNotes || "");
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(
      (request?.items || []).map((item) => {
        const isPending = request?.status === "PENDING";
        const initial =
          !isPending && item.approvedQuantity !== null && item.approvedQuantity !== undefined && Number(item.approvedQuantity) > 0
            ? item.approvedQuantity
            : item.requestedQuantity ?? 0;
        return [item.id, String(initial)];
      })
    )
  );
  const [localError, setLocalError] = useState("");

  const submit = () => {
    setLocalError("");
    if (decision !== "REJECTED") {
      const totalApproved = (request?.items || []).reduce((sum, item) => sum + Number(quantities[item.id] || 0), 0);
      if (totalApproved <= 0) {
        setLocalError("Approve at least one worker, or select Reject instead.");
        return;
      }
    }
    const items = (request?.items || []).map((item) => ({
      id: item.id,
      approvedQuantity: decision === "REJECTED" ? 0 : Number(quantities[item.id] || 0),
      status: decision === "REJECTED" ? "REJECTED" : "APPROVED",
    }));
    onSubmit(decision, items, notes.trim());
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className={`relative w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <header className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">Review workforce request</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {request.requestNumber} Â· {request.activityTitle || request.projectName || "Project"} Â· {request.requestedByName || "Site Engineer"}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Status</p>
              <p className="font-black">{request.status.replaceAll("_", " ")}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Priority</p>
              <p className="font-black">{request.priority || "NORMAL"}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Requested</p>
              <p className="font-black">{request.createdAt ? new Date(request.createdAt).toLocaleDateString() : "â€”"}</p>
            </div>
            <div className={`rounded-xl border p-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Items</p>
              <p className="font-black">{request.items?.length || 0}</p>
            </div>
          </div>

          {request.reason && (
            <p className={`text-xs font-semibold ${isDark ? "text-slate-300" : "text-slate-600"}`}>
              <span className="font-black uppercase tracking-wide text-[10px]">Reason: </span>
              {request.reason}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Trade</th>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Requested</th>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Approve qty</th>
                  <th className="py-2 px-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Approved</th>
                </tr>
              </thead>
              <tbody>
                {(request.items || []).map((item) => (
                  <tr key={item.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="py-2.5 px-2 font-bold">{item.resourceName}</td>
                    <td className="py-2.5 px-2 tabular-nums">{item.requestedQuantity}</td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min="0"
                        max={item.requestedQuantity}
                        step="1"
                        value={quantities[item.id] ?? ""}
                        onChange={(event) => setQuantities((prev) => ({ ...prev, [item.id]: event.target.value }))}
                        className={`${inputClass(isDark)} w-24 !px-2 !py-1.5 tabular-nums`}
                        disabled={saving}
                      />
                    </td>
                    <td className="py-2.5 px-2 tabular-nums text-emerald-700 dark:text-emerald-300">
                      {item.approvedQuantity === null || item.approvedQuantity === undefined ? "â€”" : item.approvedQuantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-2">
            {[
              { value: "APPROVED", label: "Approve", color: "emerald" },
              { value: "PARTIALLY_APPROVED", label: "Partial", color: "blue" },
              { value: "REJECTED", label: "Reject", color: "rose" },
            ].map((option) => {
              const active = decision === option.value;
              const colorClass = option.color === "emerald"
                ? "bg-emerald-600 border-emerald-600"
                : option.color === "blue"
                ? "bg-teal-600 border-teal-600"
                : "bg-rose-600 border-rose-600";
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDecision(option.value)}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold border ${active ? `${colorClass} text-white` : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
              Review notes {decision === "REJECTED" ? "(required)" : "(optional)"}
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${inputClass(isDark)} mt-1 resize-none`}
              placeholder={decision === "REJECTED" ? "Explain what the Site Engineer should fix." : "Optional note."}
              disabled={saving}
            />
          </label>

          {(localError || error) && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{localError || error}</p>}
        </div>

        <footer className={`px-5 py-4 border-t flex flex-wrap items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving || (decision === "REJECTED" && notes.trim().length < 3)}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Savingâ€¦" : decision === "REJECTED" ? "Reject Request" : "Approve & Send to HR"}
          </button>
        </footer>
      </div>
    </div>
  );
}
