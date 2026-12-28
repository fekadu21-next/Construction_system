import { Pencil, Plus, Trash2, UserCheck } from "lucide-react";

const tradeLabel = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

export default function WorkforceAssignmentsTab({ isDark, assignments, onAdd, onEdit, onRemove }) {
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-black tracking-tight">Worker assignments</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Approved workers assigned to this project or activity.
          </p>
        </div>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Assign worker
        </button>
      </div>

      {assignments.length === 0 ? (
        <div className="p-10 text-center">
          <UserCheck className={`w-6 h-6 mx-auto ${mutedText}`} />
          <p className="text-sm font-bold mt-2">No assignments yet</p>
          <p className={`text-xs ${mutedText} mt-1`}>Assign approved workers to activities.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <th className={`px-5 py-2.5 ${headClass}`}>Worker</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Trade</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Period</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Rate</th>
                <th className={`px-5 py-2.5 ${headClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((row) => (
                <tr key={row.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                  <td className="px-5 py-3">
                    <p className="text-xs font-bold">{row.fullName}</p>
                    <p className={`text-[10px] font-mono ${mutedText}`}>{row.employeeCode}</p>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold">{tradeLabel(row.trade)}</td>
                  <td className="px-3 py-3 text-xs font-semibold">
                    {row.activityTitle || "Project-level"}
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold">
                    {formatDate(row.startDate)} → {formatDate(row.endDate)}
                  </td>
                  <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">
                    {row.dailyRate ? `${row.dailyRate} ETB` : "—"}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => onEdit(row)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit assignment">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => onRemove(row)} className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Remove assignment">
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
