import { useState, useEffect, useMemo, useRef } from "react";
import {
  Wallet,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  ArrowRight,
  SlidersHorizontal,
  ShieldAlert,
  PieChart,
  BarChart3,
  Clock,
  Sparkles,
  ArrowUpRight,
  Activity,
  History,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";

const PAGE_SIZE = 6;

const CATEGORY_COLORS = [
  "#2563eb", // Electric Blue
  "#2daebf", // Teal
  "#ff5c00", // High-Impact Orange
  "#16a34a", // Action Green
  "#6366f1", // Indigo
  "#f59e0b", // Amber
  "#ec4899", // Pink
  "#64748b", // Slate
];

const ADJ_STATUS_BADGE = {
  PENDING: "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30",
  APPROVED: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30",
  REJECTED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
};

const formatETB = (val = 0) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) {
    return `ETB ${(num / 1_000_000).toFixed(2)}M`;
  }
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

const formatFullETB = (val = 0) =>
  `ETB ${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

function ProgressRing({ percent = 0, size = 52, stroke = 5, color = "#2563eb", isDark }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDark ? "#1e293b" : "#e2e8f0"}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[11px] font-black tabular-nums">{pct}%</span>
    </div>
  );
}

function FilterPopover({ label, value, options, onChange, icon: Icon, isDark }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filteredOpts = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          value !== "ALL"
            ? "bg-[#2563eb]/10 border-[#2563eb]/40 text-[#2563eb]"
            : isDark
            ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-700"
            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
        }`}
      >
        {Icon && <Icon className="w-4 h-4 shrink-0 opacity-80" />}
        <span className="max-w-[180px] truncate">{selected ? selected.label : label}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-72 rounded-2xl border shadow-2xl z-40 overflow-hidden ${
            isDark ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200"
          }`}
        >
          {options.length > 6 && (
            <div className="p-2.5 border-b border-slate-200/70 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  placeholder={`Filter ${label.toLowerCase()}...`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isDark ? "bg-slate-900 text-white placeholder-slate-500" : "bg-slate-100 text-slate-900"
                  }`}
                />
              </div>
            </div>
          )}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOpts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No matches</p>
            ) : (
              filteredOpts.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#2563eb] text-white"
                        : isDark
                        ? "hover:bg-slate-800 text-slate-200"
                        : "hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryDonutChart({ segments, totalSpend, isDark }) {
  const [activeIdx, setActiveIdx] = useState(null);
  const size = 210;
  const stroke = 28;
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
          <span className="text-lg font-black mt-0.5 tabular-nums">
            {formatETB(activeSeg ? activeSeg.amount : totalSpend)}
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
          <p className="text-xs text-slate-400 text-center py-8">No recorded expenses in scope.</p>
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
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-xs font-bold truncate">{seg.category}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-[11px] font-bold text-slate-400 w-8 text-right">{seg.pct}%</span>
                  <span className="text-xs font-black w-20 text-right">{formatETB(seg.amount)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function PlannedVsActualChart({ items, isDark }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...items.map((i) => Math.max(i.plannedBudget, i.actualSpent)));

  if (items.length === 0) {
    return <p className="text-xs text-slate-400 text-center py-10">No project budget records found.</p>;
  }

  const hoveredItem = hoveredIdx !== null ? items[hoveredIdx] : null;
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="flex flex-col justify-between h-full">
      <div
        className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 min-h-[42px] ${
          isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        {hoveredItem ? (
          <>
            <span className="font-black truncate">{hoveredItem.projectName}</span>
            <div className="flex items-center gap-3 shrink-0 tabular-nums font-bold">
              <span className="text-[#2563eb]">{formatETB(hoveredItem.plannedBudget)}</span>
              <span className="text-slate-400">/</span>
              <span className={hoveredItem.utilizationPct >= 85 ? "text-[#ff5c00]" : "text-[#2daebf]"}>
                {formatETB(hoveredItem.actualSpent)} ({hoveredItem.utilizationPct}%)
              </span>
            </div>
          </>
        ) : (
          <span className="text-[11px] text-slate-400 font-medium">
            Hover a project column to inspect Planned vs. Actual spend
          </span>
        )}
      </div>

      <div className="relative h-52 flex items-end gap-3 pt-2 pb-7 pl-12 pr-2">
        <div className="absolute inset-0 bottom-7 left-12 right-2 flex flex-col justify-between pointer-events-none">
          {ticks.map((t) => (
            <div key={t} className="relative w-full border-t border-dashed border-slate-200/70 dark:border-slate-800/80">
              <span className="absolute -left-12 -top-2 text-[10px] font-bold text-slate-400 tabular-nums w-10 text-right">
                {t === 0 ? "0" : formatETB(maxVal * t).replace("ETB ", "")}
              </span>
            </div>
          ))}
        </div>

        <div className="relative z-10 flex-1 h-full grid grid-cols-6 gap-2 sm:gap-3 items-end">
          {items.map((p, idx) => {
            const plannedH = Math.max(4, Math.round((p.plannedBudget / maxVal) * 100));
            const actualH = p.actualSpent > 0 ? Math.max(4, Math.round((p.actualSpent / maxVal) * 100)) : 0;
            const isHovered = hoveredIdx === idx;
            const shortCode = (p.projectCode || p.projectName).replace(/^BM-/, "").slice(0, 8);

            return (
              <div
                key={p.projectId}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`h-full flex flex-col justify-end items-center group cursor-pointer rounded-xl px-1 transition-colors ${
                  isHovered ? (isDark ? "bg-slate-800/40" : "bg-slate-100/80") : ""
                }`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1 pb-0.5">
                  <div
                    className="w-3 sm:w-4 rounded-t-md bg-[#2563eb] transition-all duration-500 group-hover:brightness-110"
                    style={{ height: `${plannedH}%` }}
                  />
                  <div
                    className={`w-3 sm:w-4 rounded-t-md transition-all duration-500 group-hover:brightness-110 ${
                      p.utilizationPct >= 85 ? "bg-[#ff5c00]" : "bg-[#2daebf]"
                    }`}
                    style={{ height: `${actualH}%` }}
                  />
                </div>
                <span className="absolute -bottom-6 text-[10px] font-bold text-slate-400 truncate max-w-[54px]">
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

function MonthlyBurnTrendChart({ months, isDark }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...months.map((m) => m.total));

  if (months.length === 0) {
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
        <span className="font-black">
          {active.label} <span className="text-slate-400 font-semibold">({active.count} entries)</span>
        </span>
        <div className="flex items-center gap-4 tabular-nums font-bold">
          <span className="text-[#2563eb]">Recorded: {formatETB(active.total)}</span>
          <span className="text-[#16a34a]">Cash Paid: {formatETB(active.paid)}</span>
        </div>
      </div>

      <div className="h-36 flex items-end gap-2 sm:gap-3 pt-2 pb-6 px-1">
        {months.map((m, idx) => {
          const totalH = Math.max(8, Math.round((m.total / maxVal) * 100));
          const paidH = m.paid > 0 ? Math.max(6, Math.round((m.paid / maxVal) * 100)) : 0;
          const isActive = hoveredIdx === idx;
          return (
            <div
              key={m.key}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`relative flex-1 h-full flex flex-col justify-end items-center rounded-xl px-1 cursor-pointer transition-colors ${
                isActive ? (isDark ? "bg-slate-800/50" : "bg-slate-100") : ""
              }`}
            >
              <div className="w-full flex-1 flex items-end justify-center gap-1">
                <div
                  className="w-3 sm:w-5 rounded-t-lg bg-[#2563eb]/85 transition-all duration-500"
                  style={{ height: `${totalH}%` }}
                />
                <div
                  className="w-3 sm:w-5 rounded-t-lg bg-[#16a34a] transition-all duration-500"
                  style={{ height: `${paidH}%` }}
                />
              </div>
              <span className="absolute -bottom-5 text-[10px] font-bold text-slate-400 truncate max-w-full">
                {m.shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function FinancePage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [projects, setProjects] = useState([]);
  const [projectHealth, setProjectHealth] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [adjustmentRequests, setAdjustmentRequests] = useState([]);
  const [revisions, setRevisions] = useState([]);

  const [projectFilter, setProjectFilter] = useState("ALL");
  const [govTab, setGovTab] = useState("adjustments"); // adjustments | revisions
  const [adjStatusFilter, setAdjStatusFilter] = useState("ALL");
  const [healthSearch, setHealthSearch] = useState("");
  const [healthPage, setHealthPage] = useState(1);

  const [showAlertsModal, setShowAlertsModal] = useState(false);
  const [selectedAdj, setSelectedAdj] = useState(null);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getFinanceOverview();
      if (res.success && res.data) {
        setProjects(res.data.projects || []);
        setProjectHealth(res.data.projectHealth || []);
        setExpenses(res.data.expenses || []);
        setAdjustmentRequests(res.data.adjustmentRequests || []);
        setRevisions(res.data.revisions || []);
      } else {
        setError(res.error || "Failed to load finance & expenses overview.");
      }
    } catch {
      setError("Failed to load finance & expenses overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  useEffect(() => {
    setHealthPage(1);
  }, [projectFilter, healthSearch]);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const scopedHealth = useMemo(() => {
    return projectHealth.filter((p) => (projectFilter === "ALL" ? true : p.projectId === projectFilter));
  }, [projectHealth, projectFilter]);

  const scopedExpenses = useMemo(() => {
    return expenses.filter((e) => (projectFilter === "ALL" ? true : e.projectId === projectFilter));
  }, [expenses, projectFilter]);

  const scopedAdjustments = useMemo(() => {
    return adjustmentRequests.filter((a) => (projectFilter === "ALL" ? true : a.projectId === projectFilter));
  }, [adjustmentRequests, projectFilter]);

  const scopedRevisions = useMemo(() => {
    return revisions.filter((r) => (projectFilter === "ALL" ? true : r.projectId === projectFilter));
  }, [revisions, projectFilter]);

  const kpis = useMemo(() => {
    const planned = scopedHealth.reduce((acc, p) => acc + Number(p.plannedBudget || 0), 0);
    const spent = scopedHealth.reduce((acc, p) => acc + Number(p.actualSpent || 0), 0);
    const paidOutflow = scopedHealth.reduce((acc, p) => acc + Number(p.paidOutflow || 0), 0);
    const unpaidPayables = scopedHealth.reduce((acc, p) => acc + Number(p.unpaidPayables || 0), 0);
    const remaining = planned - spent;
    const utilizationPct = planned > 0 ? Math.round((spent / planned) * 100) : 0;

    const highBurnProjects = scopedHealth.filter((p) => p.isHighBurn);
    const varianceAlerts = scopedHealth.filter((p) => p.isBurnAheadOfProgress);
    const pendingAdj = scopedAdjustments.filter((a) => a.status === "PENDING");
    const pendingExpenses = scopedExpenses.filter((e) => e.approvalStatus === "PENDING");

    return {
      planned,
      spent,
      paidOutflow,
      unpaidPayables,
      remaining,
      utilizationPct,
      highBurnProjects,
      varianceAlerts,
      pendingAdj,
      pendingExpenses,
      alertsCount: highBurnProjects.length + varianceAlerts.length + pendingAdj.length + pendingExpenses.length,
    };
  }, [scopedHealth, scopedAdjustments, scopedExpenses]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map();
    let total = 0;
    for (const e of scopedExpenses) {
      const raw = String(e.category || "Other").trim();
      const label = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      const amt = Number(e.amount || 0);
      total += amt;
      map.set(label, (map.get(label) || 0) + amt);
    }
    const sorted = Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({
        ...item,
        pct: total > 0 ? Math.round((item.amount / total) * 100) : 0,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }));
    return { segments: sorted, totalSpend: total };
  }, [scopedExpenses]);

  const monthlyTrend = useMemo(() => {
    const map = new Map();
    for (const e of scopedExpenses) {
      if (!e.expenseDate) continue;
      const d = new Date(e.expenseDate);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: d.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
          shortLabel: d.toLocaleDateString(undefined, { month: "short", year: "2-digit" }),
          total: 0,
          paid: 0,
          count: 0,
        });
      }
      const bucket = map.get(key);
      bucket.total += Number(e.amount || 0);
      if (e.paymentStatus === "PAID" || e.status === "PAID") {
        bucket.paid += Number(e.amount || 0);
      }
      bucket.count += 1;
    }
    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-8);
  }, [scopedExpenses]);

  const topBudgetBars = useMemo(() => {
    return [...scopedHealth]
      .sort((a, b) => b.plannedBudget - a.plannedBudget || b.actualSpent - a.actualSpent)
      .slice(0, 6);
  }, [scopedHealth]);

  const filteredAdjustments = useMemo(() => {
    return scopedAdjustments.filter((a) => (adjStatusFilter === "ALL" ? true : a.status === adjStatusFilter));
  }, [scopedAdjustments, adjStatusFilter]);

  const filteredHealthCards = useMemo(() => {
    const q = healthSearch.trim().toLowerCase();
    return scopedHealth.filter((p) => {
      if (!q) return true;
      return p.projectName.toLowerCase().includes(q) || (p.projectCode || "").toLowerCase().includes(q);
    });
  }, [scopedHealth, healthSearch]);

  const totalHealthPages = Math.max(1, Math.ceil(filteredHealthCards.length / PAGE_SIZE));
  const pagedHealthCards = filteredHealthCards.slice((healthPage - 1) * PAGE_SIZE, healthPage * PAGE_SIZE);

  const handleReviewSubmit = async (decision) => {
    if (!selectedAdj) return;
    setSubmittingReview(true);
    try {
      const res = await dashboardApi.reviewBudgetAdjustment(selectedAdj.id, {
        status: decision,
        reviewComment: reviewComment.trim(),
      });
      if (res.success) {
        showToast("success", res.message || `Request ${decision.toLowerCase()} successfully.`);
        setSelectedAdj(null);
        setReviewComment("");
        await loadData(true);
      } else {
        showToast("error", res.error || "Failed to submit decision.");
      }
    } catch {
      showToast("error", "Failed to submit decision.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="h-96 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-12">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes gmDrawLine {
          from { stroke-dashoffset: 160; }
          to { stroke-dashoffset: 0; }
        }
        .gm-fade-up { animation: gmFadeUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .gm-draw-line { stroke-dasharray: 160; animation: gmDrawLine 1.1s ease-out both; }
      `}</style>

      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-5 py-3.5 rounded-2xl shadow-2xl border text-xs font-bold transition-all ${
            toast.type === "success"
              ? "bg-[#16a34a] text-white border-emerald-400/30"
              : "bg-rose-600 text-white border-rose-400/30"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header & Global Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Finance &amp; Expenses</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Platform-wide budgets, cash outflow, burn trends, and adjustment governance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <FilterPopover
            label="All Projects"
            value={projectFilter}
            icon={Building2}
            isDark={isDark}
            onChange={setProjectFilter}
            options={[
              { value: "ALL", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.projectName })),
            ]}
          />
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Section 1: 4 Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 gm-fade-up">
        {/* Planned Budget */}
        <div className={`group relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Planned Budget</span>
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-4">
            <div>
              <div className="text-2xl font-black tabular-nums">{formatETB(kpis.planned)}</div>
              <p className="text-xs text-slate-400 mt-1.5 font-medium">
                {scopedHealth.length} active · {scopedRevisions.length} revision{scopedRevisions.length === 1 ? "" : "s"}
              </p>
            </div>
            <svg width="64" height="26" viewBox="0 0 68 28" className="shrink-0 overflow-visible">
              <path
                d="M2 22 L16 17 L28 19 L42 10 L54 12 L66 4"
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="gm-draw-line"
              />
              <circle cx="66" cy="4" r="3" fill="#2563eb" />
            </svg>
          </div>
        </div>

        {/* Actual Spent & Cash Paid */}
        <div className={`group relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Spent / Cash Paid</span>
              <div className="text-2xl font-black mt-4 tabular-nums">{formatETB(kpis.spent)}</div>
              <p className="text-xs text-slate-400 mt-1.5 font-medium">
                Paid {formatETB(kpis.paidOutflow)} · Due {formatETB(kpis.unpaidPayables)}
              </p>
            </div>
            <ProgressRing
              percent={kpis.utilizationPct}
              size={60}
              stroke={5.5}
              color={kpis.utilizationPct >= 85 ? "#ff5c00" : "#2daebf"}
              isDark={isDark}
            />
          </div>
        </div>

        {/* Remaining Budget */}
        <div className={`group relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl ${cardSurface}`}>
          <div
            className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${
              kpis.remaining >= 0 ? "from-[#16a34a] via-[#22c55e]" : "from-[#ff5c00] via-rose-500"
            } to-transparent`}
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Remaining Headroom</span>
            <span
              className={`p-2.5 rounded-2xl group-hover:scale-110 transition-transform ${
                kpis.remaining >= 0 ? "bg-[#16a34a]/15 text-[#16a34a]" : "bg-[#ff5c00]/15 text-[#ff5c00]"
              }`}
            >
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-4">
            <div>
              <div className={`text-2xl font-black tabular-nums ${kpis.remaining < 0 ? "text-[#ff5c00]" : ""}`}>
                {formatETB(kpis.remaining)}
              </div>
              <p className="text-xs text-slate-400 mt-1.5 font-medium">
                {kpis.remaining >= 0 ? "Available budget" : "Over allocated budget"}
              </p>
            </div>
            <svg width="64" height="26" viewBox="0 0 68 28" className="shrink-0 overflow-visible">
              <path
                d="M2 6 L18 9 L32 11 L46 14 L58 17 L66 19"
                fill="none"
                stroke={kpis.remaining >= 0 ? "#16a34a" : "#ff5c00"}
                strokeWidth="2.5"
                strokeLinecap="round"
                className="gm-draw-line"
              />
              <circle cx="66" cy="19" r="3" fill={kpis.remaining >= 0 ? "#16a34a" : "#ff5c00"} />
            </svg>
          </div>
        </div>

        {/* Clickable Executive Budget Alerts Card */}
        <button
          type="button"
          onClick={() => setShowAlertsModal(true)}
          className={`group relative overflow-hidden text-left rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${
            kpis.alertsCount > 0
              ? "border-[#ff5c00]/50 bg-gradient-to-br from-[#ff5c00]/15 via-[#ff5c00]/5 to-transparent"
              : cardSurface
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00]">Budget Alerts</span>
              {kpis.alertsCount > 0 && <span className="w-2 h-2 rounded-full bg-[#ff5c00] animate-ping" />}
            </div>
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-4">
            <span className="text-2xl font-black tabular-nums">{kpis.alertsCount}</span>
            <span className="text-xs font-bold text-[#ff5c00] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Inspect <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1.5 font-medium truncate">
            {kpis.highBurnProjects.length} Burn · {kpis.varianceAlerts.length} Variance · {kpis.pendingAdj.length} Adj
          </p>
        </button>
      </div>

      {/* Section 2: Compact Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gm-fade-up" style={{ animationDelay: "60ms" }}>
        <div className={`relative overflow-hidden rounded-3xl border p-6 flex flex-col justify-between transition-shadow hover:shadow-lg ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center gap-3 mb-5">
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <PieChart className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Cost Distribution by Category</h2>
              <p className="text-xs text-slate-400">Spend share from recorded project expenses</p>
            </div>
          </div>

          <CategoryDonutChart
            segments={categoryBreakdown.segments}
            totalSpend={categoryBreakdown.totalSpend}
            isDark={isDark}
          />
        </div>

        <div className={`relative overflow-hidden rounded-3xl border p-6 flex flex-col justify-between transition-shadow hover:shadow-lg ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Planned vs. Actual Spend</h2>
                <p className="text-xs text-slate-400">Top active projects</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" /> Planned
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2daebf]" /> Actual
              </span>
            </div>
          </div>

          <PlannedVsActualChart items={topBudgetBars} isDark={isDark} />
        </div>
      </div>

      {/* Monthly Burn Rate Trend */}
      <div className={`relative overflow-hidden rounded-3xl border p-6 gm-fade-up ${cardSurface}`} style={{ animationDelay: "100ms" }}>
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#16a34a] to-transparent" />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a]">
              <Activity className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Monthly Burn Rate &amp; Cash Outflow</h2>
              <p className="text-xs text-slate-400">Recorded monthly expenses vs. settled cash payments</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-bold">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" /> Recorded
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" /> Cash Paid
            </span>
          </div>
        </div>

        <MonthlyBurnTrendChart months={monthlyTrend} isDark={isDark} />
      </div>

      {/* Section 3: Budget Governance (Adjustment Requests & Revision Audit Trail) */}
      <div className={`rounded-3xl border p-6 sm:p-7 ${cardSurface}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00]">
              {govTab === "adjustments" ? <SlidersHorizontal className="w-4 h-4" /> : <History className="w-4 h-4" />}
            </span>
            <div>
              <h2 className="text-base font-black">
                {govTab === "adjustments" ? "Budget Adjustment Requests" : "Budget Revision Audit Trail"}
              </h2>
              <p className="text-xs text-slate-400">
                {govTab === "adjustments"
                  ? "Click any request to inspect full details and approve or reject"
                  : "Historical approved budget revisions across projects"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setGovTab("adjustments")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  govTab === "adjustments"
                    ? "bg-[#2563eb] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Requests ({scopedAdjustments.length})
              </button>
              <button
                type="button"
                onClick={() => setGovTab("revisions")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  govTab === "revisions"
                    ? "bg-[#2563eb] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Revisions ({scopedRevisions.length})
              </button>
            </div>

            {govTab === "adjustments" && (
              <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
                {["ALL", "PENDING", "APPROVED", "REJECTED"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAdjStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      adjStatusFilter === st
                        ? "bg-[#ff5c00] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {st === "ALL" ? "All" : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {govTab === "adjustments" ? (
          filteredAdjustments.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No budget adjustment requests match the current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredAdjustments.map((req) => (
                <div
                  key={req.id}
                  onClick={() => {
                    setSelectedAdj(req);
                    setReviewComment(req.reviewComment || "");
                  }}
                  className={`group rounded-2xl border border-l-4 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer flex flex-col justify-between gap-4 ${
                    req.status === "PENDING"
                      ? "border-l-[#ff5c00]"
                      : req.status === "APPROVED"
                      ? "border-l-[#16a34a]"
                      : "border-l-rose-500"
                  } ${
                    isDark
                      ? "bg-slate-950/60 border-slate-800 hover:border-[#2563eb]/60"
                      : "bg-slate-50/70 border-slate-200 hover:border-[#2563eb]/60"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black tracking-wide text-[#2563eb]">
                        {req.requestNumber}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          ADJ_STATUS_BADGE[req.status] || ADJ_STATUS_BADGE.PENDING
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-black leading-snug">{req.projectName}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">By {req.requestedByName}</p>
                    </div>

                    <div
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-black tabular-nums ${
                        isDark ? "bg-slate-900/80 border-slate-800" : "bg-white border-slate-200"
                      }`}
                    >
                      <span className="text-slate-400">{formatETB(req.currentBudget)}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-[#ff5c00]">+{formatFullETB(req.requestedAmount)}</span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {req.reason}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 font-medium">
                      {new Date(req.createdAt).toLocaleDateString()}
                    </span>
                    <span className="text-xs font-bold text-[#2563eb] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      {req.status === "PENDING" ? "Inspect & Decide" : "View Details"}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : scopedRevisions.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No budget revisions recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scopedRevisions.map((rev) => (
              <div
                key={rev.id}
                className={`rounded-2xl border border-l-4 border-l-[#16a34a] p-4 flex flex-col justify-between gap-2.5 ${
                  isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50/70 border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black truncate">{rev.projectName}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#16a34a]/15 text-[#16a34a] tabular-nums">
                    +{formatETB(rev.changeAmount)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold tabular-nums text-slate-400">
                  <span>{formatETB(rev.previousBudget)}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span className={isDark ? "text-white" : "text-slate-900"}>{formatETB(rev.revisedBudget)}</span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-2">{rev.reason}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span>Approved by {rev.approvedByName}</span>
                  <span>{new Date(rev.revisionDate).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 4: Paginated Project Budget Health */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="p-6 sm:p-7 border-b border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a]">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Project Budget Health ({filteredHealthCards.length})</h2>
              <p className="text-xs text-slate-400">
                Budget burn vs. physical progress, cash paid, and category split
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search project or code..."
              value={healthSearch}
              onChange={(e) => setHealthSearch(e.target.value)}
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:border-[#2563eb] ${
                isDark
                  ? "bg-slate-950 border-slate-800 text-white placeholder-slate-500"
                  : "bg-slate-50 border-slate-200 text-slate-900"
              }`}
            />
          </div>
        </div>

        <div className="p-6 sm:p-7">
          {pagedHealthCards.length === 0 ? (
            <p className="text-center py-12 text-xs text-slate-400">No projects match your search.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {pagedHealthCards.map((p) => {
                const totalCat = p.materialsSpent + p.laborSpent + p.equipmentSpent + p.otherSpent;
                const matPct = totalCat > 0 ? Math.round((p.materialsSpent / totalCat) * 100) : 0;
                const labPct = totalCat > 0 ? Math.round((p.laborSpent / totalCat) * 100) : 0;
                const eqPct = totalCat > 0 ? Math.round((p.equipmentSpent / totalCat) * 100) : 0;

                return (
                  <div
                    key={p.projectId}
                    className={`rounded-2xl border border-t-2 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                      p.isHighBurn || p.isBurnAheadOfProgress ? "border-t-[#ff5c00]" : "border-t-[#2563eb]"
                    } ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50/70 border-slate-200"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#2563eb]">
                            {p.projectCode || "PRJ"}
                          </span>
                          {p.isBurnAheadOfProgress && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#ff5c00]/15 text-[#ff5c00]">
                              Burn &gt; Progress
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-black truncate mt-0.5">{p.projectName}</h3>
                        <p className="text-[11px] text-slate-400 truncate">{p.siteName}</p>
                      </div>
                      <ProgressRing
                        percent={p.utilizationPct}
                        size={50}
                        stroke={4.5}
                        color={p.isHighBurn ? "#ff5c00" : "#2563eb"}
                        isDark={isDark}
                      />
                    </div>

                    {/* Burn vs Physical Progress mini comparison */}
                    <div className="mt-3.5 space-y-1.5 text-[10px] font-bold">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Physical Progress</span>
                        <span className="text-[#16a34a] tabular-nums">{p.physicalProgressPct}%</span>
                      </div>
                      <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                        <div
                          className="h-full rounded-full bg-[#16a34a] transition-all duration-500"
                          style={{ width: `${Math.min(100, p.physicalProgressPct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-4 pt-3.5 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Planned</span>
                        <span className="font-black tabular-nums">{formatETB(p.plannedBudget)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Paid</span>
                        <span className="font-black tabular-nums">{formatETB(p.paidOutflow)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Payables</span>
                        <span className="font-black tabular-nums text-[#ff5c00]">{formatETB(p.unpaidPayables)}</span>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className={`h-1.5 w-full rounded-full overflow-hidden flex ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                        {matPct > 0 && <div style={{ width: `${matPct}%` }} className="bg-[#2563eb]" />}
                        {labPct > 0 && <div style={{ width: `${labPct}%` }} className="bg-[#2daebf]" />}
                        {eqPct > 0 && <div style={{ width: `${eqPct}%` }} className="bg-[#ff5c00]" />}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                        <span className="text-[#2563eb]">Mat {formatETB(p.materialsSpent)}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#2daebf]">Lab {formatETB(p.laborSpent)}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#ff5c00]">Eq {formatETB(p.equipmentSpent)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {filteredHealthCards.length > PAGE_SIZE && (
          <div className="px-6 py-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {(healthPage - 1) * PAGE_SIZE + 1}–{Math.min(healthPage * PAGE_SIZE, filteredHealthCards.length)} of{" "}
              {filteredHealthCards.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={healthPage <= 1}
                onClick={() => setHealthPage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={healthPage >= totalHealthPages}
                onClick={() => setHealthPage((p) => Math.min(totalHealthPages, p + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Budget Alerts Modal */}
      {showAlertsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00]">
                  <ShieldAlert className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-black">Executive Budget Alerts ({kpis.alertsCount})</h3>
                  <p className="text-xs text-slate-400">
                    High-burn projects, cost-vs-progress variances, pending adjustments &amp; approvals
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAlertsModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[74vh] overflow-y-auto space-y-6">
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
                  High Burn (&ge;85%) &amp; Burn-vs-Progress Variance ({kpis.highBurnProjects.length + kpis.varianceAlerts.length})
                </h4>
                {kpis.highBurnProjects.length === 0 && kpis.varianceAlerts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No high-burn or variance alerts.</p>
                ) : (
                  <div className="space-y-2.5">
                    {[...new Map([...kpis.highBurnProjects, ...kpis.varianceAlerts].map((p) => [p.projectId, p])).values()].map(
                      (p) => (
                        <div
                          key={p.projectId}
                          className="flex items-center justify-between p-4 rounded-2xl border border-[#ff5c00]/30 bg-[#ff5c00]/5"
                        >
                          <div>
                            <p className="text-sm font-black">{p.projectName}</p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              Burn: {p.utilizationPct}% ({formatETB(p.actualSpent)}) · Physical Progress: {p.physicalProgressPct}%
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-xl bg-[#ff5c00] text-white text-xs font-black tabular-nums">
                            {p.isHighBurn ? `${p.utilizationPct}% Burn` : `+${p.varianceGap}pt Gap`}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
                  Pending Adjustment Requests ({kpis.pendingAdj.length})
                </h4>
                {kpis.pendingAdj.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No pending budget adjustment requests.</p>
                ) : (
                  <div className="space-y-2.5">
                    {kpis.pendingAdj.map((req) => (
                      <div
                        key={req.id}
                        className={`flex items-center justify-between gap-3 p-4 rounded-2xl border ${
                          isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-black truncate">
                            {req.requestNumber} · {req.projectName}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Requested +{formatFullETB(req.requestedAmount)} by {req.requestedByName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAlertsModal(false);
                            setSelectedAdj(req);
                            setReviewComment("");
                          }}
                          className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
                  Pending Expense Approvals ({kpis.pendingExpenses.length})
                </h4>
                {kpis.pendingExpenses.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">All project expenses have been reviewed.</p>
                ) : (
                  <div className="space-y-2">
                    {kpis.pendingExpenses.slice(0, 6).map((exp) => (
                      <div
                        key={exp.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border ${
                          isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-black truncate">{exp.description || exp.category}</p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {exp.projectName} · {exp.category}
                          </p>
                        </div>
                        <span className="text-xs font-black text-[#ff5c00] tabular-nums shrink-0">
                          {formatETB(exp.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Budget Adjustment Detail & Approval Modal */}
      {selectedAdj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-black text-[#2563eb]">{selectedAdj.requestNumber}</span>
                <h3 className="text-base font-black mt-0.5">{selectedAdj.projectName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAdj(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className={`p-3.5 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-slate-400 block mb-1">Current</span>
                  <span className="font-black tabular-nums text-sm">{formatETB(selectedAdj.currentBudget)}</span>
                </div>
                <div className="p-3.5 rounded-2xl border border-[#ff5c00]/30 bg-[#ff5c00]/5">
                  <span className="text-[#ff5c00] block mb-1">Requested</span>
                  <span className="font-black text-[#ff5c00] tabular-nums text-sm">
                    +{formatFullETB(selectedAdj.requestedAmount)}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl border border-[#16a34a]/30 bg-[#16a34a]/5">
                  <span className="text-[#16a34a] block mb-1">New Total</span>
                  <span className="font-black text-[#16a34a] tabular-nums text-sm">
                    {formatETB(selectedAdj.newBudget)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Justification · {selectedAdj.requestedByName}
                </span>
                <p className="text-xs leading-relaxed p-4 rounded-2xl bg-slate-500/5 border border-slate-500/15">
                  {selectedAdj.reason}
                </p>
              </div>

              {selectedAdj.status === "PENDING" ? (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                      Executive Review Comment (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Add approval conditions or rejection notes..."
                      className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs focus:outline-none focus:border-[#2563eb] ${
                        isDark ? "bg-slate-950 border-slate-800 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={submittingReview}
                      onClick={() => handleReviewSubmit("REJECTED")}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#ff5c00] hover:bg-orange-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={submittingReview}
                      onClick={() => handleReviewSubmit("APPROVED")}
                      className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve Adjustment</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Status:{" "}
                    <strong className={isDark ? "text-slate-100" : "text-slate-900"}>{selectedAdj.status}</strong>
                  </span>
                  {selectedAdj.reviewedByName && (
                    <span className="text-slate-400">Reviewed by {selectedAdj.reviewedByName}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
