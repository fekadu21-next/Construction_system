import { AlertTriangle, CheckCircle2, ShieldCheck, Truck } from "lucide-react";

const qty = (value, unit = "") =>
  `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "â€”" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const DELIVERY_STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  IN_TRANSIT: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  PARTIAL: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  CONFIRMED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
};

export default function MaterialProcurementTab({ isDark, deliveries = [], currency = "ETB" }) {
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border px-4 py-3 flex items-start gap-2.5 ${
          isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        <ShieldCheck className="w-4 h-4 text-teal-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-bold">Procurement &amp; Delivery Tracking (Read-Only)</p>
          <p className={`text-[11px] font-semibold ${mutedText} mt-0.5`}>
            Procurement Officer handles dispatching and purchase orders; Site Engineer confirms delivery receipts and reports discrepancies.
          </p>
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black tracking-tight">Dispatches &amp; Site Engineer Receipt Reports</h2>
            <p className={`text-[11px] font-semibold ${mutedText}`}>
              Track dispatched quantities, unit prices, delivery costs, and confirmed site receipts.
            </p>
          </div>
          <Truck className="w-4 h-4 text-slate-400" />
        </div>

        {deliveries.length === 0 ? (
          <div className="p-10 text-center">
            <Truck className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No procurement dispatches yet</p>
            <p className={`text-xs ${mutedText} mt-1`}>
              Dispatches and purchase order deliveries will appear here once Procurement processes approved requests.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Delivery / PO</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Material</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Dispatched</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Unit Price</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Delivery Cost</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                  <th className={`px-5 py-2.5 ${headClass}`}>SE Receipt &amp; Discrepancy</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => {
                  const hasDiscrepancy = Number(d.damagedQuantity || 0) > 0 || Number(d.missingQuantity || 0) > 0 || Boolean(d.discrepancyReason);
                  const isConfirmed = d.inspectionStatus === "CONFIRMED";
                  return (
                    <tr key={d.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                      <td className="px-5 py-3">
                        <p className="font-mono text-[11px] font-bold">{d.deliveryNumber}</p>
                        <p className={`text-[10px] font-semibold ${mutedText}`}>
                          {d.poNumber ? `PO ${d.poNumber}` : d.supplierName || "Supplier"} Â· {formatDate(d.expectedDeliveryDate)}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs font-bold">{d.materialName}</p>
                        <p className={`text-[10px] font-semibold ${mutedText}`}>{d.materialCode || "â€”"}</p>
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">
                        {qty(d.orderedQuantity, d.unit)}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">
                        {d.unitPrice > 0 ? `${Number(d.unitPrice).toLocaleString()} ${currency}` : "â€”"}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">
                        {d.deliveryCost > 0 ? `${Number(d.deliveryCost).toLocaleString()} ${currency}` : "â€”"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col gap-1 items-start">
                          <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${DELIVERY_STATUS_STYLES[d.deliveryStatus] || DELIVERY_STATUS_STYLES.PENDING}`}>
                            {d.deliveryStatus}
                          </span>
                          {isConfirmed && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" /> Confirmed
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {isConfirmed ? (
                          <div className="space-y-0.5">
                            <p className="font-semibold">
                              Accepted: {qty(d.acceptedQuantity, d.unit)} ({d.receivedCondition || "Good"})
                            </p>
                            <p className={`text-[10px] ${mutedText}`}>
                              By {d.receivedByName || "Site Engineer"} Â· {formatDate(d.actualDeliveryDate)}
                            </p>
                            {d.inspectionNotes && (
                              <p className={`text-[10px] ${mutedText}`}>Report: {d.inspectionNotes}</p>
                            )}
                            {hasDiscrepancy && (
                              <p className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                Damaged: {qty(d.damagedQuantity)}, Missing: {qty(d.missingQuantity)}
                                {d.discrepancyReason ? ` Â· ${d.discrepancyReason}` : ""}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className={`text-[11px] font-semibold ${mutedText}`}>Awaiting SE confirmation</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
