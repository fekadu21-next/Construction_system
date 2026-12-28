import { useState } from "react";

const fmtCompactETB = (val) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`;
  if (Math.abs(num) >= 1_000) return `ETB ${Math.round(num).toLocaleString()}`;
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
};

export function CategoryDonutChart({ segments, totalSpend, isDark }) {
  const [activeIdx, setActiveIdx] = useState(null);
  const size = 200;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;
  const activeSeg = activeIdx !== null ? segments[activeIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isDark ? "#1e293b" : "#f1f5f9"}
            strokeWidth={stroke}
          />
          {segments.map((seg, idx) => {
            const pct = totalSpend > 0 ? seg.amount / totalSpend : 0;
            const dashLen = pct * circumference;
            const dashOffset = -cumulativePct * circumference;
            cumulativePct += pct;
            const isActive = activeIdx === idx;
            return (
              <circle
                key={seg.category}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? stroke + 6 : stroke}
                strokeDasharray={`${dashLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300 cursor-pointer"
                style={{ opacity: activeIdx === null || isActive ? 1 : 0.4 }}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            {activeSeg ? activeSeg.category : "Total Spend"}
          </span>
          <span className="text-base font-black mt-0.5 tabular-nums text-slate-900 dark:text-white">
            {fmtCompactETB(activeSeg ? activeSeg.amount : totalSpend)}
          </span>
          {activeSeg && (
            <span
              className="mt-1 px-2 py-0.5 rounded-full text-[10px] font-black text-white"
              style={{ backgroundColor: activeSeg.color }}
            >
              {activeSeg.pct}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full divide-y divide-slate-200/60 dark:divide-slate-800/70">
        {segments.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">No approved expenses in scope.</p>
        ) : (
          segments.map((seg, idx) => {
            const isActive = activeIdx === idx;
            return (
              <div
                key={seg.category}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className={`flex items-center justify-between gap-3 py-2 px-2.5 rounded-lg transition-colors cursor-pointer ${
                  isActive ? (isDark ? "bg-slate-800/80" : "bg-slate-100") : ""
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="text-xs font-bold truncate text-slate-800 dark:text-slate-200">{seg.category}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-[11px] font-bold text-slate-400 w-9 text-right">{seg.pct}%</span>
                  <span className="text-xs font-black w-24 text-right text-slate-900 dark:text-slate-100">
                    {fmtCompactETB(seg.amount)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function PlannedVsActualChart({ items, isDark }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const visibleItems = items.slice(0, 6);
  const maxVal = Math.max(1, ...visibleItems.map((i) => Math.max(Number(i.plannedBudget || 0), Number(i.actualSpent || 0))));

  if (visibleItems.length === 0) {
    return <p className="text-xs text-slate-400 text-center py-12">No project budget records found.</p>;
  }

  const hoveredItem = hoveredIdx !== null ? visibleItems[hoveredIdx] : null;
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="flex flex-col justify-between">
      <div
        className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 min-h-[40px] ${
          isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        {hoveredItem ? (
          <>
            <span className="font-black truncate text-slate-900 dark:text-white">{hoveredItem.projectName}</span>
            <div className="flex items-center gap-2.5 shrink-0 tabular-nums font-bold">
              <span className="text-[#2563eb]">{fmtCompactETB(hoveredItem.plannedBudget)}</span>
              <span className="text-slate-400">/</span>
              <span className={hoveredItem.utilizationPct >= 85 ? "text-[#ff5c00]" : "text-[#2daebf]"}>
                {fmtCompactETB(hoveredItem.actualSpent)} ({hoveredItem.utilizationPct}%)
              </span>
            </div>
          </>
        ) : (
          <span className="text-[11px] text-slate-400 font-medium">
            Hover a project column to inspect Planned vs. Actual spend
          </span>
        )}
      </div>

      <div className="relative h-52 flex items-end gap-3 pt-2 pb-7 pl-14 pr-2">
        <div className="absolute inset-0 bottom-7 left-14 right-2 flex flex-col justify-between pointer-events-none">
          {ticks.map((t) => (
            <div key={t} className="relative w-full border-t border-dashed border-slate-200/70 dark:border-slate-800/80">
              <span className="absolute -left-14 -top-2 text-[10px] font-bold text-slate-400 tabular-nums w-12 text-right">
                {t === 0 ? "0" : fmtCompactETB(maxVal * t).replace("ETB ", "")}
              </span>
            </div>
          ))}
        </div>

        <div
          className="relative z-10 flex-1 h-full grid gap-2 sm:gap-3 items-end"
          style={{ gridTemplateColumns: `repeat(${visibleItems.length}, minmax(0, 1fr))` }}
        >
          {visibleItems.map((p, idx) => {
            const plannedH = Math.max(4, Math.round((Number(p.plannedBudget || 0) / maxVal) * 100));
            const actualH = Number(p.actualSpent || 0) > 0 ? Math.max(4, Math.round((Number(p.actualSpent || 0) / maxVal) * 100)) : 0;
            const isHovered = hoveredIdx === idx;
            const shortCode = (p.projectCode || p.projectName || "PRJ").replace(/^BM-/, "").slice(0, 9);

            return (
              <div
                key={p.id || idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`relative h-full flex flex-col justify-end items-center group cursor-pointer rounded-xl px-1 transition-colors ${
                  isHovered ? (isDark ? "bg-slate-800/40" : "bg-slate-100/80") : ""
                }`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1.5 pb-0.5">
                  <div
                    className="w-3 sm:w-4 rounded-t-md bg-[#2563eb] transition-all duration-300 group-hover:brightness-110"
                    style={{ height: `${plannedH}%` }}
                  />
                  <div
                    className={`w-3 sm:w-4 rounded-t-md transition-all duration-300 group-hover:brightness-110 ${
                      p.utilizationPct >= 85 ? "bg-[#ff5c00]" : "bg-[#2daebf]"
                    }`}
                    style={{ height: `${actualH}%` }}
                  />
                </div>
                <span className="absolute -bottom-6 text-[10px] font-bold text-slate-400 truncate max-w-[64px]">
                  {shortCode}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function MonthlyBurnTrendChart({ months, isDark, secondaryKey = "labor", secondaryLabel = "Labor" }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...months.map((m) => Number(m.total || 0)));

  if (!months || months.length === 0) {
    return <p className="text-xs text-slate-400 text-center py-8">No dated expense history in scope.</p>;
  }

  const active = hoveredIdx !== null ? months[hoveredIdx] : months[months.length - 1];

  return (
    <div className="space-y-4">
      <div
        className={`px-4 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
          isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        <span className="font-black text-slate-900 dark:text-white">{active.monthName}</span>
        <div className="flex items-center gap-4 tabular-nums font-bold">
          <span className="text-[#2563eb]">Total Expenses: {fmtCompactETB(active.total)}</span>
          <span className="text-[#16a34a]">
            {secondaryLabel}: {fmtCompactETB(active[secondaryKey] || 0)}
          </span>
        </div>
      </div>

      <div className="h-36 flex items-end gap-2 sm:gap-3 pt-2 pb-6 px-1">
        {months.map((m, idx) => {
          const totalH = Number(m.total || 0) > 0 ? Math.max(8, Math.round((Number(m.total || 0) / maxVal) * 100)) : 4;
          const secVal = Number(m[secondaryKey] || 0);
          const secH = secVal > 0 ? Math.max(6, Math.round((secVal / maxVal) * 100)) : 0;
          const isActive = hoveredIdx === idx;

          return (
            <div
              key={m.monthName}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`relative flex-1 h-full flex flex-col justify-end items-center rounded-xl px-1 cursor-pointer transition-colors ${
                isActive ? (isDark ? "bg-slate-800/50" : "bg-slate-100") : ""
              }`}
            >
              <div className="w-full flex-1 flex items-end justify-center gap-1">
                <div
                  className="w-3 sm:w-5 rounded-t-lg bg-[#2563eb]/85 transition-all duration-300"
                  style={{ height: `${totalH}%` }}
                />
                <div
                  className="w-3 sm:w-5 rounded-t-lg bg-[#16a34a] transition-all duration-300"
                  style={{ height: `${secH}%` }}
                />
              </div>
              <span className="absolute -bottom-5 text-[10px] font-bold text-slate-400 truncate max-w-full">
                {m.monthName}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
