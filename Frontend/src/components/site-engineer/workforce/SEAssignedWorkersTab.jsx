import { UserCheck } from "lucide-react";

const tradeLabel = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

export default function SEAssignedWorkersTab({ isDark, workers }) {
  const rows = Array.isArray(workers) ? workers : [];
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
        <h2 className="text-sm font-black tracking-tight">Assigned workers</h2>
        <p className={`text-[11px] font-semibold ${mutedText}`}>
          Workers assigned to your activities by the Project Manager.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="p-10 text-center">
          <UserCheck className={`w-6 h-6 mx-auto ${mutedText}`} />
          <p className="text-sm font-bold mt-2">No workers assigned</p>
          <p className={`text-xs ${mutedText} mt-1`}>
            Workers assigned to activities you are responsible for will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <th className={`px-5 py-2.5 ${headClass}`}>Worker</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Trade</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Phone</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Period</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((worker) => (
                <tr key={worker.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                  <td className="px-5 py-3">
                    <p className="text-xs font-bold">{worker.fullName}</p>
                    <p className={`text-[10px] font-mono ${mutedText}`}>{worker.employeeCode}</p>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold">{worker.activityTitle || "—"}</td>
                  <td className="px-3 py-3 text-xs font-semibold">{tradeLabel(worker.trade)}</td>
                  <td className="px-3 py-3 text-xs font-semibold">{worker.phone || "—"}</td>
                  <td className="px-3 py-3 text-xs font-semibold">
                    {formatDate(worker.startDate)} → {formatDate(worker.endDate)}
                  </td>
                  <td className="px-3 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-black">
                      {worker.status || "ACTIVE"}
                    </span>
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
