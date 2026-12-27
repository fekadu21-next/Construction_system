import { useState, useEffect, useMemo } from "react";
import {
  HardHat,
  UserCheck,
  UserX,
  Clock,
  Search,
  Building2,
  MapPin,
  RefreshCw,
  Eye,
  X,
  Calendar,
  ChevronLeft,
  ChevronRight,
  User,
  Briefcase,
  Phone,
  Mail,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";
import { WORKER_TRADES } from "../../constants/hrConstants.js";

const PAGE_SIZE = 10;

const EMP_TYPE_BUCKETS = [
  { id: "ALL", label: "All Types" },
  { id: "PERMANENT", label: "Permanent", match: ["FULL_TIME", "PERMANENT"] },
  { id: "CONTRACT", label: "Contract", match: ["CONTRACT"] },
  { id: "DAILY", label: "Daily", match: ["DAILY_LABORER", "DAILY", "TEMPORARY"] },
  { id: "INTERN", label: "Intern", match: ["INTERN"] },
];

const STATUS_BADGES = {
  ACTIVE: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  PENDING_APPROVAL: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  ON_LEAVE: "bg-blue-500/15 text-blue-500 border-blue-500/30",
  INACTIVE: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  REJECTED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
  TERMINATED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
};

const ATT_PILL = {
  PRESENT: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  LATE: "bg-orange-500/15 text-[#ff5c00] border-orange-500/30",
  HALF_DAY: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  ABSENT: "bg-rose-500/15 text-rose-500 border-rose-500/30",
  ON_LEAVE: "bg-blue-500/15 text-blue-500 border-blue-500/30",
  NOT_RECORDED: "bg-slate-500/15 text-slate-400 border-slate-500/25",
};

const matchesEmpTypeBucket = (employmentType, bucketId) => {
  if (bucketId === "ALL") return true;
  const bucket = EMP_TYPE_BUCKETS.find((b) => b.id === bucketId);
  if (!bucket) return true;
  return bucket.match.includes((employmentType || "").toUpperCase());
};

const formatEmpTypeLabel = (type) => {
  const norm = (type || "").toUpperCase();
  if (norm === "FULL_TIME" || norm === "PERMANENT") return "Permanent";
  if (norm === "CONTRACT") return "Contract";
  if (norm === "DAILY_LABORER" || norm === "DAILY" || norm === "TEMPORARY") return "Daily";
  if (norm === "INTERN") return "Intern";
  return type || "—";
};

const empTypeBadgeStyle = (type) => {
  const norm = (type || "").toUpperCase();
  if (norm === "FULL_TIME" || norm === "PERMANENT") return "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30";
  if (norm === "CONTRACT") return "bg-[#2daebf]/15 text-[#2daebf] border-[#2daebf]/30";
  if (norm === "DAILY_LABORER" || norm === "DAILY" || norm === "TEMPORARY") return "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30";
  return "bg-slate-500/15 text-slate-400 border-slate-500/30";
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("") || "W";

const formatApprovalLabel = (status) => {
  if (status === "ACTIVE") return "Approved";
  if (status === "PENDING_APPROVAL") return "Pending";
  if (status === "REJECTED") return "Rejected";
  return status || "Unknown";
};

export default function WorkforcePage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [workers, setWorkers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [todayKey, setTodayKey] = useState("");

  // Filters & Sorting
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [empTypeFilter, setEmpTypeFilter] = useState("ALL");
  const [tradeFilter, setTradeFilter] = useState("ALL");
  const [approvalFilter, setApprovalFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("name_asc");

  // Pagination
  const [page, setPage] = useState(1);

  // Worker Detail Modal (3 Tabs: personal | employment | attendance)
  const [inspectWorker, setInspectWorker] = useState(null);
  const [modalTab, setModalTab] = useState("personal");

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getWorkforceOverview();
      if (res.success && res.data) {
        setWorkers(res.data.workers || []);
        setProjects(res.data.projects || []);
        setTodayKey(res.data.todayKey || new Date().toISOString().slice(0, 10));
      } else {
        setError(res.error || "Failed to load workforce overview.");
      }
    } catch {
      setError("Failed to load workforce overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, projectFilter, siteFilter, empTypeFilter, tradeFilter, approvalFilter, sortBy]);

  const handleProjectChange = (nextProjectId) => {
    setProjectFilter(nextProjectId);
    setSiteFilter("ALL");
  };

  // Scoped snapshot KPIs
  const overview = useMemo(() => {
    const scoped = projectFilter === "ALL" ? workers : workers.filter((w) => w.projectId === projectFilter);
    const total = scoped.length;
    const permanent = scoped.filter((w) => matchesEmpTypeBucket(w.employmentType, "PERMANENT")).length;
    const contract = scoped.filter((w) => matchesEmpTypeBucket(w.employmentType, "CONTRACT")).length;
    const daily = scoped.filter((w) => matchesEmpTypeBucket(w.employmentType, "DAILY")).length;

    const approved = scoped.filter((w) => w.status === "ACTIVE").length;
    const notApproved = total - approved;

    let presentToday = 0;
    let absentToday = 0;
    let notRecordedToday = 0;
    const siteSet = new Set();

    for (const w of scoped) {
      if (w.siteName) siteSet.add(w.siteName);
      const tStatus = w.attendance?.today?.status;
      if (tStatus === "PRESENT" || tStatus === "LATE" || tStatus === "HALF_DAY") presentToday += 1;
      else if (tStatus === "ABSENT") absentToday += 1;
      else notRecordedToday += 1;
    }

    return {
      total,
      permanent,
      contract,
      daily,
      approved,
      notApproved,
      presentToday,
      absentToday,
      notRecordedToday,
      activeProjects: projectFilter === "ALL" ? projects.length : 1,
      activeSites: siteSet.size,
    };
  }, [workers, projects, projectFilter]);

  // Project Overview
  const projectSummaries = useMemo(() => {
    const map = new Map();
    for (const p of projects) {
      map.set(p.id, {
        id: p.id,
        name: p.projectName,
        code: p.projectCode,
        assigned: 0,
        permanent: 0,
        contract: 0,
        daily: 0,
        present: 0,
        absent: 0,
        pending: 0,
      });
    }
    for (const w of workers) {
      if (!w.projectId) continue;
      if (!map.has(w.projectId)) {
        map.set(w.projectId, {
          id: w.projectId,
          name: w.projectName,
          code: w.projectCode,
          assigned: 0,
          permanent: 0,
          contract: 0,
          daily: 0,
          present: 0,
          absent: 0,
          pending: 0,
        });
      }
      const entry = map.get(w.projectId);
      entry.assigned += 1;
      if (matchesEmpTypeBucket(w.employmentType, "PERMANENT")) entry.permanent += 1;
      else if (matchesEmpTypeBucket(w.employmentType, "CONTRACT")) entry.contract += 1;
      else if (matchesEmpTypeBucket(w.employmentType, "DAILY")) entry.daily += 1;

      const tStatus = w.attendance?.today?.status;
      if (tStatus === "PRESENT" || tStatus === "LATE" || tStatus === "HALF_DAY") entry.present += 1;
      else if (tStatus === "ABSENT") entry.absent += 1;
      else entry.pending += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.assigned - a.assigned);
  }, [workers, projects]);

  // Site Overview
  const siteSummaries = useMemo(() => {
    const map = new Map();
    for (const w of workers) {
      if (projectFilter !== "ALL" && w.projectId !== projectFilter) continue;
      const site = w.siteName || "Main Site";
      const key = `${w.projectId || "none"}__${site}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          siteName: site,
          projectId: w.projectId,
          projectName: w.projectName,
          assigned: 0,
          present: 0,
          absent: 0,
          pending: 0,
        });
      }
      const entry = map.get(key);
      entry.assigned += 1;
      const tStatus = w.attendance?.today?.status;
      if (tStatus === "PRESENT" || tStatus === "LATE" || tStatus === "HALF_DAY") entry.present += 1;
      else if (tStatus === "ABSENT") entry.absent += 1;
      else entry.pending += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.assigned - a.assigned);
  }, [workers, projectFilter]);

  // Available sites inside the selected project
  const availableSites = useMemo(() => {
    const set = new Set();
    for (const w of workers) {
      if (projectFilter !== "ALL" && w.projectId !== projectFilter) continue;
      if (w.siteName) set.add(w.siteName);
    }
    if (projectFilter !== "ALL") {
      const proj = projects.find((p) => p.id === projectFilter);
      for (const s of proj?.sites || []) set.add(s);
    }
    return Array.from(set).sort();
  }, [workers, projects, projectFilter]);

  // Trade counts in current project/site scope
  const tradeCounts = useMemo(() => {
    const counts = {};
    for (const w of workers) {
      if (projectFilter !== "ALL" && w.projectId !== projectFilter) continue;
      if (siteFilter !== "ALL" && w.siteName !== siteFilter) continue;
      const t = (w.trade || "").toUpperCase();
      if (t) counts[t] = (counts[t] || 0) + 1;
    }
    return counts;
  }, [workers, projectFilter, siteFilter]);

  // Filtered + Sorted Workers
  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = workers.filter((w) => {
      if (projectFilter !== "ALL" && w.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && w.siteName !== siteFilter) return false;
      if (!matchesEmpTypeBucket(w.employmentType, empTypeFilter)) return false;
      if (tradeFilter !== "ALL" && (w.trade || "").toUpperCase() !== tradeFilter) return false;
      if (approvalFilter === "APPROVED" && w.status !== "ACTIVE") return false;
      if (approvalFilter === "NOT_APPROVED" && w.status === "ACTIVE") return false;
      if (q) {
        const hay = `${w.fullName || ""} ${w.employeeCode || ""} ${w.trade || ""} ${w.projectName || ""} ${w.siteName || ""} ${w.phone || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") return (a.fullName || "").localeCompare(b.fullName || "");
      if (sortBy === "name_desc") return (b.fullName || "").localeCompare(a.fullName || "");
      if (sortBy === "att_rate") return (b.attendance?.attendanceRate || 0) - (a.attendance?.attendanceRate || 0);
      if (sortBy === "att_days") return (b.attendance?.totalDays || 0) - (a.attendance?.totalDays || 0);
      return 0;
    });
  }, [workers, search, projectFilter, siteFilter, empTypeFilter, tradeFilter, approvalFilter, sortBy]);

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(filteredWorkers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedWorkers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredWorkers.slice(start, start + PAGE_SIZE);
  }, [filteredWorkers, safePage]);

  // Last 7 days calendar helper for the modal
  const last7DaysTimeline = useMemo(() => {
    if (!inspectWorker) return [];
    const logsByDate = new Map();
    for (const d of inspectWorker.attendance?.weekly?.days || []) {
      logsByDate.set(d.date, d);
    }
    const base = todayKey ? new Date(todayKey) : new Date();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(base);
      dt.setDate(base.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const log = logsByDate.get(key);
      days.push({
        date: key,
        label: dt.toLocaleDateString(undefined, { weekday: "short", day: "numeric" }),
        status: log?.status || "NOT_RECORDED",
        workHours: log?.workHours || 0,
      });
    }
    return days;
  }, [inspectWorker, todayKey]);

  const openWorkerModal = (worker) => {
    setInspectWorker(worker);
    setModalTab("personal");
  };

  const hasActiveFilters =
    projectFilter !== "ALL" ||
    siteFilter !== "ALL" ||
    empTypeFilter !== "ALL" ||
    tradeFilter !== "ALL" ||
    approvalFilter !== "ALL" ||
    Boolean(search);

  const resetAllFilters = () => {
    setSearch("");
    setProjectFilter("ALL");
    setSiteFilter("ALL");
    setEmpTypeFilter("ALL");
    setTradeFilter("ALL");
    setApprovalFilter("ALL");
  };

  const cardBg = isDark
    ? "bg-[#0d1c33]/95 border-slate-800/90 shadow-lg shadow-slate-950/30"
    : "bg-white border-slate-200/90 shadow-sm";
  const inputCls = `px-3 py-2.5 rounded-xl border text-xs sm:text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 focus:border-[#2563eb] ${
    isDark
      ? "bg-slate-900/70 border-slate-700/80 text-white placeholder-slate-400"
      : "bg-slate-50/80 border-slate-200 text-slate-900"
  }`;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-[3px] border-[#2563eb] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Workforce</span>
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

      {/* 1. TOP KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Workers */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] to-[#2daebf]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Workers</span>
            <div className="p-2.5 rounded-xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <HardHat className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-2">{overview.total}</p>
          {/* Micro ratio bar */}
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden flex ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            {overview.total > 0 && (
              <>
                <div className="bg-[#2563eb] h-full transition-all duration-500" style={{ width: `${(overview.permanent / overview.total) * 100}%` }} />
                <div className="bg-[#2daebf] h-full transition-all duration-500" style={{ width: `${(overview.contract / overview.total) * 100}%` }} />
                <div className="bg-[#ff5c00] h-full transition-all duration-500" style={{ width: `${(overview.daily / overview.total) * 100}%` }} />
              </>
            )}
          </div>
        </div>

        {/* Present Today */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#16a34a] to-[#22c55e]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Present Today</span>
            <div className="p-2.5 rounded-xl bg-[#16a34a]/15 text-[#22c55e] group-hover:scale-110 transition-transform">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-[#22c55e]">{overview.presentToday}</p>
            <span className="text-xs font-bold text-slate-400">
              {overview.total > 0 ? `${Math.round((overview.presentToday / overview.total) * 100)}%` : "0%"}
            </span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div
              className="bg-[#22c55e] h-full rounded-full transition-all duration-500"
              style={{ width: `${overview.total > 0 ? (overview.presentToday / overview.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Confirmed Absent */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-600 to-rose-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Absent Today</span>
            <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-500 group-hover:scale-110 transition-transform">
              <UserX className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-rose-500">{overview.absentToday}</p>
            <span className="text-xs font-bold text-slate-400">
              {overview.total > 0 ? `${Math.round((overview.absentToday / overview.total) * 100)}%` : "0%"}
            </span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div
              className="bg-rose-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${overview.total > 0 ? (overview.absentToday / overview.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Pending Today */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff5c00] to-amber-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Not Recorded</span>
            <div className="p-2.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform relative">
              <Clock className="w-5 h-5" />
              {overview.notRecordedToday > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5c00] animate-ping" />
              )}
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-[#ff5c00]">{overview.notRecordedToday}</p>
            <span className="text-xs font-bold text-slate-400">Pending</span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div
              className="bg-[#ff5c00] h-full rounded-full transition-all duration-500"
              style={{ width: `${overview.total > 0 ? (overview.notRecordedToday / overview.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Interactive Breakdown Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Projects */}
        <div className={`group relative overflow-hidden p-4 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-0.5 bg-[#2563eb]" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Projects</span>
            <Building2 className="w-4 h-4 text-[#2563eb] group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{overview.activeProjects}</p>
        </div>

        {/* Sites */}
        <div className={`group relative overflow-hidden p-4 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-0.5 bg-[#2daebf]" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sites</span>
            <MapPin className="w-4 h-4 text-[#2daebf] group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{overview.activeSites}</p>
        </div>

        {/* Permanent */}
        <button
          type="button"
          onClick={() => setEmpTypeFilter(empTypeFilter === "PERMANENT" ? "ALL" : "PERMANENT")}
          className={`group relative overflow-hidden p-4 rounded-2xl border text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
            empTypeFilter === "PERMANENT"
              ? "bg-[#2563eb]/15 border-[#2563eb] ring-2 ring-[#2563eb]/30 shadow-md shadow-blue-600/20"
              : cardBg
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-[#2563eb]" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Permanent</span>
            <Briefcase className="w-4 h-4 text-[#2563eb] group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-[#2563eb] mt-2">{overview.permanent}</p>
          <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#2563eb] rounded-full transition-all duration-500" style={{ width: `${overview.total > 0 ? (overview.permanent / overview.total) * 100 : 0}%` }} />
          </div>
        </button>

        {/* Contract */}
        <button
          type="button"
          onClick={() => setEmpTypeFilter(empTypeFilter === "CONTRACT" ? "ALL" : "CONTRACT")}
          className={`group relative overflow-hidden p-4 rounded-2xl border text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
            empTypeFilter === "CONTRACT"
              ? "bg-[#2daebf]/15 border-[#2daebf] ring-2 ring-[#2daebf]/30 shadow-md shadow-cyan-600/20"
              : cardBg
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-[#2daebf]" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contract</span>
            <User className="w-4 h-4 text-[#2daebf] group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-[#2daebf] mt-2">{overview.contract}</p>
          <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#2daebf] rounded-full transition-all duration-500" style={{ width: `${overview.total > 0 ? (overview.contract / overview.total) * 100 : 0}%` }} />
          </div>
        </button>

        {/* Daily */}
        <button
          type="button"
          onClick={() => setEmpTypeFilter(empTypeFilter === "DAILY" ? "ALL" : "DAILY")}
          className={`group relative overflow-hidden p-4 rounded-2xl border text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
            empTypeFilter === "DAILY"
              ? "bg-[#ff5c00]/15 border-[#ff5c00] ring-2 ring-[#ff5c00]/30 shadow-md shadow-orange-500/20"
              : cardBg
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-[#ff5c00]" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily</span>
            <HardHat className="w-4 h-4 text-[#ff5c00] group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-[#ff5c00] mt-2">{overview.daily}</p>
          <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#ff5c00] rounded-full transition-all duration-500" style={{ width: `${overview.total > 0 ? (overview.daily / overview.total) * 100 : 0}%` }} />
          </div>
        </button>

        {/* Approved */}
        <button
          type="button"
          onClick={() => setApprovalFilter(approvalFilter === "APPROVED" ? "ALL" : "APPROVED")}
          className={`group relative overflow-hidden p-4 rounded-2xl border text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
            approvalFilter === "APPROVED"
              ? "bg-[#16a34a]/15 border-[#16a34a] ring-2 ring-[#16a34a]/30 shadow-md shadow-green-600/20"
              : cardBg
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-[#22c55e]" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Approved</span>
            <UserCheck className="w-4 h-4 text-[#22c55e] group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-[#22c55e] mt-2">{overview.approved}</p>
          <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#22c55e] rounded-full transition-all duration-500" style={{ width: `${overview.total > 0 ? (overview.approved / overview.total) * 100 : 0}%` }} />
          </div>
        </button>

        {/* Pending */}
        <button
          type="button"
          onClick={() => setApprovalFilter(approvalFilter === "NOT_APPROVED" ? "ALL" : "NOT_APPROVED")}
          className={`group relative overflow-hidden p-4 rounded-2xl border text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${
            approvalFilter === "NOT_APPROVED"
              ? "bg-amber-500/15 border-amber-500 ring-2 ring-amber-500/30 shadow-md shadow-amber-500/20"
              : cardBg
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-amber-500" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pending</span>
            <Clock className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-black text-amber-500 mt-2">{overview.notApproved}</p>
          <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${overview.total > 0 ? (overview.notApproved / overview.total) * 100 : 0}%` }} />
          </div>
        </button>
      </div>

      {/* 2. PROJECT & SITE ATTENDANCE SUMMARIES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Project Overview */}
        <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#2563eb]" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">Projects</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">Perm · Cont · Daily | Present · Absent</span>
          </div>
          <div className="p-2 space-y-1.5 max-h-64 overflow-y-auto">
            {projectSummaries.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No projects available</p>
            ) : (
              projectSummaries.map((p) => {
                const selected = projectFilter === p.id;
                const presentPct = p.assigned > 0 ? Math.round((p.present / p.assigned) * 100) : 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleProjectChange(selected ? "ALL" : p.id)}
                    className={`w-full p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                      selected
                        ? "bg-[#2563eb]/10 border-[#2563eb]/50 ring-1 ring-[#2563eb]/30"
                        : isDark
                        ? "border-transparent hover:bg-slate-800/50 hover:border-slate-700/60"
                        : "border-transparent hover:bg-slate-50 hover:border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {p.name} <span className="text-slate-400 font-semibold">({p.assigned})</span>
                        </p>
                        <p className="text-[10px] mt-0.5 flex items-center gap-2">
                          <span className="text-[#2563eb] font-bold">{p.permanent}P</span>
                          <span className="text-[#2daebf] font-bold">{p.contract}C</span>
                          <span className="text-[#ff5c00] font-bold">{p.daily}D</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500">{p.present}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-500">{p.absent}</span>
                      </div>
                    </div>
                    <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                      <div className="h-full bg-[#16a34a] rounded-full transition-all duration-500" style={{ width: `${presentPct}%` }} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Site Overview */}
        <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#2daebf]" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">Sites</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">Assigned · Present · Absent</span>
          </div>
          <div className="p-2 space-y-1.5 max-h-64 overflow-y-auto">
            {siteSummaries.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No sites available</p>
            ) : (
              siteSummaries.map((s) => {
                const selected = siteFilter === s.siteName;
                const presentPct = s.assigned > 0 ? Math.round((s.present / s.assigned) * 100) : 0;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSiteFilter(selected ? "ALL" : s.siteName)}
                    className={`w-full p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                      selected
                        ? "bg-[#2daebf]/10 border-[#2daebf]/50 ring-1 ring-[#2daebf]/30"
                        : isDark
                        ? "border-transparent hover:bg-slate-800/50 hover:border-slate-700/60"
                        : "border-transparent hover:bg-slate-50 hover:border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#2daebf] shrink-0" />
                          <span className="truncate">{s.siteName}</span>
                        </p>
                        <p className="text-[10px] text-slate-400 truncate pl-5">{s.projectName}</p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-[#2563eb]/15 text-[#2563eb]">{s.assigned}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500">{s.present}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-500">{s.absent}</span>
                      </div>
                    </div>
                    <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                      <div className="h-full bg-[#2daebf] rounded-full transition-all duration-500" style={{ width: `${presentPct}%` }} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 3. FILTER BAR */}
      <div className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search worker, code, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`w-full pl-10 pr-4 ${inputCls}`}
            />
          </div>

          <select value={projectFilter} onChange={(e) => handleProjectChange(e.target.value)} className={inputCls}>
            <option value="ALL">All Projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectName}</option>
            ))}
          </select>

          <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} className={inputCls}>
            <option value="ALL">All Sites ({availableSites.length})</option>
            {availableSites.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select value={empTypeFilter} onChange={(e) => setEmpTypeFilter(e.target.value)} className={inputCls}>
            {EMP_TYPE_BUCKETS.map((b) => (
              <option key={b.id} value={b.id}>{b.label}</option>
            ))}
          </select>

          <select value={tradeFilter} onChange={(e) => setTradeFilter(e.target.value)} className={inputCls}>
            <option value="ALL">All Trades</option>
            {WORKER_TRADES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label} ({tradeCounts[t.value] || 0})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] hover:bg-[#ff5c00]/25 text-xs font-bold transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={inputCls}>
              <option value="name_asc">Name (A–Z)</option>
              <option value="name_desc">Name (Z–A)</option>
              <option value="att_rate">Attendance %</option>
              <option value="att_days">Total Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. PAGINATED WORKER DIRECTORY */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
            Workers ({filteredWorkers.length})
          </span>
          <span className="text-xs font-semibold text-slate-400">
            {safePage} / {totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[880px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Worker</th>
                <th className="py-3 px-4">Type &amp; Trade</th>
                <th className="py-3 px-4">Project &amp; Site</th>
                <th className="py-3 px-4">Today</th>
                <th className="py-3 px-4">Attendance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/70" : "divide-slate-100"}`}>
              {paginatedWorkers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-xs text-slate-400">
                    No matching workers
                  </td>
                </tr>
              ) : (
                paginatedWorkers.map((w) => {
                  const att = w.attendance || {};
                  const tStatus = att.today?.status || "NOT_RECORDED";
                  const rate = att.attendanceRate || 0;
                  return (
                    <tr
                      key={w.id}
                      className={`group transition-all duration-150 ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center font-black text-xs shrink-0 transition-transform group-hover:scale-105 ${empTypeBadgeStyle(w.employmentType)}`}>
                            {getInitials(w.fullName)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{w.fullName}</p>
                            <p className="text-[11px] font-mono text-slate-400">{w.employeeCode}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-xs text-slate-800 dark:text-slate-200 block">
                          {(w.trade || "GENERAL").replace(/_/g, " ")}
                        </span>
                        <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${empTypeBadgeStyle(w.employmentType)}`}>
                          {formatEmpTypeLabel(w.employmentType)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{w.projectName}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0 text-[#2daebf]" />
                          <span>{w.siteName}</span>
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${ATT_PILL[tStatus] || ATT_PILL.NOT_RECORDED}`}>
                          {tStatus.replace(/_/g, " ")}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 w-44">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {att.totalDays || 0}d <span className="text-slate-400 font-normal">({att.presentDays || 0}P · {att.absentDays || 0}A)</span>
                          </span>
                          <span className={`font-black ${rate >= 80 ? "text-[#22c55e]" : rate >= 50 ? "text-[#ff5c00]" : "text-slate-400"}`}>
                            {rate}%
                          </span>
                        </div>
                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${rate >= 80 ? "bg-[#22c55e]" : rate >= 50 ? "bg-[#ff5c00]" : "bg-slate-400"}`}
                            style={{ width: `${rate}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${STATUS_BADGES[w.status] || STATUS_BADGES.INACTIVE}`}>
                          {formatApprovalLabel(w.status)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openWorkerModal(w)}
                          className={`inline-flex items-center justify-center p-2 rounded-xl border transition-all duration-150 cursor-pointer hover:scale-105 ${
                            isDark
                              ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb] hover:text-white hover:shadow-md hover:shadow-blue-600/30"
                              : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:border-[#2563eb] hover:text-white hover:shadow-md hover:shadow-blue-600/20"
                          }`}
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredWorkers.length > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-400">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredWorkers.length)} of {filteredWorkers.length}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-sm shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. 3-TAB WORKER DETAIL MODAL */}
      {inspectWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-2xl rounded-2xl border overflow-hidden flex flex-col max-h-[90vh] shadow-2xl animate-in zoom-in-95 duration-200 ${cardBg}`}>
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-[#2563eb]/10 via-[#2daebf]/5 to-transparent flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3.5">
                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center font-black text-base ${empTypeBadgeStyle(inspectWorker.employmentType)}`}>
                  {getInitials(inspectWorker.fullName)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{inspectWorker.fullName}</h3>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS_BADGES[inspectWorker.status] || STATUS_BADGES.INACTIVE}`}>
                      {formatApprovalLabel(inspectWorker.status)}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    {inspectWorker.employeeCode} · {(inspectWorker.trade || "").replace(/_/g, " ")} · {formatEmpTypeLabel(inspectWorker.employmentType)}
                  </p>
                </div>
              </div>
              <button onClick={() => setInspectWorker(null)} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0">
              {[
                { id: "personal", label: "Personal", icon: User },
                { id: "employment", label: "Employment", icon: Briefcase },
                { id: "attendance", label: "Attendance", icon: Calendar },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = modalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setModalTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#2563eb] text-white shadow-md shadow-blue-600/25"
                        : isDark
                        ? "text-slate-400 hover:text-white hover:bg-slate-800/60"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {modalTab === "personal" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Full Name</span>
                    <strong className="text-sm text-slate-900 dark:text-white">{inspectWorker.fullName}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Employee Code</span>
                    <strong className="text-sm font-mono text-[#2563eb]">{inspectWorker.employeeCode}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 flex items-center gap-1 mb-1"><Phone className="w-3 h-3" /> Phone</span>
                    <strong className="text-slate-900 dark:text-white">{inspectWorker.phone || "—"}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Hire Date</span>
                    <strong className="text-slate-900 dark:text-white">
                      {inspectWorker.hireDate ? new Date(inspectWorker.hireDate).toLocaleDateString() : "—"}
                    </strong>
                  </div>
                  {inspectWorker.email && (
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 flex items-center gap-1 mb-1"><Mail className="w-3 h-3" /> Email</span>
                      <strong className="text-slate-900 dark:text-white break-all">{inspectWorker.email}</strong>
                    </div>
                  )}
                  {inspectWorker.nationalId && (
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">National ID</span>
                      <strong className="text-slate-900 dark:text-white">{inspectWorker.nationalId}</strong>
                    </div>
                  )}
                  {inspectWorker.address && (
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Address</span>
                      <strong className="text-slate-900 dark:text-white">{inspectWorker.address}</strong>
                    </div>
                  )}
                  {inspectWorker.emergencyContactName && (
                    <div className={`p-3.5 rounded-xl border sm:col-span-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Emergency Contact</span>
                      <strong className="text-slate-900 dark:text-white">
                        {inspectWorker.emergencyContactName}
                        {inspectWorker.emergencyContactPhone ? ` · ${inspectWorker.emergencyContactPhone}` : ""}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {modalTab === "employment" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Employment Type</span>
                    <strong className="text-sm text-[#2563eb]">{formatEmpTypeLabel(inspectWorker.employmentType)}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Trade</span>
                    <strong className="text-sm text-slate-900 dark:text-white">{(inspectWorker.trade || "—").replace(/_/g, " ")}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Project</span>
                    <strong className="text-slate-900 dark:text-white">
                      {inspectWorker.projectName} {inspectWorker.projectCode ? `(${inspectWorker.projectCode})` : ""}
                    </strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Site</span>
                    <strong className="text-slate-900 dark:text-white">{inspectWorker.siteName}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Compensation</span>
                    <strong className="text-[#22c55e]">
                      {inspectWorker.monthlySalary
                        ? `${inspectWorker.currency} ${inspectWorker.monthlySalary.toLocaleString()} / mo`
                        : inspectWorker.dailyRate
                        ? `${inspectWorker.currency} ${inspectWorker.dailyRate.toLocaleString()} / day`
                        : "—"}
                    </strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Approval</span>
                    <strong className="text-slate-900 dark:text-white">{formatApprovalLabel(inspectWorker.status)}</strong>
                  </div>
                </div>
              )}

              {modalTab === "attendance" && (
                <div className="space-y-4">
                  {/* Today */}
                  <div className={`p-4 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Today ({todayKey})</span>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        ATT_PILL[inspectWorker.attendance?.today?.status || "NOT_RECORDED"] || ATT_PILL.NOT_RECORDED
                      }`}>
                        {(inspectWorker.attendance?.today?.status || "NOT_RECORDED").replace(/_/g, " ")}
                      </span>
                    </div>
                    {inspectWorker.attendance?.today && (
                      <p className="text-xs text-slate-400 mt-2">
                        <strong className="text-slate-900 dark:text-white">{inspectWorker.attendance.today.workHours}h</strong>
                        {" · "}Recorded by {inspectWorker.attendance.today.recordedBy}
                      </p>
                    )}
                  </div>

                  {/* Weekly */}
                  <div className={`p-4 rounded-xl border space-y-3 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold uppercase tracking-wider text-slate-400">Last 7 Days</span>
                      <div className="flex items-center gap-2 font-bold">
                        <span className="text-[#22c55e]">{inspectWorker.attendance?.weekly?.present || 0}P</span>
                        <span className="text-[#ff5c00]">{inspectWorker.attendance?.weekly?.late || 0}L</span>
                        <span className="text-rose-500">{inspectWorker.attendance?.weekly?.absent || 0}A</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {last7DaysTimeline.map((d) => (
                        <div key={d.date} className={`p-2 rounded-lg border text-center ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200 bg-white"}`}>
                          <p className="text-[10px] font-bold text-slate-400 truncate">{d.label}</p>
                          <span className={`inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${ATT_PILL[d.status] || ATT_PILL.NOT_RECORDED}`}>
                            {d.status === "NOT_RECORDED" ? "—" : d.status.slice(0, 1)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Monthly */}
                  <div className={`p-4 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <div className="flex items-center justify-between mb-2.5 text-xs">
                      <span className="font-bold uppercase tracking-wider text-slate-400">This Month</span>
                      <span className="font-bold text-[#2563eb]">{inspectWorker.attendance?.monthly?.hours || 0}h</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center text-xs font-bold">
                      <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">{inspectWorker.attendance?.monthly?.present || 0} Present</div>
                      <div className="p-2 rounded-lg bg-orange-500/10 text-[#ff5c00]">{inspectWorker.attendance?.monthly?.late || 0} Late</div>
                      <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">{inspectWorker.attendance?.monthly?.halfDay || 0} Half</div>
                      <div className="p-2 rounded-lg bg-rose-500/10 text-rose-500">{inspectWorker.attendance?.monthly?.absent || 0} Absent</div>
                    </div>
                  </div>

                  {/* Log History */}
                  {inspectWorker.attendance?.recentLogs?.length > 0 && (
                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                      {inspectWorker.attendance.recentLogs.map((log) => (
                        <div key={log.id} className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white">{log.date}</span>
                            <span className="text-[11px] text-slate-400 ml-2">{log.recordedBy}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400">{log.workHours}h</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${ATT_PILL[log.status] || ATT_PILL.NOT_RECORDED}`}>
                              {log.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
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
