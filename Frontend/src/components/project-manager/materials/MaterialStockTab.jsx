import { Boxes, ShieldCheck } from "lucide-react";

const qty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

export default function MaterialStockTab({ isDark, stock }) {
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border px-4 py-3 flex items-start gap-2.5 ${
          isDark ? "bg-emerald-950/20 border-emerald-900/60" : "bg-emerald-50 border-emerald-200"
        }`}
      >
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Project stock is calculated automatically</p>
          <p className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
            Available = accepted receipts + returns + authorized adjustments − used − damaged/wasted. Only the Site
            Engineer confirms receipts; project managers cannot change stock.
          </p>
        </div>
      </div>

      <div className={`rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <h2 className="text-sm font-black tracking-tight">Per-project stock</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Quantities currently available on this project, derived from confirmed transactions.
          </p>
        </div>

        {stock.length === 0 ? (
          <div className="p-10 text-center">
            <Boxes className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No stock received yet</p>
            <p className={`text-xs ${mutedText} mt-1`}>
              Stock appears after the Site Engineer confirms a delivery receipt.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Material</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Received</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Used</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Damaged</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Returned</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Adjustments</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Available</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((row) => (
                  <tr key={row.materialId} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-3">
                      <p className="text-xs font-bold">{row.materialName}</p>
                      <p className={`text-[10px] font-semibold ${mutedText}`}>
                        {row.materialCode || "—"} · {row.unit}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.received)}</td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.used)}</td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.wasted)}</td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.returned)}</td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">
                      {qty(row.adjustments)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-black tabular-nums ${
                          Number(row.available) < 0
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {qty(row.available)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
