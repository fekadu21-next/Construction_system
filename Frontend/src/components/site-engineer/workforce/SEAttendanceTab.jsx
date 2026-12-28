import { Clock } from "lucide-react";

const tradeLabel = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const StatusBadge = ({ status }) => {
  const styles = {
    PRESENT: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    LATE: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    ABSENT: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    ON_LEAVE: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    EXCUSED: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${styles[status] || styles.EXCUSED}`}>
      {status}
    </span>
  );
};

export default function SEAttendanceTab({ isDark, attendance }) {
  const rows = Array.isArray(attendance) ? attendance : attendance?.records || [];
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
        <h2 className="text-sm font-black tracking-tight">Attendance records</h2>
        <p className={`text-[11px] font-semibold ${mutedText}`}>
          Daily attendance for workers assigned to your activities.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="p-10 text-center">
          <Clock className={`w-6 h-6 mx-auto ${mutedText}`} />
          <p className="text-sm font-bold mt-2">No attendance records</p>
          <p className={`text-xs ${mutedText} mt-1`}>Attendance recorded by Site Engineers will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <th className={`px-5 py-2.5 ${headClass}`}>Worker</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Trade</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Date</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Check-in</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Check-out</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Hours</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const fullName = row.fullName || row.employee?.fullName || "Worker";
                const employeeCode = row.employeeCode || row.employee?.employeeCode || "—";
                const trade = row.trade || row.employee?.trade || "";
                return (
                  <tr key={row.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-3">
                      <p className="text-xs font-bold">{fullName}</p>
                      <p className={`text-[10px] font-mono ${mutedText}`}>{employeeCode}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">{row.activityTitle || "—"}</td>
                    <td className="px-3 py-3 text-xs font-semibold">{tradeLabel(trade)}</td>
                    <td className="px-3 py-3 text-xs font-semibold">{formatDate(row.date)}</td>
                    <td className="px-3 py-3"><StatusBadge status={row.status} /></td>
                    <td className="px-3 py-3 text-xs font-semibold">{row.checkInTime ? new Date(row.checkInTime).toLocaleTimeString() : "—"}</td>
                    <td className="px-3 py-3 text-xs font-semibold">{row.checkOutTime ? new Date(row.checkOutTime).toLocaleTimeString() : "—"}</td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{row.workHours || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
