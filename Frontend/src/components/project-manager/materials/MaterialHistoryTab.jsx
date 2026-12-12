import { useMemo, useState } from "react";
import { History } from "lucide-react";

const TYPE_META = {
  RECEIPT: { label: "Received", className: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800" },
  USAGE: { label: "Used", className: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800" },
  WASTAGE: { label: "Damaged / wasted", className: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800" },
  RETURN: { label: "Returned", className: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800" },
  ADJUSTMENT: { label: "Adjustment", className: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800" },
};

const FILTERS = ["ALL", "RECEIPT", "USAGE", "WASTAGE", "RETURN", "ADJUSTMENT"];

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export default function MaterialHistoryTab({ isDark, history }) {
  const [filter, setFilter] = useState("ALL");

  const rows = useMemo(
    () => (filter === "ALL" ? history : history.filter((row) => row.type === filter)),
    [history, filter]
  );

  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className={`rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-black tracking-tight">Material transaction history</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Receipts, usage, damage, returns and authorized adjustments for this project.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {FILTERS.map((option) => (
            <button
              key={option}
              onClick={() => setFilter(option)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide border transition-colors ${
                filter === option
                  ? "bg-blue-600 text-white border-blue-600"
                  : isDark
                    ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {option === "ALL" ? "All" : TYPE_META[option]?.label || option}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-10 text-center">
          <History className={`w-6 h-6 mx-auto ${mutedText}`} />
          <p className="text-sm font-bold mt-2">No transactions</p>
          <p className={`text-xs ${mutedText} mt-1`}>
            Stock movements appear here after receipts are confirmed or usage is recorded.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <th className={`px-5 py-2.5 ${headClass}`}>Date</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Type</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Material</th>
                <th className={`px-3 py-2.5 ${headClass} text-right`}>Quantity</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Activity / source</th>
                <th className={`px-3 py-2.5 ${headClass}`}>Recorded by</th>
                <th className={`px-5 py-2.5 ${headClass}`}>Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const meta = TYPE_META[row.type] || { label: row.type, className: "" };
                return (
                  <tr key={row.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className={`px-5 py-2.5 text-[11px] font-semibold ${mutedText} whitespace-nowrap`}>
                      {formatDate(row.date)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${meta.className}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="text-xs font-bold">{row.materialName}</p>
                      <p className={`text-[10px] font-semibold ${mutedText}`}>{row.materialCode}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs font-bold tabular-nums whitespace-nowrap">
                      <span className={row.type === "ADJUSTMENT" && Number(row.quantity) < 0 ? "text-rose-600" : ""}>
                        {Number(row.quantity).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </span>{" "}
                      <span className={`text-[10px] font-semibold ${mutedText}`}>{row.unit}</span>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] font-semibold max-w-[220px]">
                      <p className="truncate">{row.activityTitle || row.source || "—"}</p>
                      {row.activityTitle && row.source ? (
                        <p className={`truncate text-[10px] ${mutedText}`}>{row.source}</p>
                      ) : null}
                    </td>
                    <td className={`px-3 py-2.5 text-[11px] font-semibold ${mutedText} whitespace-nowrap`}>
                      {row.recordedBy || "—"}
                    </td>
                    <td className={`px-5 py-2.5 text-[11px] ${mutedText} max-w-[220px] truncate`} title={row.note || ""}>
                      {row.note || "—"}
                    </td>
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
