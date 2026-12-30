import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";

const tradeLabel = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

export default function WorkforcePlanTab({ isDark, planItems, onAdd, onEdit, onRemove }) {
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-black tracking-tight">Workforce plan</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Trades and headcount planned for this project.
          </p>
        </div>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Add trade
        </button>
      </div>

      {planItems.length === 0 ? (
        <div className="p-10 text-center">
          <ClipboardList className={`w-6 h-6 mx-auto ${mutedText}`} />
          <p className="text-sm font-bold mt-2">No workforce plan yet</p>
          <p className={`text-xs ${mutedText} mt-1`}>Add trades and headcount so the Site Engineer knows what to register.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <th className={`px-5 py-2.5 ${headClass}`}>Trade</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Planned</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Assigned</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Gap</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Rate (ETB/day)</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Period</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                <th className={`px-5 py-2.5 ${headClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {planItems.map((line) => (
                <tr key={line.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                  <td className="px-5 py-3">
                    <p className="text-xs font-bold">{tradeLabel(line.trade)}</p>
                    {line.notes && <p className={`text-[10px] ${mutedText} mt-0.5 truncate max-w-[200px]`}>{line.notes}</p>}
                  </td>
                  <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">{line.plannedWorkers}</td>
                  <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{line.assignedWorkers}</td>
                  <td className="px-3 py-3 text-right">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-black ${
                      line.gap > 0 ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    }`}>
                      {line.gap > 0 ? `${line.gap} open` : "Covered"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold tabular-nums">{line.estimatedDailyRate ?? "â€”"}</td>
                  <td className="px-3 py-3 text-xs font-semibold">
                    {line.startDate || line.endDate ? `${line.startDate || "â€”"} â†’ ${line.endDate || "â€”"}` : "â€”"}
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold">{line.status || "PLANNED"}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => onEdit(line)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit plan line">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => onRemove(line)} className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Remove from plan">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
