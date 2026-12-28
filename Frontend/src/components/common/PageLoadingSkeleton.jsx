import { Loader2 } from "lucide-react";

/**
 * Consistent KPI + content loading skeleton for Project Manager and Site Engineer pages.
 * Renders themed KPI placeholder cards and a table/panel skeleton so pages never
 * flash a blank white background while loading.
 */
export default function PageLoadingSkeleton({
  isDark = false,
  kpiCount = 4,
  kpiLabels = [],
  showTabs = false,
  message = "Loading data...",
}) {
  const cardCls = isDark
    ? "bg-[#0d1c33] border-slate-800"
    : "bg-white border-slate-200/80 shadow-xs";
  const barCls = isDark ? "bg-slate-800" : "bg-slate-200/80";
  const subBarCls = isDark ? "bg-slate-800/70" : "bg-slate-100";

  const gridCols =
    kpiCount === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : kpiCount === 3
      ? "grid-cols-1 sm:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4";

  return (
    <div className="space-y-5">
      {/* KPI Skeleton Row */}
      <div className={`grid ${gridCols} gap-4`}>
        {Array.from({ length: kpiCount }).map((_, idx) => {
          const labelText = kpiLabels[idx];
          return (
            <div key={idx} className={`rounded-2xl border p-4 animate-pulse ${cardCls}`}>
              {labelText ? (
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                  {labelText}
                </p>
              ) : (
                <div className={`h-2.5 w-24 rounded ${subBarCls}`} />
              )}
              <div className="flex items-end justify-between gap-2 mt-2.5">
                <div className={`h-7 w-16 rounded-lg ${barCls}`} />
                <div className={`h-5 w-14 rounded-full ${subBarCls}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional Tab Bar Skeleton */}
      {showTabs && (
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-9 w-24 rounded-xl border animate-pulse ${cardCls}`}
            />
          ))}
        </div>
      )}

      {/* Content / Table Skeleton */}
      <div className={`rounded-2xl border overflow-hidden ${cardCls}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
          <div className={`h-4 w-40 rounded animate-pulse ${barCls}`} />
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
            <span>{message}</span>
          </div>
        </div>
        <div className="p-5 space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className={`h-12 rounded-xl ${subBarCls}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
