import { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckSquare,
  AlertTriangle,
  Flag,
  FileText,
  Search,
  Building2,
  MapPin,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  RotateCcw,
  HardHat,
  Flame,
  Calendar,
  TrendingUp,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";

const PAGE_SIZE = 8;

const TASK_STATUS_BADGE = {
  COMPLETED: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  IN_PROGRESS: "bg-blue-500/15 text-[#2563eb] border-blue-500/30",
  PENDING: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  ON_HOLD: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  BLOCKED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
  DELAYED: "bg-orange-500/15 text-[#ff5c00] border-orange-500/30",
  CANCELLED: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

const PRIORITY_BADGE = {
  URGENT: "bg-rose-600 text-white",
  CRITICAL: "bg-rose-600 text-white",
  HIGH: "bg-[#ff5c00] text-white",
  MEDIUM: "bg-blue-500/15 text-[#2563eb]",
  LOW: "bg-slate-500/15 text-slate-400",
};

const REPORT_BADGE = {
  APPROVED: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30",
  REVIEWED: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30",
  PENDING_REVIEW: "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30",
  FLAGGED: "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30",
  REJECTED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
  CHANGES_REQUESTED: "bg-amber-500/15 text-amber-500 border-amber-500/30",
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("") || "SE";

const getDueCountdown = (dueDate, status) => {
  if (!dueDate || status === "COMPLETED" || status === "CANCELLED") return null;
  const diff = Math.ceil((new Date(dueDate).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { label: `${Math.abs(diff)}d overdue`, cls: "text-[#ff5c00] bg-[#ff5c00]/15 border-[#ff5c00]/30" };
  if (diff <= 5) return { label: `${diff}d left`, cls: "text-amber-500 bg-amber-500/15 border-amber-500/30" };
  return { label: `${diff}d left`, cls: "text-slate-400 bg-slate-500/10 border-slate-500/20" };
};

function ProgressRing({ percent = 0, size = 44, stroke = 4, color = "#2563eb", isDark }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={isDark ? "#1e293b" : "#e2e8f0"} strokeWidth={stroke} />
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
      <span className="absolute text-[10px] font-black text-slate-900 dark:text-white">{pct}%</span>
    </div>
  );
}

function FilterPopover({ icon: Icon, label, value, options, onChange, isDark, accent = "blue" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const selectedOpt = options.find((o) => o.value === value) || options[0];
  const isFiltered = value !== "ALL";

  const filteredOpts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const activeColor =
    accent === "teal"
      ? "bg-[#2daebf]/15 border-[#2daebf]/50 text-[#2daebf]"
      : "bg-[#2563eb]/15 border-[#2563eb]/50 text-[#2563eb]";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          isFiltered
            ? activeColor
            : isDark
            ? "bg-slate-900/70 border-slate-700/80 text-slate-200 hover:border-slate-600"
            : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300"
        }`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span className="max-w-[160px] truncate">{selectedOpt?.label || label}</span>
        {selectedOpt?.count !== undefined && (
          <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-black ${isDark ? "bg-slate-800 text-slate-300" : "bg-white text-slate-600"}`}>
            {selectedOpt.count}
          </span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 mt-2 w-64 rounded-2xl border shadow-2xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0d1c33] border-slate-700/80 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}
        >
          {options.length > 6 && (
            <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={`Filter ${label.toLowerCase()}...`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full pl-8 pr-2.5 py-1.5 rounded-lg text-xs focus:outline-none ${
                    isDark ? "bg-slate-900 text-white placeholder-slate-500" : "bg-slate-100 text-slate-900"
                  }`}
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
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
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#2563eb] text-white"
                        : isDark
                        ? "hover:bg-slate-800 text-slate-200"
                        : "hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.count !== undefined && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isSelected ? "bg-white/20 text-white" : "text-slate-400"}`}>
                          {opt.count}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </span>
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

function PaginationFooter({ page, totalPages, totalItems, onPageChange, isDark }) {
  if (totalItems <= PAGE_SIZE) return null;
  return (
    <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
      <span className="text-xs font-semibold text-slate-400">
        {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalItems)} of {totalItems}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className={`flex items-center gap-1 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-sm shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function TasksPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [tasks, setTasks] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [progressReports, setProgressReports] = useState([]);
  const [projects, setProjects] = useState([]);

  const [projectFilter, setProjectFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");

  const [dirTab, setDirTab] = useState("tasks");
  const [search, setSearch] = useState("");
  const [engineerFilter, setEngineerFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dirPage, setDirPage] = useState(1);

  const [repSearch, setRepSearch] = useState("");
  const [repStatusFilter, setRepStatusFilter] = useState("ALL");
  const [repPage, setRepPage] = useState(1);

  const [inspectTask, setInspectTask] = useState(null);
  const [taskModalTab, setTaskModalTab] = useState("details");
  const [inspectReport, setInspectReport] = useState(null);

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getTasksOverview();
      if (res.success && res.data) {
        setTasks(res.data.tasks || []);
        setMilestones(res.data.milestones || []);
        setProgressReports(res.data.progressReports || []);
        setProjects(res.data.projects || []);
      } else {
        setError(res.error || "Failed to load tasks & progress overview.");
      }
    } catch {
      setError("Failed to load tasks & progress overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  useEffect(() => { setDirPage(1); }, [dirTab, projectFilter, siteFilter, search, engineerFilter, priorityFilter, statusFilter]);
  useEffect(() => { setRepPage(1); }, [projectFilter, siteFilter, repSearch, repStatusFilter]);

  const handleProjectChange = (nextId) => {
    setProjectFilter(nextId);
    setSiteFilter("ALL");
  };

  const availableSites = useMemo(() => {
    const set = new Set();
    for (const p of projects) {
      if (projectFilter !== "ALL" && p.id !== projectFilter) continue;
      if (p.siteName) set.add(p.siteName);
    }
    return Array.from(set).sort();
  }, [projects, projectFilter]);

  const scopedTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (projectFilter !== "ALL" && t.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && t.siteName !== siteFilter) return false;
      return true;
    });
  }, [tasks, projectFilter, siteFilter]);

  const scopedMilestones = useMemo(() => {
    return milestones.filter((m) => {
      if (projectFilter !== "ALL" && m.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && m.siteName !== siteFilter) return false;
      return true;
    });
  }, [milestones, projectFilter, siteFilter]);

  const scopedReports = useMemo(() => {
    return progressReports.filter((r) => {
      if (projectFilter !== "ALL" && r.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && r.siteName !== siteFilter) return false;
      return true;
    });
  }, [progressReports, projectFilter, siteFilter]);

  const scheduleAlerts = useMemo(() => {
    const taskAlerts = scopedTasks
      .filter((t) => t.isDelayedOrBlocked)
      .map((t) => ({
        id: `t_${t.id}`,
        kind: "TASK",
        title: t.taskName,
        projectName: t.projectName,
        siteName: t.siteName,
        owner: t.assignedToName,
        dueDate: t.dueDate,
        progressPercent: t.progressPercent,
        reason: t.isOverdue ? "Overdue" : t.issues ? "Blocker" : t.status,
      }));
    const msAlerts = scopedMilestones
      .filter((m) => m.isOverdue)
      .map((m) => ({
        id: `m_${m.id}`,
        kind: "MILESTONE",
        title: m.milestoneName,
        projectName: m.projectName,
        siteName: m.siteName,
        owner: m.assignedEngineerName,
        dueDate: m.dueDate,
        progressPercent: m.progressPercent,
        reason: m.status === "DELAYED" ? "Delayed" : "Overdue",
      }));
    return [...taskAlerts, ...msAlerts];
  }, [scopedTasks, scopedMilestones]);

  const overview = useMemo(() => {
    const totalTasks = scopedTasks.length;
    const completedTasks = scopedTasks.filter((t) => t.status === "COMPLETED").length;
    const inProgressTasks = scopedTasks.filter((t) => t.status === "IN_PROGRESS").length;
    const avgProgress =
      totalTasks > 0
        ? Math.round(scopedTasks.reduce((acc, t) => acc + Number(t.progressPercent || 0), 0) / totalTasks)
        : 0;
    const pendingReports = scopedReports.filter((r) => r.reviewStatus === "PENDING_REVIEW").length;

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      avgProgress,
      delayedCount: scheduleAlerts.length,
      totalMilestones: scopedMilestones.length,
      totalReports: scopedReports.length,
      pendingReports,
    };
  }, [scopedTasks, scopedMilestones, scopedReports, scheduleAlerts]);

  const projectBreakdown = useMemo(() => {
    return projects
      .filter((p) => (siteFilter === "ALL" ? true : p.siteName === siteFilter))
      .map((p) => {
        const pTasks = tasks.filter((t) => t.projectId === p.id);
        const pMs = milestones.filter((m) => m.projectId === p.id);
        const completedT = pTasks.filter((t) => t.status === "COMPLETED").length;
        const completedM = pMs.filter((m) => m.status === "COMPLETED").length;
        const avgPct =
          pTasks.length > 0
            ? Math.round(pTasks.reduce((acc, t) => acc + Number(t.progressPercent || 0), 0) / pTasks.length)
            : pMs.length > 0
            ? Math.round(pMs.reduce((acc, m) => acc + Number(m.progressPercent || 0), 0) / pMs.length)
            : 0;

        return {
          ...p,
          totalTasks: pTasks.length,
          completedTasks: completedT,
          totalMilestones: pMs.length,
          completedMilestones: completedM,
          progressPercent: avgPct,
        };
      })
      .sort((a, b) => b.totalTasks - a.totalTasks);
  }, [projects, tasks, milestones, siteFilter]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedTasks.filter((t) => {
      if (engineerFilter !== "ALL" && t.assignedToName !== engineerFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (statusFilter === "DELAYED" && !t.isDelayedOrBlocked) return false;
      if (statusFilter !== "ALL" && statusFilter !== "DELAYED" && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.taskName} ${t.wbsCode || ""} ${t.projectName} ${t.milestoneName} ${t.assignedToName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedTasks, search, engineerFilter, priorityFilter, statusFilter]);

  const filteredMilestones = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedMilestones.filter((m) => {
      if (engineerFilter !== "ALL" && m.assignedEngineerName !== engineerFilter) return false;
      if (statusFilter === "DELAYED" && !m.isOverdue) return false;
      if (statusFilter !== "ALL" && statusFilter !== "DELAYED" && m.status !== statusFilter) return false;
      if (q) {
        const hay = `${m.milestoneName} ${m.projectName} ${m.assignedEngineerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedMilestones, search, engineerFilter, statusFilter]);

  const activeDirRows = dirTab === "tasks" ? filteredTasks : filteredMilestones;
  const dirTotalPages = Math.max(1, Math.ceil(activeDirRows.length / PAGE_SIZE));
  const safeDirPage = Math.min(dirPage, dirTotalPages);
  const paginatedDirRows = useMemo(() => {
    const start = (safeDirPage - 1) * PAGE_SIZE;
    return activeDirRows.slice(start, start + PAGE_SIZE);
  }, [activeDirRows, safeDirPage]);

  const filteredReports = useMemo(() => {
    const q = repSearch.trim().toLowerCase();
    return scopedReports.filter((r) => {
      if (repStatusFilter !== "ALL" && r.reviewStatus !== repStatusFilter) return false;
      if (q) {
        const hay = `${r.reportTitle} ${r.projectName} ${r.siteEngineerName} ${r.workCompleted}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedReports, repSearch, repStatusFilter]);

  const repTotalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE));
  const safeRepPage = Math.min(repPage, repTotalPages);
  const paginatedReports = useMemo(() => {
    const start = (safeRepPage - 1) * PAGE_SIZE;
    return filteredReports.slice(start, start + PAGE_SIZE);
  }, [filteredReports, safeRepPage]);

  const projectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects", count: projects.length },
      ...projects.map((p) => ({ value: p.id, label: p.projectName })),
    ],
    [projects]
  );

  const siteOptions = useMemo(
    () => [
      { value: "ALL", label: "All Sites", count: availableSites.length },
      ...availableSites.map((s) => ({ value: s, label: s })),
    ],
    [availableSites]
  );

  const engineerOptions = useMemo(() => {
    const names = Array.from(
      new Set([
        ...scopedTasks.map((t) => t.assignedToName),
        ...scopedMilestones.map((m) => m.assignedEngineerName),
      ].filter(Boolean))
    ).sort();
    return [
      { value: "ALL", label: "All Engineers", count: names.length },
      ...names.map((n) => ({ value: n, label: n })),
    ];
  }, [scopedTasks, scopedMilestones]);

  const priorityOptions = [
    { value: "ALL", label: "All Priorities" },
    { value: "URGENT", label: "Urgent" },
    { value: "HIGH", label: "High" },
    { value: "MEDIUM", label: "Medium" },
    { value: "LOW", label: "Low" },
  ];

  const cardBg = isDark
    ? "bg-[#0d1c33]/95 border-slate-800/90 shadow-lg shadow-slate-950/30"
    : "bg-white border-slate-200/90 shadow-sm";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-[3px] border-[#2563eb] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Tasks &amp; Progress</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => loadData(true)} className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Top Scope Bar */}
      <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
        <div className="flex flex-wrap items-center gap-2.5">
          <FilterPopover icon={Building2} label="Projects" value={projectFilter} options={projectOptions} onChange={handleProjectChange} isDark={isDark} accent="blue" />
          <FilterPopover icon={MapPin} label="Sites" value={siteFilter} options={siteOptions} onChange={setSiteFilter} isDark={isDark} accent="teal" />
          {(projectFilter !== "ALL" || siteFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setProjectFilter("ALL");
                setSiteFilter("ALL");
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] hover:bg-[#ff5c00]/25 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadData(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/25 transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* SECTION 1: OVERVIEW KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] to-[#2daebf]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Tasks</span>
            <div className="p-2.5 rounded-xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform"><CheckSquare className="w-5 h-5" /></div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-slate-900 dark:text-white">{overview.totalTasks}</p>
            <span className="text-xs font-bold text-[#22c55e]">{overview.completedTasks} Done</span>
            <span className="text-xs text-slate-400">· {overview.inProgressTasks} Active</span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden flex ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            {overview.totalTasks > 0 && (
              <>
                <div className="bg-[#22c55e] h-full transition-all duration-500" style={{ width: `${(overview.completedTasks / overview.totalTasks) * 100}%` }} />
                <div className="bg-[#2563eb] h-full transition-all duration-500" style={{ width: `${(overview.inProgressTasks / overview.totalTasks) * 100}%` }} />
              </>
            )}
          </div>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#16a34a] to-[#22c55e]" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Progress</span>
              <p className="text-3xl font-black text-[#22c55e] mt-2">{overview.avgProgress}%</p>
            </div>
            <ProgressRing percent={overview.avgProgress} size={58} stroke={5} color="#22c55e" isDark={isDark} />
          </div>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff5c00] to-rose-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Alerts</span>
            <div className="p-2.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform relative">
              <AlertTriangle className="w-5 h-5" />
              {overview.delayedCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5c00] animate-ping" />}
            </div>
          </div>
          <p className="text-3xl font-black text-[#ff5c00] mt-2">{overview.delayedCount}</p>
          <p className="text-xs text-slate-400 mt-1">Overdue or blocked</p>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2daebf] to-cyan-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Milestones &amp; Reports</span>
            <div className="p-2.5 rounded-xl bg-[#2daebf]/15 text-[#2daebf] group-hover:scale-110 transition-transform"><Flag className="w-5 h-5" /></div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-slate-900 dark:text-white">{overview.totalMilestones}</p>
            <span className="text-xs font-bold text-[#2daebf]">Milestones</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{overview.totalReports} Reports · {overview.pendingReports} Pending PM</p>
        </div>
      </div>

      {/* SECTION 2: SCHEDULE ALERTS */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff5c00]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">Schedule Alerts</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ff5c00]/15 text-[#ff5c00] border border-[#ff5c00]/30">
            {scheduleAlerts.length}
          </span>
        </div>

        {scheduleAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">On schedule</div>
        ) : (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto">
            {scheduleAlerts.map((a) => (
              <div
                key={a.id}
                className={`p-4 rounded-xl border border-l-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  isDark ? "border-slate-800 border-l-[#ff5c00] bg-[#ff5c00]/5" : "border-orange-200 border-l-[#ff5c00] bg-orange-50/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{a.title}</p>
                    <p className="text-[10px] text-slate-400 truncate">{a.projectName}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-orange-500/15 text-[#ff5c00] border-orange-500/30 shrink-0">
                    {a.reason}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{a.owner}</span>
                  <span className="font-mono">{a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "—"}</span>
                </div>
                <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                  <div className="h-full bg-[#ff5c00] rounded-full" style={{ width: `${a.progressPercent}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 3: PROJECT PROGRESS BREAKDOWN */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#2563eb]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">Projects Progress</span>
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto">
          {projectBreakdown.map((p) => {
            const selected = projectFilter === p.id;
            const ringColor = p.progressPercent >= 75 ? "#22c55e" : p.progressPercent >= 40 ? "#2563eb" : "#ff5c00";
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleProjectChange(selected ? "ALL" : p.id)}
                className={`group p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                  selected
                    ? "bg-[#2563eb]/10 border-[#2563eb] ring-2 ring-[#2563eb]/25"
                    : isDark
                    ? "border-slate-800 bg-slate-900/40 hover:border-slate-700"
                    : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{p.projectName}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">PM: {p.projectManagerName}</p>
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] font-bold">
                    <span className="px-1.5 py-0.5 rounded bg-[#2563eb]/10 text-[#2563eb]">{p.completedTasks}/{p.totalTasks} Tasks</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#2daebf]/10 text-[#2daebf]">{p.completedMilestones}/{p.totalMilestones} MS</span>
                  </div>
                </div>
                <ProgressRing percent={p.progressPercent} size={48} stroke={4} color={ringColor} isDark={isDark} />
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: MODERN CARD-ROW DIRECTORY (TASKS & MILESTONES) */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className={`p-1 rounded-xl border flex items-center gap-1 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <button
              type="button"
              onClick={() => setDirTab("tasks")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                dirTab === "tasks" ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25" : isDark ? "text-slate-400 hover:text-white" : "text-slate-600"
              }`}
            >
              Tasks ({filteredTasks.length})
            </button>
            <button
              type="button"
              onClick={() => setDirTab("milestones")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                dirTab === "milestones" ? "bg-[#2daebf] text-white shadow-sm shadow-cyan-600/25" : isDark ? "text-slate-400 hover:text-white" : "text-slate-600"
              }`}
            >
              Milestones ({filteredMilestones.length})
            </button>
          </div>
          <span className="text-xs font-semibold text-slate-400">{safeDirPage} / {dirTotalPages}</span>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={`Search ${dirTab}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 ${
                  isDark ? "bg-slate-900/70 border-slate-700 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            <FilterPopover icon={HardHat} label="Engineer" value={engineerFilter} options={engineerOptions} onChange={setEngineerFilter} isDark={isDark} accent="blue" />
            {dirTab === "tasks" && (
              <FilterPopover icon={Flame} label="Priority" value={priorityFilter} options={priorityOptions} onChange={setPriorityFilter} isDark={isDark} accent="teal" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: "All", activeCls: "bg-[#2563eb] text-white" },
              { id: "PENDING", label: "Pending", activeCls: "bg-slate-600 text-white" },
              { id: "IN_PROGRESS", label: "Active", activeCls: "bg-[#2daebf] text-white" },
              { id: "COMPLETED", label: "Done", activeCls: "bg-[#16a34a] text-white" },
              { id: "DELAYED", label: "Delayed", activeCls: "bg-[#ff5c00] text-white" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === st.id
                    ? st.activeCls
                    : isDark ? "bg-slate-900/70 text-slate-400 hover:text-white border border-slate-700/80" : "bg-slate-50 text-slate-600 border border-slate-200"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Card-Row List */}
        <div className="p-4 space-y-2.5">
          {paginatedDirRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No matching records</div>
          ) : dirTab === "tasks" ? (
            paginatedDirRows.map((t) => {
              const countdown = getDueCountdown(t.dueDate, t.status);
              const ringColor = t.progressPercent >= 100 ? "#22c55e" : t.isOverdue ? "#ff5c00" : "#2563eb";
              return (
                <div
                  key={t.id}
                  className={`group p-3.5 rounded-2xl border border-l-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    t.isOverdue ? "border-l-[#ff5c00]" : t.status === "COMPLETED" ? "border-l-[#22c55e]" : "border-l-[#2563eb]"
                  } ${isDark ? "border-slate-800 bg-slate-900/40 hover:bg-slate-800/50" : "border-slate-200 bg-slate-50/50 hover:bg-white"}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <ProgressRing percent={t.progressPercent} size={44} stroke={4} color={ringColor} isDark={isDark} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#2563eb]/10 text-[#2563eb]">{t.wbsCode || "TASK"}</span>
                        <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">{t.taskName}</p>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {t.projectName} · {t.milestoneName}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-500/10 text-xs">
                      <span className="w-5 h-5 rounded-lg bg-[#2563eb]/20 text-[#2563eb] font-black text-[9px] flex items-center justify-center">
                        {getInitials(t.assignedToName)}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200 max-w-[110px] truncate">{t.assignedToName}</span>
                    </div>

                    {countdown && (
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${countdown.cls}`}>
                        {countdown.label}
                      </span>
                    )}

                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.MEDIUM}`}>
                      {t.priority}
                    </span>

                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${TASK_STATUS_BADGE[t.status] || TASK_STATUS_BADGE.PENDING}`}>
                      {t.status.replace(/_/g, " ")}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setInspectTask(t);
                        setTaskModalTab("details");
                      }}
                      className={`p-2 rounded-xl border transition-all cursor-pointer hover:scale-105 ${
                        isDark
                          ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb] hover:text-white"
                          : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:text-white"
                      }`}
                      title="View Task Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            paginatedDirRows.map((m) => {
              const countdown = getDueCountdown(m.dueDate, m.status);
              const ringColor = m.progressPercent >= 100 ? "#22c55e" : m.isOverdue ? "#ff5c00" : "#2daebf";
              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl border border-l-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    m.isOverdue ? "border-l-[#ff5c00]" : m.status === "COMPLETED" ? "border-l-[#22c55e]" : "border-l-[#2daebf]"
                  } ${isDark ? "border-slate-800 bg-slate-900/40 hover:bg-slate-800/50" : "border-slate-200 bg-slate-50/50 hover:bg-white"}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <ProgressRing percent={m.progressPercent} size={44} stroke={4} color={ringColor} isDark={isDark} />
                    <div className="min-w-0">
                      <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">{m.milestoneName}</p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {m.projectName} · Weight {m.weight}%
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-500/10 text-xs">
                      <span className="w-5 h-5 rounded-lg bg-[#2daebf]/20 text-[#2daebf] font-black text-[9px] flex items-center justify-center">
                        {getInitials(m.assignedEngineerName)}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200 max-w-[110px] truncate">{m.assignedEngineerName}</span>
                    </div>

                    {countdown && (
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${countdown.cls}`}>
                        {countdown.label}
                      </span>
                    )}

                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400">
                      {m.verificationStatus}
                    </span>

                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${TASK_STATUS_BADGE[m.status] || TASK_STATUS_BADGE.PENDING}`}>
                      {m.status.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <PaginationFooter page={safeDirPage} totalPages={dirTotalPages} totalItems={activeDirRows.length} onPageChange={setDirPage} isDark={isDark} />
      </div>

      {/* SECTION 5: MODERN FIELD PROGRESS REPORTS CARDS */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2daebf]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Progress Reports ({filteredReports.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search reports..."
                value={repSearch}
                onChange={(e) => setRepSearch(e.target.value)}
                className={`pl-9 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 ${
                  isDark ? "bg-slate-900/70 border-slate-700 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            {["ALL", "PENDING_REVIEW", "REVIEWED", "FLAGGED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setRepStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  repStatusFilter === st
                    ? "bg-[#2563eb] text-white"
                    : isDark ? "bg-slate-900/70 text-slate-400 border border-slate-700/80" : "bg-slate-50 text-slate-600 border border-slate-200"
                }`}
              >
                {st === "ALL" ? "All" : st.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {paginatedReports.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-400">No progress reports found</div>
          ) : (
            paginatedReports.map((r) => (
              <div
                key={r.id}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  isDark ? "border-slate-800 bg-slate-900/40 hover:bg-slate-800/50" : "border-slate-200 bg-slate-50/50 hover:bg-white"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#2daebf]/15 text-[#2daebf]">
                      {r.reportType || "FIELD REPORT"}
                    </span>
                    <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">{r.reportTitle}</p>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {r.projectName} · {r.siteEngineerName} · {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}
                  </p>
                  <div className="flex items-center gap-2.5 pt-0.5">
                    {r.reportedProgress && (
                      <span className="text-[11px] font-black text-[#2563eb] tabular-nums">{r.reportedProgress}</span>
                    )}
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${REPORT_BADGE[r.reviewStatus] || REPORT_BADGE.PENDING_REVIEW}`}>
                      {r.reviewStatus.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectReport(r)}
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 hover:scale-105 ${
                    isDark
                      ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb] hover:text-white"
                      : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:text-white"
                  }`}
                  title="View Report"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <PaginationFooter page={safeRepPage} totalPages={repTotalPages} totalItems={filteredReports.length} onPageChange={setRepPage} isDark={isDark} />
      </div>

      {/* TASK DETAIL MODAL */}
      {inspectTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-2xl rounded-2xl border overflow-hidden flex flex-col max-h-[90vh] shadow-2xl animate-in zoom-in-95 duration-200 ${cardBg}`}>
            <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{inspectTask.taskName}</h3>
                <p className="text-xs font-mono text-slate-400">{inspectTask.wbsCode || "TASK"} · {inspectTask.projectName} · {inspectTask.milestoneName}</p>
              </div>
              <button onClick={() => setInspectTask(null)} className="p-1.5 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
              {[
                { id: "details", label: "Details & Issues" },
                { id: "updates", label: `Updates (${inspectTask.progressUpdates.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTaskModalTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    taskModalTab === t.id ? "bg-[#2563eb] text-white" : isDark ? "text-slate-400 hover:text-white" : "text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {taskModalTab === "details" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Assigned Site Engineer</span>
                      <strong className="text-slate-900 dark:text-white">{inspectTask.assignedToName}</strong>
                    </div>
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Progress &amp; PM Review</span>
                      <strong className="text-[#22c55e]">{inspectTask.progressPercent}% · {inspectTask.reviewDecision || "Pending Review"}</strong>
                    </div>
                  </div>
                  {inspectTask.description && (
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Description</span>
                      <p className="text-slate-700 dark:text-slate-200">{inspectTask.description}</p>
                    </div>
                  )}
                  {inspectTask.issues && (
                    <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500">
                      <span className="font-bold block mb-1">Reported Issues / Blockers</span>
                      <p>{inspectTask.issues}</p>
                    </div>
                  )}
                  {inspectTask.reviewNotes && (
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">PM Review Notes ({inspectTask.reviewedByName || "PM"})</span>
                      <p className="text-slate-700 dark:text-slate-200">{inspectTask.reviewNotes}</p>
                    </div>
                  )}
                </div>
              )}

              {taskModalTab === "updates" && (
                inspectTask.progressUpdates.length === 0 ? (
                  <p className="text-center text-slate-400 py-8">No progress updates logged yet</p>
                ) : (
                  <div className="space-y-2">
                    {inspectTask.progressUpdates.map((u) => (
                      <div key={u.id} className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-white">{u.submittedByName} · {u.previousPercent}% → {u.progressPercent}%</span>
                          <span className="text-[10px] text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</span>
                        </div>
                        {u.notes && <p className="text-slate-500 dark:text-slate-300 mt-1">{u.notes}</p>}
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* PROGRESS REPORT MODAL */}
      {inspectReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200 ${cardBg}`}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{inspectReport.reportTitle}</h3>
                <p className="text-xs text-slate-400">{inspectReport.projectName} · By {inspectReport.siteEngineerName}</p>
              </div>
              <button onClick={() => setInspectReport(null)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                <span className="text-slate-400 block mb-1">Work Completed</span>
                <p className="text-slate-800 dark:text-slate-200">{inspectReport.workCompleted}</p>
              </div>
              {inspectReport.issuesOrDelays && (
                <div className="p-3.5 rounded-xl border border-orange-500/30 bg-orange-500/10 text-[#ff5c00]">
                  <span className="font-bold block mb-1">Issues / Delays</span>
                  <p>{inspectReport.issuesOrDelays}</p>
                </div>
              )}
              {inspectReport.reviewerNotes && (
                <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                  <span className="text-slate-400 block mb-1">PM Review Notes ({inspectReport.reviewedByName || "Project Manager"})</span>
                  <p className="text-slate-800 dark:text-slate-200">{inspectReport.reviewerNotes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
