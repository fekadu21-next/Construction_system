import { useState, useEffect, useMemo, useRef } from "react";
import {
  BarChart3,
  ShieldAlert,
  FileText,
  RefreshCw,
  Search,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Eye,
  Download,
  Printer,
  Compass,
  Activity,
  Award,
  AlertTriangle,
  Users,
  Truck,
  Flag,
  ArrowUpRight,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";
import ReceivedFinancialReportsSection from "../../components/shared/ReceivedFinancialReportsSection.jsx";

const PAGE_SIZE = 6;

const RISK_BADGE = {
  HEALTHY: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30",
  WATCH: "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30",
  CRITICAL: "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30",
};

const formatETB = (val = 0) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`;
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

const flattenSummaryMetrics = (summaryData) => {
  if (!summaryData || typeof summaryData !== "object") return [];
  const flat = [];
  const walk = (obj) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        walk(v);
        continue;
      }
      const label = k
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (c) => c.toUpperCase())
        .trim();
      let display = "";
      if (Array.isArray(v)) {
        display = v.join(", ");
      } else if (typeof v === "number") {
        const lower = k.toLowerCase();
        if (lower.includes("spent") || lower.includes("amount") || lower.includes("budget") && v > 1000) {
          display = formatETB(v);
        } else if (lower.includes("util") || lower.includes("progress") || lower.includes("time") || lower.includes("rate")) {
          display = `${v}%`;
        } else {
          display = v.toLocaleString();
        }
      } else {
        display = String(v);
      }
      flat.push({ label, value: display });
    }
  };
  walk(summaryData);
  return flat;
};

function ProgressRing({ percent = 0, size = 54, stroke = 5, color = "#2563eb", isDark }) {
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
          className={`absolute right-0 mt-2 w-76 rounded-2xl border backdrop-blur-xl shadow-2xl z-40 overflow-hidden gm-fade-up ${
            isDark ? "bg-slate-950/95 border-slate-800" : "bg-white/95 border-slate-200"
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

function ScheduleVsBurnMatrix({ projects, isDark }) {
  const [hoveredId, setHoveredId] = useState(null);
  const w = 420;
  const h = 230;
  const pad = { top: 16, right: 20, bottom: 32, left: 38 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const activeProj = projects.find((p) => p.projectId === hoveredId) || null;

  return (
    <div className="space-y-3">
      <div
        className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 min-h-[40px] ${
          isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        {activeProj ? (
          <>
            <span className="font-black truncate">{activeProj.projectName}</span>
            <div className="flex items-center gap-3 shrink-0 tabular-nums font-bold">
              <span className="text-[#16a34a]">Sched: {activeProj.scheduleProgressPct}%</span>
              <span className="text-[#ff5c00]">Burn: {activeProj.budgetBurnPct}%</span>
              <span className="text-[#2563eb]">Score: {activeProj.healthScore}</span>
            </div>
          </>
        ) : (
          <span className="text-[11px] text-slate-400 font-medium">
            Hover any project dot to compare Schedule % vs. Budget Burn %
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 overflow-visible">
        {[0, 25, 50, 75, 100].map((v) => {
          const y = pad.top + plotH - (v / 100) * plotH;
          const x = pad.left + (v / 100) * plotW;
          return (
            <g key={v}>
              <line
                x1={pad.left}
                y1={y}
                x2={w - pad.right}
                y2={y}
                stroke={isDark ? "#1e293b" : "#e2e8f0"}
                strokeDasharray="3 3"
              />
              <line
                x1={x}
                y1={pad.top}
                x2={x}
                y2={h - pad.bottom}
                stroke={isDark ? "#1e293b" : "#e2e8f0"}
                strokeDasharray="3 3"
              />
              <text x={pad.left - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-bold">
                {v}%
              </text>
              <text x={x} y={h - pad.bottom + 14} textAnchor="middle" className="fill-slate-400 text-[9px] font-bold">
                {v}%
              </text>
            </g>
          );
        })}

        <line
          x1={pad.left}
          y1={h - pad.bottom}
          x2={w - pad.right}
          y2={pad.top}
          stroke="#2daebf"
          strokeWidth="1.5"
          strokeDasharray="5 4"
          opacity="0.7"
        />

        <text x={pad.left + plotW / 2} y={h - 3} textAnchor="middle" className="fill-slate-400 text-[9px] font-bold">
          Schedule Progress %
        </text>

        {projects.map((p) => {
          const cx = pad.left + (Math.min(100, Math.max(0, p.scheduleProgressPct)) / 100) * plotW;
          const cy = pad.top + plotH - (Math.min(100, Math.max(0, p.budgetBurnPct)) / 100) * plotH;
          const color =
            p.riskLevel === "CRITICAL" ? "#ff5c00" : p.riskLevel === "WATCH" ? "#2563eb" : "#16a34a";
          const isHover = hoveredId === p.projectId;
          return (
            <g
              key={p.projectId}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredId(p.projectId)}
              onMouseLeave={() => setHoveredId(null)}
            >
              {isHover && <circle cx={cx} cy={cy} r="11" fill={color} opacity="0.22" />}
              <circle
                cx={cx}
                cy={cy}
                r={isHover ? 6.5 : 5}
                fill={color}
                stroke={isDark ? "#0f172a" : "#ffffff"}
                strokeWidth="2"
                className="transition-all duration-200"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function OperationalRadarChart({ pillars, isDark }) {
  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 76;
  const n = pillars.length;

  const getPoint = (idx, valuePct) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, valuePct)) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const dataPoints = pillars.map((p, idx) => getPoint(idx, p.value).join(",")).join(" ");

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <svg width={size} height={size} className="shrink-0 overflow-visible">
        {[25, 50, 75, 100].map((ring) => {
          const pts = pillars.map((_, idx) => getPoint(idx, ring).join(",")).join(" ");
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke={isDark ? "#1e293b" : "#e2e8f0"}
              strokeWidth="1"
            />
          );
        })}

        {pillars.map((p, idx) => {
          const [x2, y2] = getPoint(idx, 100);
          const [lx, ly] = getPoint(idx, 120);
          return (
            <g key={p.label}>
              <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={isDark ? "#1e293b" : "#e2e8f0"} strokeWidth="1" />
              <text x={lx} y={ly + 3} textAnchor="middle" className="fill-slate-400 text-[9px] font-bold">
                {p.shortLabel}
              </text>
            </g>
          );
        })}

        <polygon
          points={dataPoints}
          fill="#2563eb"
          fillOpacity="0.22"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {pillars.map((p, idx) => {
          const [px, py] = getPoint(idx, p.value);
          return <circle key={p.label} cx={px} cy={py} r="3.5" fill={p.color} />;
        })}
      </svg>

      <div className="flex-1 w-full space-y-3">
        {pillars.map((p) => (
          <div key={p.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{p.label}</span>
              <span className="tabular-nums" style={{ color: p.color }}>
                {p.value}%
              </span>
            </div>
            <div className={`h-2 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${p.value}%`, backgroundColor: p.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [projects, setProjects] = useState([]);
  const [scorecard, setScorecard] = useState([]);
  const [generatedReports, setGeneratedReports] = useState([]);
  const [milestonesSummary, setMilestonesSummary] = useState({ total: 0, completed: 0, delayed: 0 });
  const [supplySummary, setSupplySummary] = useState({ totalDeliveries: 0, onTimeRatePct: 100, operationalEquipmentPct: 100 });
  const [globalLowStock, setGlobalLowStock] = useState(0);

  const [projectFilter, setProjectFilter] = useState("ALL");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [scoreSearch, setScoreSearch] = useState("");
  const [scorePage, setScorePage] = useState(1);

  const [repSearch, setRepSearch] = useState("");
  const [repTypeFilter, setRepTypeFilter] = useState("ALL");
  const [repPage, setRepPage] = useState(1);
  const [inspectReport, setInspectReport] = useState(null);
  const [kpiModal, setKpiModal] = useState(null); // "health" | "milestones" | "workforce" | "supply" | null

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getReportsOverview();
      if (res.success && res.data) {
        setProjects(res.data.projects || []);
        setScorecard(res.data.projectScorecard || []);
        setGeneratedReports(res.data.generatedReports || []);
        setMilestonesSummary(res.data.milestonesSummary || { total: 0, completed: 0, delayed: 0 });
        setSupplySummary(res.data.supplySummary || { totalDeliveries: 0, onTimeRatePct: 100, operationalEquipmentPct: 100 });
        setGlobalLowStock(res.data.globalLowStockMaterials || 0);
      } else {
        setError(res.error || "Failed to load reports & analytics overview.");
      }
    } catch {
      setError("Failed to load reports & analytics overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  useEffect(() => {
    setScorePage(1);
    setRepPage(1);
  }, [projectFilter]);

  useEffect(() => {
    setScorePage(1);
  }, [riskFilter, scoreSearch]);

  useEffect(() => {
    setRepPage(1);
  }, [repTypeFilter, repSearch]);

  const scopedScorecard = useMemo(() => {
    return scorecard.filter((p) => (projectFilter === "ALL" ? true : p.projectId === projectFilter));
  }, [scorecard, projectFilter]);

  const scopedReports = useMemo(() => {
    return generatedReports.filter((r) => (projectFilter === "ALL" ? true : r.projectId === projectFilter));
  }, [generatedReports, projectFilter]);

  const kpis = useMemo(() => {
    const count = scopedScorecard.length;
    const avgHealth =
      count > 0 ? Math.round(scopedScorecard.reduce((acc, p) => acc + p.healthScore, 0) / count) : 0;
    const avgAttendance =
      count > 0 ? Math.round(scopedScorecard.reduce((acc, p) => acc + p.attendanceRatePct, 0) / count) : 0;
    const totalWorkers = scopedScorecard.reduce((acc, p) => acc + p.workersCount, 0);
    const overdueTasks = scopedScorecard.reduce((acc, p) => acc + p.overdueTasks, 0);
    const deliveryIssues = scopedScorecard.reduce((acc, p) => acc + p.deliveryIssues, 0);
    const criticalProjects = scopedScorecard.filter((p) => p.riskLevel === "CRITICAL").length;

    return {
      avgHealth,
      avgAttendance,
      totalWorkers,
      overdueTasks,
      deliveryIssues,
      criticalProjects,
    };
  }, [scopedScorecard]);

  const pillars = useMemo(() => {
    const n = scopedScorecard.length || 1;
    const avg = (fn) => Math.round(scopedScorecard.reduce((acc, p) => acc + fn(p), 0) / n);
    const sched = scopedScorecard.length ? avg((p) => p.scheduleProgressPct) : 0;
    const budgetCtrl = scopedScorecard.length
      ? avg((p) => Math.max(0, 100 - Math.max(0, p.budgetBurnPct - p.scheduleProgressPct)))
      : 0;
    const att = scopedScorecard.length ? avg((p) => p.attendanceRatePct) : 0;
    const deliv = scopedScorecard.length ? avg((p) => p.onTimeDeliveryPct) : 0;
    const equip = scopedScorecard.length ? avg((p) => p.equipmentReadyPct) : 0;

    return [
      { label: "Schedule Completion", shortLabel: "Schedule", value: sched, color: "#2563eb" },
      { label: "Budget Discipline", shortLabel: "Budget", value: budgetCtrl, color: "#16a34a" },
      { label: "Workforce Attendance", shortLabel: "Attendance", value: att, color: "#2daebf" },
      { label: "On-Time Delivery", shortLabel: "Delivery", value: deliv, color: "#6366f1" },
      { label: "Equipment Readiness", shortLabel: "Equipment", value: equip, color: "#ff5c00" },
    ];
  }, [scopedScorecard]);

  const riskBreakdown = useMemo(() => {
    const items = [
      { label: "Overdue Tasks", count: kpis.overdueTasks, color: "#2563eb" },
      { label: "Delivery Issues", count: kpis.deliveryIssues, color: "#ff5c00" },
      { label: "Delayed Milestones", count: milestonesSummary.delayed, color: "#6366f1" },
      { label: "Low-Stock Materials", count: globalLowStock, color: "#2daebf" },
    ];
    const total = Math.max(1, items.reduce((a, b) => a + b.count, 0));
    return { items, total };
  }, [kpis, milestonesSummary, globalLowStock]);

  const filteredScorecard = useMemo(() => {
    const q = scoreSearch.trim().toLowerCase();
    return scopedScorecard.filter((p) => {
      if (riskFilter !== "ALL" && p.riskLevel !== riskFilter) return false;
      if (q && !`${p.projectName} ${p.projectCode} ${p.projectManagerName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [scopedScorecard, riskFilter, scoreSearch]);

  const scoreTotalPages = Math.max(1, Math.ceil(filteredScorecard.length / PAGE_SIZE));
  const pagedScorecard = filteredScorecard.slice((scorePage - 1) * PAGE_SIZE, scorePage * PAGE_SIZE);

  const reportTypes = useMemo(() => {
    return ["ALL", ...Array.from(new Set(scopedReports.map((r) => r.reportType)))];
  }, [scopedReports]);

  const filteredReports = useMemo(() => {
    const q = repSearch.trim().toLowerCase();
    return scopedReports.filter((r) => {
      if (repTypeFilter !== "ALL" && r.reportType !== repTypeFilter) return false;
      if (q && !`${r.title} ${r.reportNumber} ${r.projectName} ${r.generatedByName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [scopedReports, repTypeFilter, repSearch]);

  const repTotalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE));
  const pagedReports = filteredReports.slice((repPage - 1) * PAGE_SIZE, repPage * PAGE_SIZE);

  const handleExportCSV = () => {
    const headers = [
      "Project Code",
      "Project Name",
      "Schedule %",
      "Budget Burn %",
      "Attendance %",
      "On-Time Delivery %",
      "Workers",
      "Blockers",
      "Health Score",
      "Risk Level",
    ];
    const rows = filteredScorecard.map((p) => [
      p.projectCode,
      `"${p.projectName.replace(/"/g, '""')}"`,
      p.scheduleProgressPct,
      p.budgetBurnPct,
      p.attendanceRatePct,
      p.onTimeDeliveryPct,
      p.workersCount,
      p.totalBlockers,
      p.healthScore,
      p.riskLevel,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `executive-portfolio-scorecard-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
        <div className="h-80 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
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
        .gm-fade-up { animation: gmFadeUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Cross-domain operational intelligence, risk signals, and official system reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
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

      {/* Section 1: 4 Unique Cross-Domain Clickable KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 gm-fade-up">
        <button
          type="button"
          onClick={() => setKpiModal("health")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Portfolio Health</span>
              <div className="text-2xl font-black mt-3 tabular-nums">{kpis.avgHealth} / 100</div>
              <p className="text-xs text-[#ff5c00] mt-1 font-bold flex items-center gap-1">
                {kpis.criticalProjects} critical project(s) <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </p>
            </div>
            <ProgressRing
              percent={kpis.avgHealth}
              size={58}
              stroke={5}
              color={kpis.avgHealth >= 75 ? "#16a34a" : kpis.avgHealth >= 50 ? "#2563eb" : "#ff5c00"}
              isDark={isDark}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setKpiModal("milestones")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Milestones Completed</span>
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a] group-hover:scale-110 transition-transform">
              <Flag className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">
            {milestonesSummary.completed} <span className="text-sm font-bold text-slate-400">/ {milestonesSummary.total}</span>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>{milestonesSummary.delayed} delayed milestones</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#16a34a] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setKpiModal("workforce")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Workforce Attendance</span>
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf] group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{kpis.avgAttendance}%</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>{kpis.totalWorkers} assigned site workers</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#2daebf] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setKpiModal("supply")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Supply &amp; Fleet</span>
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{supplySummary.onTimeRatePct}%</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>On-time · {supplySummary.operationalEquipmentPct}% fleet ready</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#ff5c00] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>
      </div>

      {/* Section 2: Cross-Domain BI Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gm-fade-up" style={{ animationDelay: "60ms" }}>
        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#16a34a] to-transparent" />
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
                <Activity className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Schedule Progress vs. Budget Burn</h2>
                <p className="text-xs text-slate-400">Cross-project efficiency matrix</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 text-[10px] font-bold shrink-0">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#16a34a]" /> Healthy</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#ff5c00]" /> Risk</span>
            </div>
          </div>
          <ScheduleVsBurnMatrix projects={scopedScorecard} isDark={isDark} />
        </div>

        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#ff5c00] to-transparent" />
          <div className="flex items-center gap-3 mb-5">
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
              <Compass className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Departmental Operational Pillars</h2>
              <p className="text-xs text-slate-400">Company-wide performance across 5 core domains</p>
            </div>
          </div>
          <OperationalRadarChart pillars={pillars} isDark={isDark} />
        </div>
      </div>

      {/* Risk Source Distribution Strip */}
      <div className={`rounded-3xl border p-6 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00]">
              <ShieldAlert className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Cross-Module Risk Source Distribution</h2>
              <p className="text-xs text-slate-400">Where operational bottlenecks originate across the platform</p>
            </div>
          </div>
        </div>

        <div className={`h-3 w-full rounded-full overflow-hidden flex mb-4 ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
          {riskBreakdown.items.map((item) => {
            const pct = (item.count / riskBreakdown.total) * 100;
            if (pct <= 0) return null;
            return <div key={item.label} style={{ width: `${pct}%`, backgroundColor: item.color }} />;
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {riskBreakdown.items.map((item) => (
            <div
              key={item.label}
              className={`p-3 rounded-2xl border flex items-center justify-between ${
                isDark ? "bg-slate-950/50 border-slate-800" : "bg-slate-50 border-slate-200"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-xs font-bold truncate">{item.label}</span>
              </div>
              <span className="text-sm font-black tabular-nums">{item.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Project Executive Scorecard */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="p-6 border-b border-slate-200/70 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <Award className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Project Executive Scorecard ({filteredScorecard.length})</h2>
              <p className="text-xs text-slate-400">Click any project card to scope analytics &amp; reports</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search project or PM..."
                value={scoreSearch}
                onChange={(e) => setScoreSearch(e.target.value)}
                className={`pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#2563eb] ${
                  isDark ? "bg-slate-950 border-slate-800 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              {["ALL", "HEALTHY", "WATCH", "CRITICAL"].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setRiskFilter(lvl)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    riskFilter === lvl
                      ? "bg-[#2563eb] text-white"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {lvl === "ALL" ? "All" : lvl.charAt(0) + lvl.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6">
          {pagedScorecard.length === 0 ? (
            <p className="text-center py-10 text-xs text-slate-400">No projects match the current filter.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedScorecard.map((p) => (
                <div
                  key={p.projectId}
                  onClick={() => setProjectFilter(p.projectId === projectFilter ? "ALL" : p.projectId)}
                  className={`rounded-2xl border border-t-2 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
                    p.riskLevel === "CRITICAL"
                      ? "border-t-[#ff5c00]"
                      : p.riskLevel === "WATCH"
                      ? "border-t-[#2563eb]"
                      : "border-t-[#16a34a]"
                  } ${
                    projectFilter === p.projectId
                      ? "ring-2 ring-[#2563eb]"
                      : isDark
                      ? "bg-slate-950/60 border-slate-800"
                      : "bg-slate-50/70 border-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-[#2563eb]">{p.projectCode}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${RISK_BADGE[p.riskLevel]}`}>
                          {p.riskLevel}
                        </span>
                      </div>
                      <h3 className="text-sm font-black truncate mt-1">{p.projectName}</h3>
                      <p className="text-[11px] text-slate-400 truncate">PM: {p.projectManagerName}</p>
                    </div>
                    <ProgressRing
                      percent={p.healthScore}
                      size={48}
                      stroke={4.5}
                      color={p.riskLevel === "CRITICAL" ? "#ff5c00" : p.riskLevel === "WATCH" ? "#2563eb" : "#16a34a"}
                      isDark={isDark}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2 mt-4 pt-3.5 border-t border-slate-200/70 dark:border-slate-800 text-center">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Schedule</span>
                      <span className="text-xs font-black tabular-nums text-[#2563eb]">{p.scheduleProgressPct}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Attend.</span>
                      <span className="text-xs font-black tabular-nums text-[#16a34a]">{p.attendanceRatePct}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Delivery</span>
                      <span className="text-xs font-black tabular-nums text-[#2daebf]">{p.onTimeDeliveryPct}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Blockers</span>
                      <span className={`text-xs font-black tabular-nums ${p.totalBlockers > 0 ? "text-[#ff5c00]" : "text-slate-400"}`}>
                        {p.totalBlockers}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {filteredScorecard.length > PAGE_SIZE && (
          <div className="px-6 py-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {(scorePage - 1) * PAGE_SIZE + 1}–{Math.min(scorePage * PAGE_SIZE, filteredScorecard.length)} of {filteredScorecard.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={scorePage <= 1}
                onClick={() => setScorePage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={scorePage >= scoreTotalPages}
                onClick={() => setScorePage((p) => Math.min(scoreTotalPages, p + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 4: Accountant Financial Reports Distribution */}
      <ReceivedFinancialReportsSection
        title="Received Financial Reports (Accountant)"
        subtitle="Financial reports generated and distributed by project accountants for executive oversight"
        projectFilter={projectFilter}
      />

      {/* Section 5: Official System & Financial Reports (GeneratedReport) */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="p-6 border-b border-slate-200/70 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Official System &amp; Financial Reports ({filteredReports.length})</h2>
              <p className="text-xs text-slate-400">Generated by Accounting &amp; department managers across the platform</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <FilterPopover
              label="All Report Types"
              value={repTypeFilter}
              icon={FileText}
              isDark={isDark}
              onChange={setRepTypeFilter}
              options={reportTypes.map((t) => ({
                value: t,
                label: t === "ALL" ? "All Report Types" : t.replace(/_/g, " "),
              }))}
            />

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search reports..."
                value={repSearch}
                onChange={(e) => setRepSearch(e.target.value)}
                className={`pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#2563eb] ${
                  isDark ? "bg-slate-950 border-slate-800 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {pagedReports.length === 0 ? (
            <div className="col-span-full py-10 text-center text-xs text-slate-400">
              No system reports match the current filter.
            </div>
          ) : (
            pagedReports.map((r) => {
              const metrics = flattenSummaryMetrics(r.summaryData);
              return (
                <div
                  key={r.id}
                  className={`group rounded-2xl border border-l-4 border-l-[#2563eb] p-5 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50/70 border-slate-200"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-[#2563eb]/15 text-[#2563eb]">
                            {r.reportNumber}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#2daebf]/15 text-[#2daebf]">
                            {r.reportType.replace(/_/g, " ")}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400">
                            {r.fileFormat}
                          </span>
                          {r.reportingPeriod && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              · {r.reportingPeriod}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-black truncate pt-0.5">{r.title}</h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => setInspectReport(r)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#2563eb] hover:text-white hover:border-[#2563eb] transition-colors cursor-pointer shrink-0"
                        title="Full View & Print"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>

                    {r.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {r.description}
                      </p>
                    )}

                    {metrics.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {metrics.slice(0, 4).map((m) => (
                          <div
                            key={m.label}
                            className={`px-2.5 py-2 rounded-xl border ${
                              isDark ? "bg-slate-900/70 border-slate-800" : "bg-white border-slate-200/80"
                            }`}
                          >
                            <span className="text-[9px] font-bold uppercase text-slate-400 block truncate">
                              {m.label}
                            </span>
                            <span className="text-xs font-black tabular-nums truncate block mt-0.5">
                              {m.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="truncate">
                      {r.projectName} · By {r.generatedByName}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {filteredReports.length > PAGE_SIZE && (
          <div className="px-6 py-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {(repPage - 1) * PAGE_SIZE + 1}–{Math.min(repPage * PAGE_SIZE, filteredReports.length)} of {filteredReports.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={repPage <= 1}
                onClick={() => setRepPage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={repPage >= repTotalPages}
                onClick={() => setRepPage((p) => Math.min(repTotalPages, p + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* KPI Drill-Down Modal */}
      {kpiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden gm-fade-up ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">
                  {kpiModal === "health" && `Portfolio Risk & Critical Projects (${kpis.criticalProjects} Critical)`}
                  {kpiModal === "milestones" && `Milestones Breakdown (${milestonesSummary.total} Total)`}
                  {kpiModal === "workforce" && `Workforce & Attendance by Project (${kpis.totalWorkers} Workers)`}
                  {kpiModal === "supply" && `Supply Chain & Fleet Readiness (${supplySummary.totalDeliveries} Deliveries)`}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Platform-wide breakdown across active projects
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKpiModal(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[72vh] overflow-y-auto space-y-3">
              {kpiModal === "health" &&
                [...scopedScorecard]
                  .sort((a, b) => a.healthScore - b.healthScore)
                  .map((p) => {
                    const reasons = [];
                    if (p.budgetBurnPct >= 85) reasons.push(`High Burn ${p.budgetBurnPct}%`);
                    if (p.budgetBurnPct - p.scheduleProgressPct >= 25 && p.budgetBurnPct >= 30) {
                      reasons.push(`Burn +${p.budgetBurnPct - p.scheduleProgressPct}pt ahead of Schedule`);
                    }
                    if (p.totalBlockers > 0) reasons.push(`${p.totalBlockers} Blocker(s)`);
                    if (reasons.length === 0) reasons.push("On track");

                    return (
                      <div
                        key={p.projectId}
                        onClick={() => {
                          setProjectFilter(p.projectId);
                          setKpiModal(null);
                        }}
                        className={`p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          p.riskLevel === "CRITICAL"
                            ? "border-[#ff5c00]/40 bg-[#ff5c00]/5"
                            : isDark
                            ? "border-slate-800 bg-slate-950/60 hover:border-[#2563eb]"
                            : "border-slate-200 bg-slate-50 hover:border-[#2563eb]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black truncate">{p.projectName}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${RISK_BADGE[p.riskLevel]}`}>
                              {p.riskLevel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            {reasons.join(" · ")} · Sched {p.scheduleProgressPct}% · Burn {p.budgetBurnPct}%
                          </p>
                        </div>
                        <span className="text-sm font-black tabular-nums shrink-0">{p.healthScore}/100</span>
                      </div>
                    );
                  })}

              {kpiModal === "milestones" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="p-3 rounded-2xl bg-[#16a34a]/10 border border-[#16a34a]/30">
                      <span className="text-[10px] font-bold text-[#16a34a] block">COMPLETED</span>
                      <span className="text-xl font-black">{milestonesSummary.completed}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#2563eb]/10 border border-[#2563eb]/30">
                      <span className="text-[10px] font-bold text-[#2563eb] block">IN PROGRESS</span>
                      <span className="text-xl font-black">{milestonesSummary.inProgress || 0}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#2daebf]/10 border border-[#2daebf]/30">
                      <span className="text-[10px] font-bold text-[#2daebf] block">UPCOMING</span>
                      <span className="text-xl font-black">{milestonesSummary.upcoming || 0}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#ff5c00]/10 border border-[#ff5c00]/30">
                      <span className="text-[10px] font-bold text-[#ff5c00] block">DELAYED</span>
                      <span className="text-xl font-black">{milestonesSummary.delayed}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {scopedScorecard.map((p) => (
                      <div
                        key={p.projectId}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                          isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <span className="text-xs font-black truncate">{p.projectName}</span>
                        <span className="text-xs font-bold text-[#2563eb] tabular-nums">
                          {p.scheduleProgressPct}% Schedule · {p.overdueTasks} Overdue Tasks
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {kpiModal === "workforce" &&
                [...scopedScorecard]
                  .sort((a, b) => a.attendanceRatePct - b.attendanceRatePct)
                  .map((p) => (
                    <div
                      key={p.projectId}
                      className={`p-4 rounded-2xl border flex items-center justify-between ${
                        isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-black">{p.projectName}</p>
                        <p className="text-xs text-slate-400">{p.workersCount} assigned site workers</p>
                      </div>
                      <span className="text-sm font-black text-[#16a34a] tabular-nums">{p.attendanceRatePct}%</span>
                    </div>
                  ))}

              {kpiModal === "supply" &&
                [...scopedScorecard]
                  .sort((a, b) => a.onTimeDeliveryPct - b.onTimeDeliveryPct)
                  .map((p) => (
                    <div
                      key={p.projectId}
                      className={`p-4 rounded-2xl border flex items-center justify-between ${
                        isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-black">{p.projectName}</p>
                        <p className="text-xs text-slate-400">
                          {p.deliveryIssues} delivery issue(s) · {p.equipmentReadyPct}% fleet ready
                        </p>
                      </div>
                      <span className="text-sm font-black text-[#2daebf] tabular-nums">
                        {p.onTimeDeliveryPct}% On-Time
                      </span>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      )}

      {/* Report Inspection Modal */}
      {inspectReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-black text-[#2563eb]">{inspectReport.reportNumber}</span>
                <h3 className="text-base font-black mt-0.5">{inspectReport.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {inspectReport.projectName} · By {inspectReport.generatedByName} ({inspectReport.generatedByRole})
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Print / Save PDF"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setInspectReport(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4 text-xs">
              {inspectReport.description && (
                <p className="leading-relaxed text-slate-500 dark:text-slate-300">{inspectReport.description}</p>
              )}
              {inspectReport.summaryData && typeof inspectReport.summaryData === "object" ? (
                <div className="grid grid-cols-2 gap-3">
                  {flattenSummaryMetrics(inspectReport.summaryData).map((m) => (
                    <div
                      key={m.label}
                      className={`p-3 rounded-2xl border ${
                        isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        {m.label}
                      </span>
                      <span className="font-black mt-0.5 block">{m.value}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">No structured summary snapshot attached.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
