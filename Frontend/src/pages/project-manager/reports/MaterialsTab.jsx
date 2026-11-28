import React, { useState } from "react";
import { Search } from "lucide-react";

const cardCls = "p-5 rounded-2xl border bg-white dark:bg-[#0d1c33] border-slate-200/80 dark:border-slate-800 shadow-xs";

export default function MaterialsTab({ data }) {
  const [search, setSearch] = useState("");
  const summary = data?.summary;
  const inventory = (data?.inventory || []).filter(
    (m) =>
      (m.name || "").toLowerCase().includes(search.toLowerCase()) ||
      (m.code || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Total Delivered</p>
          <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-1">
            {summary?.totalMaterialsDelivered?.toLocaleString() || "8,610"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Units received on-site</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Total Consumed</p>
          <p className="text-2xl font-black text-emerald-500 mt-1">
            {summary?.totalMaterialsConsumed?.toLocaleString() || "6,449"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Verified work consumption</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Available Stock</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {summary?.availableStock?.toLocaleString() || "2,161"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Current site inventory</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-slate-400">Low-Stock Alerts</p>
          <p className="text-2xl font-black text-amber-500 mt-1">{summary?.lowStockCount ?? 3}</p>
          <p className="text-[11px] text-slate-500 mt-1">Below reorder threshold</p>
        </div>
      </div>

      <div className={cardCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Material Inventory & Stock Status</h3>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search material..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                <th className="pb-3">Code</th>
                <th className="pb-3">Material Name</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Unit</th>
                <th className="pb-3 text-right">Current Stock</th>
                <th className="pb-3 text-right">Reorder Level</th>
                <th className="pb-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {inventory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{item.code}</td>
                  <td className="py-3 font-bold text-slate-900 dark:text-white">{item.name}</td>
                  <td className="py-3 text-slate-500">{item.category}</td>
                  <td className="py-3 text-slate-500">{item.unit}</td>
                  <td className="py-3 text-right font-black text-slate-900 dark:text-white">{item.currentStock?.toLocaleString()}</td>
                  <td className="py-3 text-right text-slate-500">{item.reorderLevel?.toLocaleString()}</td>
                  <td className="py-3 text-right">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        item.status === "Low Stock"
                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200"
                          : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
