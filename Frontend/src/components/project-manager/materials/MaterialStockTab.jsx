import { useMemo, useState } from "react";
import { Boxes, Eye, History, ShieldCheck, X } from "lucide-react";

const qty = (value, unit = "") =>
  `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;

const money = (value, currency = "ETB") =>
  `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "â€”"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const STOCK_STATUS_STYLES = {
  Available: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  "Low stock": "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  "Out of stock": "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
};

function MaterialDetailModal({
  isDark,
  row,
  planning = [],
  allocations = [],
  history = [],
  currency = "ETB",
  onClose,
}) {
  const planLine = planning.find((p) => p.materialId === row.materialId);
  const matAllocations = allocations.filter((a) => a.materialId === row.materialId);
  const totalAllocated = matAllocations.reduce((sum, a) => sum + Number(a.totalApproved || 0), 0);
  const matHistory = history.filter((h) => h.materialId === row.materialId);

  const usageByActivity = useMemo(() => {
    const map = new Map();
    for (const h of matHistory) {
      if (!["USAGE", "WASTAGE"].includes(h.type)) continue;
      const key = h.activityTitle || "Unassigned activity";
      const cur = map.get(key) || { activityTitle: key, used: 0, cost: 0 };
      cur.used += Number(h.quantity || 0);
      cur.cost += Number(h.cost || 0);
      map.set(key, cur);
    }
    return [...map.values()];
  }, [matHistory]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <header className={`px-5 py-4 border-b flex items-start justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div>
            <h2 className="text-sm font-black tracking-tight">{row.materialName}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {row.materialCode || "Material"} Â· {row.unit}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Planned</p>
              <p className="font-black">{planLine ? qty(planLine.plannedQuantity, row.unit) : "â€”"}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Allocated</p>
              <p className="font-black">{qty(totalAllocated, row.unit)}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Received</p>
              <p className="font-black">{qty(row.received, row.unit)}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Used</p>
              <p className="font-black">{qty(row.used, row.unit)}</p>
            </div>
            <div className={`rounded-xl border p-2.5 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <p className="text-[10px] uppercase font-bold text-slate-500">Available</p>
              <p className="font-black text-emerald-600 dark:text-emerald-400">{qty(row.available, row.unit)}</p>
            </div>
          </div>

          <div className={`rounded-xl border p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500">Procurement unit price</p>
              <p className="font-black mt-0.5">{row.unitPrice > 0 ? money(row.unitPrice, currency) : "â€”"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500">Total received cost</p>
              <p className="font-black mt-0.5">{row.receivedCost > 0 ? money(row.receivedCost, currency) : "â€”"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500">Actual usage cost</p>
              <p className="font-black mt-0.5 text-teal-600 dark:text-cyan-400">
                {row.usageCost > 0 ? money(row.usageCost, currency) : "â€”"}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Usage by activity</h3>
            {usageByActivity.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No activity usage recorded yet.</p>
            ) : (
              <div className="space-y-1.5">
                {usageByActivity.map((u) => (
                  <div key={u.activityTitle} className={`flex items-center justify-between rounded-lg border px-3 py-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <span className="font-bold">{u.activityTitle}</span>
                    <span className="tabular-nums font-semibold">
                      {qty(u.used, row.unit)} {u.cost > 0 ? `Â· ${money(u.cost, currency)}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Receipt &amp; usage history</h3>
            {matHistory.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No receipt or usage history recorded.</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {matHistory.map((h) => (
                  <div key={h.id} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <div>
                      <p className="font-bold">{h.type} Â· {qty(h.quantity, h.unit)}</p>
                      <p className="text-[10px] text-slate-500">{h.activityTitle || h.source || "â€”"} Â· {h.recordedBy || "System"}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">{formatDate(h.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MaterialStockTab({
  isDark,
  stock = [],
  history = [],
  planning = [],
  allocations = [],
  activities = [],
  summary = {},
  currency = "ETB",
}) {
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [materialFilter, setMaterialFilter] = useState("ALL");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  const totalReceivedValue = Number(
    summary?.totalReceivedValue ?? stock.reduce((sum, r) => sum + Number(r.receivedCost || 0), 0)
  );
  const actualExpenditure = Number(summary?.actualExpenditure || 0);
  const remainingBudget = Number(
    summary?.remainingBudget ?? (Number(summary?.plannedMaterialBudget || 0) - actualExpenditure)
  );
  const lowStockCount = Number(
    summary?.lowStockCount ?? stock.filter((r) => r.stockStatus === "Low stock" || r.stockStatus === "Out of stock").length
  );

  const usageRows = useMemo(() => {
    return history
      .filter((h) => ["USAGE", "WASTAGE"].includes(h.type))
      .filter((h) => (materialFilter === "ALL" ? true : h.materialId === materialFilter))
      .filter((h) => (activityFilter === "ALL" ? true : (h.activityTitle || "") === activityFilter))
      .filter((h) => (!dateFilter ? true : String(h.date || "").slice(0, 10) === dateFilter));
  }, [history, materialFilter, activityFilter, dateFilter]);

  const activityNames = useMemo(() => {
    const set = new Set(activities.map((a) => a.title).filter(Boolean));
    history.forEach((h) => {
      if (h.activityTitle) set.add(h.activityTitle);
    });
    return [...set];
  }, [activities, history]);

  const selectClass = `rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Total received value</p>
          <p className="text-lg font-black tabular-nums mt-1">{money(totalReceivedValue, currency)}</p>
        </div>
        <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Actual material expenditure</p>
          <p className="text-lg font-black tabular-nums mt-1 text-teal-600 dark:text-cyan-400">
            {money(actualExpenditure, currency)}
          </p>
        </div>
        <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Remaining material budget</p>
          <p className={`text-lg font-black tabular-nums mt-1 ${remainingBudget < 0 ? "text-rose-600" : "text-emerald-600 dark:text-emerald-400"}`}>
            {money(remainingBudget, currency)}
          </p>
        </div>
        <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Low-stock materials</p>
          <p className={`text-lg font-black tabular-nums mt-1 ${lowStockCount > 0 ? "text-amber-600 dark:text-amber-400" : ""}`}>
            {lowStockCount}
          </p>
        </div>
      </div>

      <div
        className={`rounded-2xl border px-4 py-3 flex items-start gap-2.5 ${
          isDark ? "bg-emerald-950/20 border-emerald-900/60" : "bg-emerald-50 border-emerald-200"
        }`}
      >
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
        <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
          Available stock = Confirmed received quantity âˆ’ Used quantity. Usage cost = Used quantity Ã— Recorded unit cost. Remaining budget updates automatically when the Site Engineer records usage.
        </p>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <h2 className="text-sm font-black tracking-tight">Stock</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Live project stock derived from confirmed receipts and recorded usage.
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
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Available</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((row) => {
                  const statusLabel =
                    row.stockStatus ||
                    (Number(row.available) <= 0 ? "Out of stock" : "Available");
                  return (
                    <tr key={row.materialId} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                      <td className="px-5 py-3">
                        <p className="text-xs font-bold">{row.materialName}</p>
                        <p className={`text-[10px] font-semibold ${mutedText}`}>
                          {row.materialCode || "â€”"} Â· {row.unit}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.received, row.unit)}</td>
                      <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.used, row.unit)}</td>
                      <td className="px-3 py-3 text-right text-xs font-black tabular-nums">{qty(row.available, row.unit)}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${STOCK_STATUS_STYLES[statusLabel] || STOCK_STATUS_STYLES.Available}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedMaterial(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Eye className="w-3 h-3" /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black tracking-tight">Usage history</h2>
            <p className={`text-[11px] font-semibold ${mutedText}`}>
              Activity-level consumption and expenditure history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={materialFilter} onChange={(e) => setMaterialFilter(e.target.value)} className={selectClass}>
              <option value="ALL">All materials</option>
              {stock.map((s) => (
                <option key={s.materialId} value={s.materialId}>{s.materialName}</option>
              ))}
            </select>
            <select value={activityFilter} onChange={(e) => setActivityFilter(e.target.value)} className={selectClass}>
              <option value="ALL">All activities</option>
              {activityNames.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={selectClass}
            />
          </div>
        </div>

        {usageRows.length === 0 ? (
          <div className="p-10 text-center">
            <History className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No usage history</p>
            <p className={`text-xs ${mutedText} mt-1`}>
              Recorded material consumption across activities will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Activity</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Material</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Used</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Unit cost</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Total cost</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Date</th>
                </tr>
              </thead>
              <tbody>
                {usageRows.map((row) => (
                  <tr key={row.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-3 text-xs font-bold">{row.activityTitle || "â€”"}</td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      {row.materialName}
                      <span className={`ml-1 text-[10px] ${mutedText}`}>{row.unit}</span>
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">{qty(row.quantity)}</td>
                    <td className="px-3 py-3 text-right text-xs tabular-nums">
                      {Number(row.unitPrice || 0) > 0 ? money(row.unitPrice, currency) : "â€”"}
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">
                      {Number(row.cost || 0) > 0 ? money(row.cost, currency) : "â€”"}
                    </td>
                    <td className={`px-5 py-3 text-right text-[11px] font-semibold ${mutedText} whitespace-nowrap`}>
                      {formatDate(row.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedMaterial && (
        <MaterialDetailModal
          isDark={isDark}
          row={selectedMaterial}
          planning={planning}
          allocations={allocations}
          history={history}
          currency={currency}
          onClose={() => setSelectedMaterial(null)}
        />
      )}
    </div>
  );
}
