import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { hrApi } from "../../services/hr/hrApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useHRSettings } from "../../contexts/HRSettingsContext.jsx";
import {
  Users, HardHat, UserCheck, Briefcase, Building2, Calendar,
  Search, Filter, CheckCircle2, AlertTriangle, X, Clock,
  ArrowRight, Shield, Zap, ChevronRight, ChevronLeft, Layers, MapPin,
  Phone, Mail, FileText, Check, UserX, Award, ShieldAlert,
  ArrowUpRight, RefreshCw, Eye, Sparkles, FolderKanban, LayoutGrid,
  ListFilter, SlidersHorizontal, Info, Compass, ChevronDown, CheckCircle
} from "lucide-react";

/* ══════════════════════════════════════════════════════════════════
   ROLE BADGE STYLING CONFIGURATION (Professional Color Scheme)
══════════════════════════════════════════════════════════════════ */
const ROLE_STYLE_MAP = {
  GENERAL_MANAGER: {
    bg: "bg-rose-500/10 text-rose-500 border-rose-500/20",
    badge: "bg-rose-600 text-white",
    label: "General Manager",
    icon: "👑",
  },
  PROJECT_MANAGER: {
    bg: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    badge: "bg-indigo-600 text-white",
    label: "Project Manager",
    icon: "🏗️",
  },
  SITE_ENGINEER: {
    bg: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    badge: "bg-cyan-600 text-white",
    label: "Site Engineer",
    icon: "📐",
  },
  SUPERVISOR: {
    bg: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    badge: "bg-amber-600 text-white",
    label: "Site Supervisor",
    icon: "🦺",
  },
  SUPERVISER: {
    bg: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    badge: "bg-amber-600 text-white",
    label: "Site Supervisor",
    icon: "🦺",
  },
  ACCOUNTANT: {
    bg: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    badge: "bg-blue-600 text-white",
    label: "Accountant",
    icon: "💳",
  },
  PROCUREMENT_OFFICER: {
    bg: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    badge: "bg-orange-600 text-white",
    label: "Procurement Officer",
    icon: "📦",
  },
  HR_MANAGER: {
    bg: "bg-violet-500/10 text-violet-400 border-violet-500/20",
    badge: "bg-violet-600 text-white",
    label: "HR Manager",
    icon: "📋",
  },
};

const getRoleMeta = (roleKey) => {
  const norm = (roleKey || "").toUpperCase();
  return ROLE_STYLE_MAP[norm] || {
    bg: "bg-slate-500/10 text-slate-400 border-slate-500/20",
    badge: "bg-slate-600 text-white",
    label: norm.replace(/_/g, " "),
    icon: "👤",
  };
};

export default function WorkforceAvailabilityPage() {
  const { isDark } = useTheme();
  const { settings } = useHRSettings();
  const currencySymbol = settings?.defaultCurrency || "ETB";

  // Top Section Switcher: "workers" (Site Workers Pool) | "systemUsers" (Operational Personnel)
  const [activeSection, setActiveSection] = useState("workers");

  // Worker View Mode: "byProject" (Interactive Shift Inspector) | "allRoster" (Complete Directory Table)
  const [workerViewMode, setWorkerViewMode] = useState("byProject");

  // System User View Mode: "byProject" (Interactive Shift Matrix) | "allDirectory" (Complete Directory Table)
  const [userViewMode, setUserViewMode] = useState("byProject");

  // Selected Project for Shift-based Inspection (Without Dropdown)
  const [selectedProjectId, setSelectedProjectId] = useState("UNASSIGNED");
  const [selectedUserProjectId, setSelectedUserProjectId] = useState("UNASSIGNED");

  // Project Shift Track Search
  const [projectShiftSearch, setProjectShiftSearch] = useState("");
  const [userProjectShiftSearch, setUserProjectShiftSearch] = useState("");

  // Raw API Response State
  const [loading, setLoading] = useState(true);
  const [rawData, setRawData] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // ── WORKER DIRECTORY TABLE FILTERS ──
  const [workerTab, setWorkerTab] = useState("all"); // "all" | "available" | "assigned" | "onLeave" | "unavailable"
  const [workerSearch, setWorkerSearch] = useState("");
  const [workerProjectFilter, setWorkerProjectFilter] = useState("ALL");
  const [workerTradeFilter, setWorkerTradeFilter] = useState("ALL");
  const [workerEmpTypeFilter, setWorkerEmpTypeFilter] = useState("ALL");

  // ── SYSTEM USER DIRECTORY TABLE FILTERS ──
  const [userStatusFilter, setUserStatusFilter] = useState("all"); // "all" | "assigned" | "available" | "inactive"
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userProjectFilter, setUserProjectFilter] = useState("ALL");

  // In-Project Crew Search
  const [projectCrewSearch, setProjectCrewSearch] = useState("");

  // ── DRILL-DOWN MODAL STATE ("See Details of Who Are These") ──
  const [drillDownModal, setDrillDownModal] = useState({
    isOpen: false,
    title: "",
    subtitle: "",
    badgeText: "",
    badgeColor: "indigo",
    type: "workers", // "workers" | "users"
    items: [],
  });
  const [drillDownSearch, setDrillDownSearch] = useState("");
  const [drillDownEmpFilter, setDrillDownEmpFilter] = useState("ALL");

  // Inspect Single Record Modal
  const [inspectWorker, setInspectWorker] = useState(null);
  const [inspectUser, setInspectUser] = useState(null);

  // Load Availability Data from Backend
  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await hrApi.getAvailability();
      if (res.success && res.data) {
        setRawData(res.data);
      } else {
        setErrorMsg(res.error || "Failed to load workforce and personnel availability");
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to connect to availability service");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Extract Pre-calculated Metrics & Lists from API
  const workerCounts = rawData?.counts || {
    total: 0,
    available: 0,
    assigned: 0,
    onLeave: 0,
    unavailable: 0,
    permanent: 0,
    contract: 0,
    daily: 0,
  };

  const allWorkersList = useMemo(() => {
    if (!rawData?.workers) return [];
    if (Array.isArray(rawData.workers.all)) return rawData.workers.all;
    return [
      ...(rawData.workers.available || []),
      ...(rawData.workers.assigned || []),
      ...(rawData.workers.onLeave || []),
      ...(rawData.workers.unavailable || []),
    ];
  }, [rawData]);

  const projectsList = rawData?.projects || [];
  const byProjectStats = rawData?.byProject || [];
  const unassignedPool = rawData?.unassignedPool || {
    projectId: "UNASSIGNED",
    projectName: "Unassigned Talent Pool",
    projectCode: "POOL",
    location: "Available for Assignment",
    assignedCount: workerCounts.available,
    permanentCount: 0,
    contractCount: 0,
    dailyCount: 0,
    permanentWorkers: [],
    contractWorkers: [],
    dailyWorkers: [],
    byTrade: [],
    workers: [],
  };
  const byTradeStats = rawData?.byTrade || [];
  const byEmpTypeStats = rawData?.byEmploymentType || {
    permanent: workerCounts.permanent || 0,
    contract: workerCounts.contract || 0,
    daily: workerCounts.daily || 0,
  };

  // System Users Data
  const systemUsersData = rawData?.systemUsers || {
    users: [],
    counts: { total: 0, assigned: 0, available: 0, inactive: 0 },
    byRole: [],
    byProject: [],
    unassignedStaff: [],
    unassignedByRole: [],
  };
  const systemUsersList = systemUsersData.users || [];
  const systemUserCounts = systemUsersData.counts || { total: 0, assigned: 0, available: 0, inactive: 0 };
  const systemUsersByRole = systemUsersData.byRole || [];
  const systemUsersByProject = systemUsersData.byProject || [];
  const unassignedStaffList = systemUsersData.unassignedStaff || systemUsersList.filter((u) => u.availabilityStatus === "AVAILABLE");
  const unassignedStaffByRole = systemUsersData.unassignedByRole || [];

  // ── COMBINED SHIFT ITEMS (UNASSIGNED POOL + ALL PROJECTS) ──
  const workerShiftItems = useMemo(() => {
    const list = [
      {
        id: "UNASSIGNED",
        name: "Unassigned Talent Pool",
        code: "POOL",
        location: "Ready in Pool",
        workerCount: unassignedPool.assignedCount || workerCounts.available,
        permanentCount: unassignedPool.permanentCount || 0,
        contractCount: unassignedPool.contractCount || 0,
        dailyCount: unassignedPool.dailyCount || 0,
        byTrade: unassignedPool.byTrade || [],
        workers: unassignedPool.workers || [],
        systemUsers: [],
        isPool: true,
      },
      ...byProjectStats.map((p) => ({
        id: p.projectId,
        name: p.projectName,
        code: p.projectCode || "SITE",
        location: p.location || "Site",
        workerCount: p.assignedCount || 0,
        permanentCount: p.permanentCount || 0,
        contractCount: p.contractCount || 0,
        dailyCount: p.dailyCount || 0,
        byTrade: p.byTrade || [],
        workers: p.workers || [],
        systemUsers: p.systemUsers || [],
        isPool: false,
      })),
    ];
    return list;
  }, [byProjectStats, unassignedPool, workerCounts.available]);

  // Filtered shift items for quick search in track
  const filteredWorkerShiftItems = useMemo(() => {
    if (!projectShiftSearch.trim()) return workerShiftItems;
    const q = projectShiftSearch.toLowerCase().trim();
    return workerShiftItems.filter((item) =>
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q)
    );
  }, [workerShiftItems, projectShiftSearch]);

  // Currently Selected Project for Workers Deep Dive
  const currentWorkerProject = useMemo(() => {
    const found = workerShiftItems.find((p) => p.id === selectedProjectId);
    return found || workerShiftItems[0] || null;
  }, [workerShiftItems, selectedProjectId]);

  // Shifting Handlers for Workers
  const handleWorkerShiftPrev = () => {
    const idx = workerShiftItems.findIndex((p) => p.id === selectedProjectId);
    const newIdx = (idx - 1 + workerShiftItems.length) % workerShiftItems.length;
    setSelectedProjectId(workerShiftItems[newIdx].id);
    setProjectCrewSearch("");
  };

  const handleWorkerShiftNext = () => {
    const idx = workerShiftItems.findIndex((p) => p.id === selectedProjectId);
    const newIdx = (idx + 1) % workerShiftItems.length;
    setSelectedProjectId(workerShiftItems[newIdx].id);
    setProjectCrewSearch("");
  };

  // ── COMBINED SHIFT ITEMS FOR SYSTEM USERS ──
  const userShiftItems = useMemo(() => {
    return [
      {
        id: "UNASSIGNED",
        name: "Unassigned Personnel Pool",
        code: "AVAILABLE",
        location: "Ready for Appointment",
        staffCount: unassignedStaffList.length,
        staff: unassignedStaffList,
        byRole: unassignedStaffByRole.map((r) => ({
          roleInProject: r.roleLabel,
          count: r.count,
          users: r.users,
        })),
        isPool: true,
      },
      ...systemUsersByProject.map((p) => ({
        id: p.projectId,
        name: p.projectName,
        code: p.projectCode || "SITE",
        location: p.location || "Site",
        staffCount: p.staffCount || 0,
        staff: p.staff || [],
        byRole: p.byRole || [],
        isPool: false,
      })),
    ];
  }, [systemUsersByProject, unassignedStaffList, unassignedStaffByRole]);

  const filteredUserShiftItems = useMemo(() => {
    if (!userProjectShiftSearch.trim()) return userShiftItems;
    const q = userProjectShiftSearch.toLowerCase().trim();
    return userShiftItems.filter((item) =>
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q)
    );
  }, [userShiftItems, userProjectShiftSearch]);

  const currentUserProject = useMemo(() => {
    const found = userShiftItems.find((p) => p.id === selectedUserProjectId);
    return found || userShiftItems[0] || null;
  }, [userShiftItems, selectedUserProjectId]);

  const handleUserShiftPrev = () => {
    const idx = userShiftItems.findIndex((p) => p.id === selectedUserProjectId);
    const newIdx = (idx - 1 + userShiftItems.length) % userShiftItems.length;
    setSelectedUserProjectId(userShiftItems[newIdx].id);
  };

  const handleUserShiftNext = () => {
    const idx = userShiftItems.findIndex((p) => p.id === selectedUserProjectId);
    const newIdx = (idx + 1) % userShiftItems.length;
    setSelectedUserProjectId(userShiftItems[newIdx].id);
  };

  // Helper: Open Drill-down Modal ("See Details of Who Are These")
  const openDrillDown = ({ title, subtitle, badgeText, badgeColor = "indigo", type = "workers", items = [] }) => {
    setDrillDownSearch("");
    setDrillDownEmpFilter("ALL");
    setDrillDownModal({
      isOpen: true,
      title,
      subtitle,
      badgeText,
      badgeColor,
      type,
      items: Array.isArray(items) ? items : [],
    });
  };

  // Filtered items inside the drill-down modal
  const filteredDrillDownItems = useMemo(() => {
    let list = drillDownModal.items || [];
    const q = drillDownSearch.toLowerCase().trim();

    if (drillDownModal.type === "workers") {
      if (drillDownEmpFilter !== "ALL") {
        list = list.filter((w) => (w.employmentType || "").toUpperCase() === drillDownEmpFilter);
      }
      if (q) {
        list = list.filter((w) =>
          w.fullName?.toLowerCase().includes(q) ||
          w.employeeCode?.toLowerCase().includes(q) ||
          w.phone?.includes(q) ||
          w.trade?.toLowerCase().includes(q) ||
          w.assignedProject?.projectName?.toLowerCase().includes(q)
        );
      }
      return list;
    }

    // System Users
    if (q) {
      list = list.filter((u) =>
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.includes(q) ||
        u.roleName?.toLowerCase().includes(q) ||
        u.roleLabel?.toLowerCase().includes(q) ||
        u.roleInProject?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [drillDownModal.items, drillDownModal.type, drillDownSearch, drillDownEmpFilter]);

  // Filtered Crew inside Selected Project View
  const filteredProjectCrew = useMemo(() => {
    if (!currentWorkerProject?.workers) return [];
    if (!projectCrewSearch.trim()) return currentWorkerProject.workers;
    const q = projectCrewSearch.toLowerCase().trim();
    return currentWorkerProject.workers.filter((w) =>
      w.fullName?.toLowerCase().includes(q) ||
      w.employeeCode?.toLowerCase().includes(q) ||
      w.phone?.includes(q) ||
      w.trade?.toLowerCase().includes(q)
    );
  }, [currentWorkerProject, projectCrewSearch]);

  // ── FILTERED WORKERS FOR DIRECTORY TABLE ──
  const filteredWorkers = useMemo(() => {
    return allWorkersList.filter((w) => {
      if (workerTab !== "all" && w.category !== workerTab) return false;

      if (workerProjectFilter !== "ALL") {
        if (workerProjectFilter === "UNASSIGNED") {
          if (w.assignedProjectId || w.assignedProject?.id) return false;
        } else {
          const pId = w.assignedProjectId || w.assignedProject?.id;
          if (pId !== workerProjectFilter) return false;
        }
      }

      if (workerTradeFilter !== "ALL") {
        const tr = (w.trade || "").toUpperCase();
        if (tr !== workerTradeFilter.toUpperCase()) return false;
      }

      if (workerEmpTypeFilter !== "ALL") {
        const et = (w.employmentType || "").toUpperCase();
        if (et !== workerEmpTypeFilter.toUpperCase()) return false;
      }

      if (workerSearch.trim()) {
        const q = workerSearch.toLowerCase();
        const matchesName = w.fullName?.toLowerCase().includes(q);
        const matchesCode = w.employeeCode?.toLowerCase().includes(q);
        const matchesPhone = w.phone?.includes(q);
        const matchesTrade = w.trade?.toLowerCase().includes(q);
        const matchesProj = w.assignedProject?.projectName?.toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesPhone && !matchesTrade && !matchesProj) {
          return false;
        }
      }

      return true;
    });
  }, [allWorkersList, workerTab, workerProjectFilter, workerTradeFilter, workerEmpTypeFilter, workerSearch]);

  // ── FILTERED SYSTEM USERS FOR DIRECTORY TABLE ──
  const filteredSystemUsers = useMemo(() => {
    return systemUsersList.filter((u) => {
      if (userStatusFilter !== "all") {
        if (userStatusFilter === "assigned" && u.availabilityStatus !== "ASSIGNED") return false;
        if (userStatusFilter === "available" && u.availabilityStatus !== "AVAILABLE") return false;
        if (userStatusFilter === "inactive" && u.availabilityStatus !== "INACTIVE") return false;
      }

      if (userRoleFilter !== "ALL") {
        if (u.roleName?.toUpperCase() !== userRoleFilter.toUpperCase()) return false;
      }

      if (userProjectFilter !== "ALL") {
        if (userProjectFilter === "UNASSIGNED") {
          if (u.assignedProjects && u.assignedProjects.length > 0) return false;
        } else {
          const hasProject = (u.assignedProjects || []).some((p) => p.id === userProjectFilter);
          if (!hasProject) return false;
        }
      }

      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        const matchesName = u.fullName?.toLowerCase().includes(q);
        const matchesEmail = u.email?.toLowerCase().includes(q);
        const matchesPhone = u.phone?.includes(q);
        const matchesRole = u.roleLabel?.toLowerCase().includes(q);
        const matchesProj = (u.assignedProjects || []).some((p) =>
          p.projectName?.toLowerCase().includes(q) || p.projectCode?.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesEmail && !matchesPhone && !matchesRole && !matchesProj) {
          return false;
        }
      }

      return true;
    });
  }, [systemUsersList, userStatusFilter, userRoleFilter, userProjectFilter, userSearch]);

  const formatTradeName = (trade) => {
    if (!trade) return "Site Laborer";
    return trade.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const getEmpTypeBadge = (empType) => {
    const et = (empType || "").toUpperCase();
    if (et === "PERMANENT" || et === "FULL_TIME") {
      return {
        label: "Permanent",
        bg: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
        dot: "bg-indigo-500",
      };
    }
    if (et === "CONTRACT") {
      return {
        label: "Contract",
        bg: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
        dot: "bg-cyan-500",
      };
    }
    return {
      label: "Daily Labor",
      bg: "bg-violet-500/10 text-violet-400 border-violet-500/20",
      dot: "bg-violet-500",
    };
  };

  return (
    <div className="w-full space-y-6">

      {/* ── Section Switcher ── */}
      <div className="w-full flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className={`p-1.5 rounded-2xl border flex items-center gap-1.5 ${
          isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}>
          <button
            type="button"
            onClick={() => setActiveSection("workers")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeSection === "workers"
                ? "bg-[#2563eb] text-white shadow-md shadow-blue-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <HardHat className="w-4 h-4" />
            <span>Site Workers</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeSection === "workers"
                ? "bg-white/20 text-white"
                : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
            }`}>
              {workerCounts.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("systemUsers")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeSection === "systemUsers"
                ? "bg-[#2daebf] text-white shadow-md shadow-cyan-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>System Users</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeSection === "systemUsers"
                ? "bg-white/20 text-white"
                : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
            }`}>
              {systemUserCounts.total}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadData}
          title="Refresh availability logs"
          className={`p-2 rounded-xl border text-xs transition-all cursor-pointer ${
            isDark
              ? "bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700"
              : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-2xs"
          }`}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-slate-400" : ""}`} />
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg("")} className="ml-auto underline font-bold cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 1: SITE WORKERS POOL & TRADES AVAILABILITY
      ══════════════════════════════════════════════════════════════ */}
      {activeSection === "workers" && (
        <div className="space-y-6">

          {/* 4 High-Level Metric KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <button
              type="button"
              onClick={() => {
                setWorkerViewMode("allRoster");
                setWorkerTab("all");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                workerTab === "all" && workerViewMode === "allRoster"
                  ? "ring-2 ring-indigo-500 border-indigo-500/60 shadow-md"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-slate-700" : "bg-white border-slate-200 shadow-2xs"
              }`}
            >
              <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Total Site Workforce</span>
                <Users className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {workerCounts.total}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Official company workers
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkerViewMode("allRoster");
                setWorkerTab("available");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                workerTab === "available" && workerViewMode === "allRoster"
                  ? "ring-2 ring-cyan-500 border-cyan-500/60 shadow-md bg-cyan-500/5"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-cyan-500/40" : "bg-white border-slate-200 shadow-2xs hover:border-cyan-300"
              }`}
            >
              <div className="flex items-center justify-between text-cyan-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Available in Pool</span>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
                </span>
              </div>
              <p className="text-2xl font-black text-cyan-400 mt-1">
                {workerCounts.available}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Ready for site assignment
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkerViewMode("allRoster");
                setWorkerTab("assigned");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                workerTab === "assigned" && workerViewMode === "allRoster"
                  ? "ring-2 ring-indigo-500 border-indigo-500/60 shadow-md bg-indigo-500/5"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-indigo-500/40" : "bg-white border-slate-200 shadow-2xs hover:border-indigo-300"
              }`}
            >
              <div className="flex items-center justify-between text-indigo-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Active on Sites</span>
                <Building2 className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-indigo-500 mt-1">
                {workerCounts.assigned}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Deployed across active projects
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkerViewMode("allRoster");
                setWorkerTab("onLeave");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                workerTab === "onLeave" && workerViewMode === "allRoster"
                  ? "ring-2 ring-violet-500 border-violet-500/60 shadow-md bg-violet-500/5"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-violet-500/40" : "bg-white border-slate-200 shadow-2xs hover:border-violet-300"
              }`}
            >
              <div className="flex items-center justify-between text-violet-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">On Leave / Restricted</span>
                <Calendar className="w-4 h-4 text-violet-500" />
              </div>
              <p className="text-2xl font-black text-violet-500 mt-1">
                {workerCounts.onLeave + workerCounts.unavailable}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                {workerCounts.onLeave} on leave · {workerCounts.unavailable} unavailable
              </span>
            </button>
          </div>

          {/* Sub-view switcher: Project Shifter vs Complete Directory Table */}
          <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
            <div className={`p-1 rounded-2xl border flex items-center gap-1 ${
              isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-2xs"
            }`}>
              <button
                type="button"
                onClick={() => setWorkerViewMode("byProject")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  workerViewMode === "byProject"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5" />
                <span>Project-by-Project Shifter</span>
              </button>

              <button
                type="button"
                onClick={() => setWorkerViewMode("allRoster")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  workerViewMode === "allRoster"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>All Workforce Directory Table</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-indigo-400 font-semibold bg-indigo-500/10 px-3 py-1 rounded-xl border border-indigo-500/20">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>Shift projects without long scrolling · Click any badge to inspect exact personnel</span>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
              SUB-VIEW A: PROJECT-BY-PROJECT SHIFTER (ONE FOCUSED PROJECT AT A TIME)
          ══════════════════════════════════════════════════════════════ */}
          {workerViewMode === "byProject" && (
            <div className="space-y-5">

              {/* Company-Wide Summary Strip */}
              <div className={`p-4 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                      Company-Wide Combined Totals
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Total <strong>{workerCounts.total}</strong> site workers across {byProjectStats.length} project sites + talent pool
                    </p>
                  </div>
                </div>

                {/* Company-Wide Classification Clickable Badges with Distinct Colors */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDrillDown({
                      title: "All Projects — Permanent Workforce",
                      subtitle: "Salaried core personnel across all company projects and sites",
                      badgeText: `${byEmpTypeStats.permanent} Permanent Workers`,
                      badgeColor: "indigo",
                      type: "workers",
                      items: allWorkersList.filter((w) => w.employmentType === "PERMANENT"),
                    })}
                    className="px-3 py-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs hover:scale-[1.02]"
                  >
                    <span>🎖️ Permanent:</span>
                    <strong className="underline">{byEmpTypeStats.permanent}</strong>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDrillDown({
                      title: "All Projects — Contract Workforce",
                      subtitle: "Fixed-term project milestone workers across all company sites",
                      badgeText: `${byEmpTypeStats.contract} Contract Workers`,
                      badgeColor: "cyan",
                      type: "workers",
                      items: allWorkersList.filter((w) => w.employmentType === "CONTRACT"),
                    })}
                    className="px-3 py-1.5 rounded-xl border border-[#2daebf]/40 bg-[#2daebf]/15 hover:bg-[#2daebf]/25 text-[#2daebf] text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs hover:scale-[1.02]"
                  >
                    <span>📜 Contract:</span>
                    <strong className="underline">{byEmpTypeStats.contract}</strong>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDrillDown({
                      title: "All Projects — Daily Laborers",
                      subtitle: "Daily wage shift laborers registered across all sites and pool",
                      badgeText: `${byEmpTypeStats.daily} Daily Laborers`,
                      badgeColor: "violet",
                      type: "workers",
                      items: allWorkersList.filter((w) => w.employmentType === "DAILY"),
                    })}
                    className="px-3 py-1.5 rounded-xl border border-[#ff5c00]/40 bg-[#ff5c00]/15 hover:bg-[#ff5c00]/25 text-[#ff5c00] text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs hover:scale-[1.02]"
                  >
                    <span>⏱️ Daily:</span>
                    <strong className="underline">{byEmpTypeStats.daily}</strong>
                  </button>
                </div>
              </div>

              {/* ── PROJECT SHIFTER TRACK (NO DROPDOWN) ── */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Projects
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                      {workerShiftItems.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[170px] max-w-[220px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search project..."
                        value={projectShiftSearch}
                        onChange={(e) => setProjectShiftSearch(e.target.value)}
                        className={`w-full pl-8 pr-2.5 py-1 rounded-xl border text-[11px] focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                        }`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleWorkerShiftPrev}
                      className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#2563eb] hover:text-white transition-all cursor-pointer"
                      title="Shift to Previous Project"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleWorkerShiftNext}
                      className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#2563eb] hover:text-white transition-all cursor-pointer"
                      title="Shift to Next Project"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Horizontal Shift Capsules Track */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                  {filteredWorkerShiftItems.map((p) => {
                    const isSelected = p.id === selectedProjectId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setProjectCrewSearch("");
                        }}
                        className={`px-3.5 py-2.5 rounded-2xl border text-left shrink-0 transition-all cursor-pointer flex items-center gap-3 ${
                          isSelected
                            ? "bg-[#2563eb] text-white border-blue-500 shadow-md shadow-blue-600/30 scale-[1.02]"
                            : isDark
                            ? "bg-[#0b172d] border-slate-800 text-slate-300 hover:border-blue-500/40 hover:bg-slate-800/60"
                            : "bg-white border-slate-200 text-slate-700 hover:border-blue-300 shadow-2xs"
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg text-xs ${
                          isSelected ? "bg-white/20 text-white" : "bg-slate-800 text-slate-300"
                        }`}>
                          {p.isPool ? "🌐" : <Building2 className="w-3.5 h-3.5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black truncate max-w-[150px]">
                            {p.name}
                          </p>
                          <span className={`text-[10px] font-mono block ${
                            isSelected ? "text-indigo-100" : "text-slate-400"
                          }`}>
                            {p.code} · {p.workerCount} Workers
                          </span>
                        </div>
                        {isSelected && (
                          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse ml-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── SELECTED PROJECT SHOWCASE (FOCUSED DEEP-DIVE) ── */}
              {currentWorkerProject && (
                <div className={`p-6 rounded-3xl border space-y-6 ${
                  isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-md"
                }`}>

                  {/* Project Hero Banner */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-start gap-3.5">
                      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-blue-500/20 text-indigo-400 border border-indigo-500/30 shadow-xs">
                        {currentWorkerProject.isPool ? (
                          <span className="text-2xl">🌐</span>
                        ) : (
                          <Building2 className="w-7 h-7" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {currentWorkerProject.name}
                          </h2>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            {currentWorkerProject.code}
                          </span>
                          {currentWorkerProject.isPool ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                              Available for Assignment
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-400 border border-slate-500/20 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {currentWorkerProject.location}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Currently inspecting active workforce, classification breakdown, trades crew, and staff leadership.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                      <button
                        type="button"
                        onClick={handleWorkerShiftPrev}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-600 hover:text-white transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Prev Project</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleWorkerShiftNext}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-600 hover:text-white transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Next Project</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDrillDown({
                          title: `${currentWorkerProject.name} — Full Crew`,
                          subtitle: `All ${currentWorkerProject.workerCount} workers deployed at ${currentWorkerProject.location}`,
                          badgeText: `${currentWorkerProject.workerCount} Workers`,
                          badgeColor: "indigo",
                          type: "workers",
                          items: currentWorkerProject.workers || [],
                        })}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      >
                        Inspect All ({currentWorkerProject.workerCount}) →
                      </button>
                    </div>
                  </div>

                  {/* 3 Core Classification Cards for this Selected Project */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        Employment Classifications on this Site (Click card to see details of who are these):
                      </span>
                      <span className="text-xs font-bold text-indigo-400">
                        Total {currentWorkerProject.workerCount} Personnel
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      {/* Permanent */}
                      <button
                        type="button"
                        onClick={() => openDrillDown({
                          title: `${currentWorkerProject.name} — Permanent Workers`,
                          subtitle: `Official salaried workforce assigned to ${currentWorkerProject.name}`,
                          badgeText: `${currentWorkerProject.permanentCount} Permanent`,
                          badgeColor: "indigo",
                          type: "workers",
                          items: (currentWorkerProject.workers || []).filter((w) => w.employmentType === "PERMANENT"),
                        })}
                        className="p-4 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 hover:bg-indigo-500/15 hover:border-indigo-500/50 text-left transition-all cursor-pointer group shadow-2xs"
                      >
                        <div className="flex items-center justify-between text-xs text-indigo-400 mb-1">
                          <span className="font-bold uppercase tracking-wider text-[10px]">🎖️ Permanent Staff</span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {currentWorkerProject.workerCount > 0 ? Math.round((currentWorkerProject.permanentCount / currentWorkerProject.workerCount) * 100) : 0}% of site
                          </span>
                        </div>
                        <p className="text-2xl font-black text-indigo-400 mt-1">
                          {currentWorkerProject.permanentCount}
                        </p>
                        <span className="text-[11px] font-bold text-indigo-400/90 group-hover:underline block mt-2">
                          See Details of Who Are These →
                        </span>
                      </button>

                      {/* Contract */}
                      <button
                        type="button"
                        onClick={() => openDrillDown({
                          title: `${currentWorkerProject.name} — Contract Workers`,
                          subtitle: `Fixed-term project milestone workforce on ${currentWorkerProject.name}`,
                          badgeText: `${currentWorkerProject.contractCount} Contract`,
                          badgeColor: "cyan",
                          type: "workers",
                          items: (currentWorkerProject.workers || []).filter((w) => w.employmentType === "CONTRACT"),
                        })}
                        className="p-4 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 hover:bg-cyan-500/15 hover:border-cyan-500/50 text-left transition-all cursor-pointer group shadow-2xs"
                      >
                        <div className="flex items-center justify-between text-xs text-cyan-400 mb-1">
                          <span className="font-bold uppercase tracking-wider text-[10px]">📜 Contract Workers</span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {currentWorkerProject.workerCount > 0 ? Math.round((currentWorkerProject.contractCount / currentWorkerProject.workerCount) * 100) : 0}% of site
                          </span>
                        </div>
                        <p className="text-2xl font-black text-cyan-400 mt-1">
                          {currentWorkerProject.contractCount}
                        </p>
                        <span className="text-[11px] font-bold text-cyan-400/90 group-hover:underline block mt-2">
                          See Details of Who Are These →
                        </span>
                      </button>

                      {/* Daily */}
                      <button
                        type="button"
                        onClick={() => openDrillDown({
                          title: `${currentWorkerProject.name} — Daily Laborers`,
                          subtitle: `Daily wage laborers deployed on ${currentWorkerProject.name}`,
                          badgeText: `${currentWorkerProject.dailyCount} Daily`,
                          badgeColor: "violet",
                          type: "workers",
                          items: (currentWorkerProject.workers || []).filter((w) => w.employmentType === "DAILY"),
                        })}
                        className="p-4 rounded-2xl border border-violet-500/20 bg-violet-500/5 hover:bg-violet-500/15 hover:border-violet-500/50 text-left transition-all cursor-pointer group shadow-2xs"
                      >
                        <div className="flex items-center justify-between text-xs text-violet-400 mb-1">
                          <span className="font-bold uppercase tracking-wider text-[10px]">⏱️ Daily Laborers</span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {currentWorkerProject.workerCount > 0 ? Math.round((currentWorkerProject.dailyCount / currentWorkerProject.workerCount) * 100) : 0}% of site
                          </span>
                        </div>
                        <p className="text-2xl font-black text-violet-400 mt-1">
                          {currentWorkerProject.dailyCount}
                        </p>
                        <span className="text-[11px] font-bold text-violet-400/90 group-hover:underline block mt-2">
                          See Details of Who Are These →
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Trades & Skills on this Site */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        Trades &amp; Skills Deployed on this Site (Click trade badge to see who are these):
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {currentWorkerProject.byTrade.length} Trades Active
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {currentWorkerProject.byTrade.map((t) => (
                        <button
                          key={t.trade}
                          type="button"
                          onClick={() => openDrillDown({
                            title: `${currentWorkerProject.name} — ${t.tradeLabel} Team`,
                            subtitle: `${t.tradeLabel} crew deployed on ${currentWorkerProject.name}`,
                            badgeText: `${t.count} ${t.tradeLabel}s`,
                            badgeColor: "amber",
                            type: "workers",
                            items: t.workers || [],
                          })}
                          className={`group px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                            isDark
                              ? "bg-slate-800/80 border-slate-700 text-slate-200 hover:border-amber-400 hover:bg-slate-800"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-400 hover:bg-white shadow-2xs"
                          }`}
                        >
                          <span>{t.tradeLabel}:</span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500 font-black group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
                            {t.count}
                          </span>
                          <span className="text-[10px] text-slate-400 group-hover:text-amber-400 transition-colors">See Who →</span>
                        </button>
                      ))}
                      {currentWorkerProject.byTrade.length === 0 && (
                        <p className="text-xs text-slate-400 italic">No workers currently allocated to this project</p>
                      )}
                    </div>
                  </div>

                  {/* Site Leadership Preview */}
                  {currentWorkerProject.systemUsers && currentWorkerProject.systemUsers.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-400">
                        <span>Assigned Site Staff Leadership:</span>
                        <button
                          type="button"
                          onClick={() => openDrillDown({
                            title: `${currentWorkerProject.name} — Assigned Site Staff`,
                            subtitle: `Administrative leaders and supervisors for ${currentWorkerProject.name}`,
                            badgeText: `${currentWorkerProject.systemUsers.length} Staff`,
                            badgeColor: "indigo",
                            type: "users",
                            items: currentWorkerProject.systemUsers || [],
                          })}
                          className="text-indigo-400 hover:underline cursor-pointer lowercase"
                        >
                          see full staff roster ({currentWorkerProject.systemUsers.length}) →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {currentWorkerProject.systemUsers.map((su) => {
                          const meta = getRoleMeta(su.roleName);
                          return (
                            <div
                              key={su.id}
                              className={`p-2.5 rounded-xl border flex items-center justify-between ${
                                isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200"
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {su.profilePhotoUrl ? (
                                  <img src={su.profilePhotoUrl} alt={su.fullName} className="w-7 h-7 rounded-lg object-cover" />
                                ) : (
                                  <div className="w-7 h-7 rounded-lg bg-indigo-600/20 text-indigo-400 font-black text-xs flex items-center justify-center shrink-0">
                                    {su.fullName?.charAt(0) || "U"}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{su.fullName}</p>
                                  <span className="text-[10px] text-slate-400 block truncate">{su.email}</span>
                                </div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${meta.bg}`}>
                                {su.roleInProject || su.roleLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Live Crew Roster Table for this Selected Project */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                          Crew Roster on {currentWorkerProject.name}
                        </h4>
                        <span className="text-[11px] text-slate-400">
                          Showing {filteredProjectCrew.length} of {currentWorkerProject.workerCount} workers
                        </span>
                      </div>

                      <div className="relative min-w-[200px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Search worker in this crew..."
                          value={projectCrewSearch}
                          onChange={(e) => setProjectCrewSearch(e.target.value)}
                          className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                            isDark ? "bg-slate-900 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                          }`}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border overflow-hidden max-h-72 overflow-y-auto [scrollbar-width:thin]">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className={`border-b text-[10px] font-bold uppercase tracking-wider sticky top-0 z-10 ${
                            isDark ? "border-slate-800 bg-slate-900 text-slate-400" : "border-slate-100 bg-slate-100 text-slate-600"
                          }`}>
                            <th className="py-2.5 px-3">Worker</th>
                            <th className="py-2.5 px-3">Trade</th>
                            <th className="py-2.5 px-3">Classification</th>
                            <th className="py-2.5 px-3">Phone</th>
                            <th className="py-2.5 px-3">Daily Wage</th>
                            <th className="py-2.5 px-3 text-right">Inspect</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                          {filteredProjectCrew.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                                No workers match your search in this crew
                              </td>
                            </tr>
                          ) : (
                            filteredProjectCrew.map((w) => {
                              const empMeta = getEmpTypeBadge(w.employmentType);
                              return (
                                <tr key={w.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50"}`}>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-2">
                                      <div className="w-7 h-7 rounded-lg bg-indigo-600/20 text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0">
                                        {w.fullName?.charAt(0) || "W"}
                                      </div>
                                      <div>
                                        <p className="font-bold text-slate-900 dark:text-white truncate max-w-[150px]">{w.fullName}</p>
                                        <span className="text-[10px] text-slate-400 font-mono">{w.employeeCode}</span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                                    {formatTradeName(w.trade)}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${empMeta.bg}`}>
                                      {empMeta.label}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-slate-400">{w.phone}</td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                                    {currencySymbol} {w.dailyRate}/d
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setInspectWorker(w)}
                                      className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
                                      title="Inspect Worker Details"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2">
                      <Link
                        to={`/hr/assignments?projectId=${currentWorkerProject.id}`}
                        className="text-xs font-bold text-indigo-400 hover:text-indigo-300 underline"
                      >
                        Manage Assignments for {currentWorkerProject.name} →
                      </Link>
                      <button
                        type="button"
                        onClick={() => openDrillDown({
                          title: `${currentWorkerProject.name} — Full Crew`,
                          subtitle: `All ${currentWorkerProject.workerCount} workers deployed at ${currentWorkerProject.location}`,
                          badgeText: `${currentWorkerProject.workerCount} Workers`,
                          badgeColor: "indigo",
                          type: "workers",
                          items: currentWorkerProject.workers || [],
                        })}
                        className="text-xs font-bold text-slate-400 hover:text-slate-200 underline cursor-pointer"
                      >
                        Open Full Screen Modal →
                      </button>
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              SUB-VIEW B: ALL WORKFORCE DIRECTORY TABLE
          ══════════════════════════════════════════════════════════════ */}
          {workerViewMode === "allRoster" && (
            <div className="space-y-4">
              {/* Filter Controls & Search Bar */}
              <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
                isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
              }`}>
                <div className="flex flex-1 flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search worker name, code, phone, trade..."
                      value={workerSearch}
                      onChange={(e) => setWorkerSearch(e.target.value)}
                      className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                      }`}
                    />
                  </div>

                  <div className={`p-1 rounded-xl border flex items-center gap-1 shrink-0 ${
                    isDark ? "bg-slate-800/80 border-slate-700" : "bg-slate-100 border-slate-200"
                  }`}>
                    {[
                      { id: "all", label: "All" },
                      { id: "available", label: "Available" },
                      { id: "assigned", label: "Assigned" },
                      { id: "onLeave", label: "On Leave" },
                      { id: "unavailable", label: "Unavailable" },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setWorkerTab(st.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          workerTab === st.id
                            ? "bg-indigo-600 text-white shadow-2xs"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={workerProjectFilter}
                    onChange={(e) => setWorkerProjectFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                  >
                    <option value="ALL">All Project Sites</option>
                    <option value="UNASSIGNED">Unassigned Pool Only</option>
                    {projectsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                      </option>
                    ))}
                  </select>

                  <select
                    value={workerTradeFilter}
                    onChange={(e) => setWorkerTradeFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                  >
                    <option value="ALL">All Trades &amp; Skills</option>
                    {byTradeStats.map((t) => (
                      <option key={t.trade} value={t.trade}>
                        {t.tradeLabel} ({t.totalCount})
                      </option>
                    ))}
                  </select>

                  <select
                    value={workerEmpTypeFilter}
                    onChange={(e) => setWorkerEmpTypeFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                  >
                    <option value="ALL">All Employment Types</option>
                    <option value="PERMANENT">Permanent Staff</option>
                    <option value="CONTRACT">Contract Workers</option>
                    <option value="DAILY">Daily Laborers</option>
                  </select>
                </div>

                {(workerTab !== "all" || workerProjectFilter !== "ALL" || workerTradeFilter !== "ALL" || workerEmpTypeFilter !== "ALL" || workerSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkerTab("all");
                      setWorkerProjectFilter("ALL");
                      setWorkerTradeFilter("ALL");
                      setWorkerEmpTypeFilter("ALL");
                      setWorkerSearch("");
                    }}
                    className="flex items-center gap-1 text-xs text-rose-500 hover:text-rose-400 font-bold px-3 py-2 rounded-xl border border-rose-500/20 bg-rose-500/10 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reset Filters</span>
                  </button>
                )}
              </div>

              {/* Workers Table */}
              <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                        isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                      }`}>
                        <th className="py-3 px-4">Worker &amp; Identification</th>
                        <th className="py-3 px-4">Trade / Skill</th>
                        <th className="py-3 px-3">Classification</th>
                        <th className="py-3 px-4">Availability</th>
                        <th className="py-3 px-4">Assigned Site</th>
                        <th className="py-3 px-3">Daily Wage</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="py-16 text-center text-slate-400">
                            <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <span className="text-xs font-semibold">Loading workforce pool...</span>
                          </td>
                        </tr>
                      ) : filteredWorkers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-16 text-center text-slate-400">
                            <HardHat className="w-10 h-10 mx-auto mb-2 opacity-30 text-indigo-500" />
                            <p className="text-sm font-bold text-slate-300">No site workers match your current selection</p>
                            <p className="text-xs text-slate-500 mt-1">Try resetting filters or search criteria.</p>
                          </td>
                        </tr>
                      ) : (
                        filteredWorkers.map((worker) => {
                          const empTypeMeta = getEmpTypeBadge(worker.employmentType);
                          return (
                            <tr key={worker.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                                    {worker.fullName?.charAt(0) || "W"}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[170px]">
                                      {worker.fullName}
                                    </p>
                                    <p className="text-[11px] font-mono text-slate-400">
                                      {worker.employeeCode || "—"} · {worker.phone || "No Phone"}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                                  {formatTradeName(worker.trade)}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {worker.workTeam || "Main Team"}
                                </span>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${empTypeMeta.bg}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${empTypeMeta.dot}`} />
                                  {empTypeMeta.label}
                                </span>
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap">
                                {worker.category === "available" && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                    Ready in Pool
                                  </span>
                                )}
                                {worker.category === "assigned" && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                    Active on Site
                                  </span>
                                )}
                                {worker.category === "onLeave" && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
                                    On Leave ({worker.activeLeave?.leaveType || "Approved"})
                                  </span>
                                )}
                                {worker.category === "unavailable" && (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                                    Inactive / Suspended
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap">
                                {worker.assignedProject ? (
                                  <div>
                                    <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                                      <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                      <span className="truncate max-w-[150px]">{worker.assignedProject.projectName}</span>
                                    </div>
                                    <span className="text-[10px] text-slate-400 font-mono block">
                                      {worker.assignedProject.projectCode} · {worker.assignedProject.location || "Site"}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1 text-cyan-400 font-bold text-xs">
                                    <span>🌐 Talent Pool</span>
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-slate-800 dark:text-slate-200">
                                {currencySymbol} {worker.dailyRate || 400}
                                <span className="text-[10px] text-slate-400 font-sans block">/day</span>
                              </td>

                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  {worker.category === "available" ? (
                                    <Link
                                      to={`/hr/assignments?workerId=${worker.id}`}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs transition-colors"
                                    >
                                      <span>Assign</span>
                                      <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                  ) : worker.category === "assigned" ? (
                                    <Link
                                      to={`/hr/assignments?workerId=${worker.id}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 text-xs font-semibold transition-colors"
                                    >
                                      <span>Transfer</span>
                                    </Link>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setInspectWorker(worker)}
                                      className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                        isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                      }`}
                                      title="Inspect Worker Details"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className={`p-3.5 border-t text-xs flex items-center justify-between ${
                  isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-600"
                }`}>
                  <span>
                    Showing <strong className="text-slate-900 dark:text-white">{filteredWorkers.length}</strong> of {workerCounts.total} site workforce entries
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {workerCounts.available} Available · {workerCounts.assigned} Assigned · {workerCounts.onLeave} On Leave
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 2: SYSTEM USERS & OPERATIONAL PERSONNEL AVAILABILITY
      ══════════════════════════════════════════════════════════════ */}
      {activeSection === "systemUsers" && (
        <div className="space-y-6">

          {/* 4 High-Level System Users KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <button
              type="button"
              onClick={() => {
                setUserViewMode("allDirectory");
                setUserStatusFilter("all");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                userStatusFilter === "all" && userViewMode === "allDirectory"
                  ? "ring-2 ring-indigo-500 border-indigo-500/60 shadow-md"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-slate-700" : "bg-white border-slate-200 shadow-2xs"
              }`}
            >
              <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Total Personnel</span>
                <Users className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {systemUserCounts.total}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Administrative &amp; site leaders
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setUserViewMode("allDirectory");
                setUserStatusFilter("assigned");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                userStatusFilter === "assigned" && userViewMode === "allDirectory"
                  ? "ring-2 ring-indigo-500 border-indigo-500/60 shadow-md bg-indigo-500/5"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-indigo-500/40" : "bg-white border-slate-200 shadow-2xs hover:border-indigo-300"
              }`}
            >
              <div className="flex items-center justify-between text-indigo-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Assigned to Sites</span>
                <Building2 className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-indigo-500 mt-1">
                {systemUserCounts.assigned}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Leading site projects actively
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setUserViewMode("allDirectory");
                setUserStatusFilter("available");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                userStatusFilter === "available" && userViewMode === "allDirectory"
                  ? "ring-2 ring-cyan-500 border-cyan-500/60 shadow-md bg-cyan-500/5"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-cyan-500/40" : "bg-white border-slate-200 shadow-2xs hover:border-cyan-300"
              }`}
            >
              <div className="flex items-center justify-between text-cyan-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Available Personnel</span>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
                </span>
              </div>
              <p className="text-2xl font-black text-cyan-400 mt-1">
                {systemUserCounts.available}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Ready for project appointment
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setUserViewMode("allDirectory");
                setUserStatusFilter("inactive");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                userStatusFilter === "inactive" && userViewMode === "allDirectory"
                  ? "ring-2 ring-rose-500 border-rose-500/60 shadow-md bg-rose-500/5"
                  : isDark ? "bg-[#0b172d] border-slate-800 hover:border-rose-500/40" : "bg-white border-slate-200 shadow-2xs hover:border-rose-300"
              }`}
            >
              <div className="flex items-center justify-between text-rose-400 text-xs mb-1">
                <span className="font-bold uppercase tracking-wider text-[10px]">Inactive / Disabled</span>
                <UserX className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-black text-rose-500 mt-1">
                {systemUserCounts.inactive}
              </p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Accounts disabled or archived
              </span>
            </button>
          </div>

          {/* Sub-view switcher for System Users */}
          <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
            <div className={`p-1 rounded-2xl border flex items-center gap-1 ${
              isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-2xs"
            }`}>
              <button
                type="button"
                onClick={() => setUserViewMode("byProject")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  userViewMode === "byProject"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5" />
                <span>Project Staff Shifter Matrix</span>
              </button>

              <button
                type="button"
                onClick={() => setUserViewMode("allDirectory")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  userViewMode === "allDirectory"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>All Personnel Directory Table</span>
              </button>
            </div>

            <div className="flex items-center gap-1 text-xs text-indigo-400 font-semibold bg-indigo-500/10 px-3 py-1 rounded-xl border border-indigo-500/20">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Shift projects without long scrolling · Click any role badge to inspect people</span>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
              SUB-VIEW A: SYSTEM USERS PROJECT SHIFTER MATRIX
          ══════════════════════════════════════════════════════════════ */}
          {userViewMode === "byProject" && (
            <div className="space-y-5">
              {/* Personnel by Role Overview Bar */}
              <div className={`p-5 rounded-3xl border ${
                isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80 mb-3">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Company-Wide Personnel by Operational Role (Click to inspect all staff in role):
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-400">
                    {systemUsersByRole.length} Roles Registered
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {systemUsersByRole.map((r) => {
                    const meta = getRoleMeta(r.role);
                    return (
                      <button
                        key={r.role}
                        type="button"
                        onClick={() => openDrillDown({
                          title: `System Personnel — ${r.roleLabel}`,
                          subtitle: `All registered users with role ${r.roleLabel} (${r.assignedCount} active on sites, ${r.availableCount} available for appointment)`,
                          badgeText: `${r.totalCount} ${r.roleLabel}s`,
                          badgeColor: "indigo",
                          type: "users",
                          items: r.users || [],
                        })}
                        className={`group px-3 py-2 rounded-2xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                          isDark
                            ? "bg-slate-800/60 border-slate-700/80 hover:bg-slate-800 text-slate-200 hover:border-indigo-500/40"
                            : "bg-slate-50 border-slate-200 hover:bg-white text-slate-800 hover:border-indigo-300 shadow-2xs"
                        }`}
                      >
                        <span className="text-base">{meta.icon}</span>
                        <span>{r.roleLabel}:</span>
                        <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${meta.bg}`}>
                          {r.totalCount}
                        </span>
                        <span className="text-[10px] text-cyan-400 font-medium">({r.availableCount} avail)</span>
                        <span className="text-[10px] text-slate-400 group-hover:text-indigo-400 transition-colors">→</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── SYSTEM USER PROJECT SHIFTER TRACK ── */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Select Project to Inspect Staff (Shift Track):
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {userShiftItems.length} Sites &amp; Pools
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[170px] max-w-[220px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search staff shift track..."
                        value={userProjectShiftSearch}
                        onChange={(e) => setUserProjectShiftSearch(e.target.value)}
                        className={`w-full pl-8 pr-2.5 py-1 rounded-xl border text-[11px] focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                          isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                        }`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleUserShiftPrev}
                      className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
                      title="Shift to Previous Project"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleUserShiftNext}
                      className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
                      title="Shift to Next Project"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Horizontal Shift Track */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                  {filteredUserShiftItems.map((p) => {
                    const isSelected = p.id === selectedUserProjectId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedUserProjectId(p.id)}
                        className={`px-3 py-2 rounded-xl border text-left shrink-0 transition-all cursor-pointer flex items-center gap-2.5 ${
                          isSelected
                            ? isDark
                              ? "bg-slate-700 text-white border-slate-600 shadow-xs"
                              : "bg-slate-800 text-white border-slate-700 shadow-xs"
                            : isDark
                            ? "bg-[#0b172d] border-slate-800 text-slate-300 hover:bg-slate-800/60"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg text-xs ${
                          isSelected ? "bg-white/20 text-white" : "bg-slate-800 text-slate-300"
                        }`}>
                          {p.isPool ? "🌐" : <Building2 className="w-3.5 h-3.5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black truncate max-w-[150px]">
                            {p.name}
                          </p>
                          <span className={`text-[10px] font-mono block ${
                            isSelected ? "text-indigo-100" : "text-slate-400"
                          }`}>
                            {p.code} · {p.staffCount} Staff
                          </span>
                        </div>
                        {isSelected && (
                          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse ml-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── SELECTED PROJECT STAFF SHOWCASE ── */}
              {currentUserProject && (
                <div className={`p-6 rounded-3xl border space-y-6 ${
                  isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-md"
                }`}>

                  {/* Hero Header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-start gap-3.5">
                      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 text-indigo-400 border border-indigo-500/30 shadow-xs">
                        {currentUserProject.isPool ? (
                          <span className="text-2xl">🌐</span>
                        ) : (
                          <Building2 className="w-7 h-7" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {currentUserProject.name}
                          </h2>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            {currentUserProject.code}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                            {currentUserProject.staffCount} Key Staff Members
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Role allocations, supervisors, engineers, and administrative managers on this site.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                      <button
                        type="button"
                        onClick={handleUserShiftPrev}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-600 hover:text-white transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleUserShiftNext}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-600 hover:text-white transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <Link
                        to="/hr/assignments"
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs transition-colors"
                      >
                        Assign Personnel →
                      </Link>
                    </div>
                  </div>

                  {/* Role Breakdown on this Project */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        Operational Roles on this Site (Click role badge to see who holds this role):
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {currentUserProject.byRole.length} Distinct Roles
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {currentUserProject.byRole.map((r) => (
                        <button
                          key={r.roleInProject}
                          type="button"
                          onClick={() => openDrillDown({
                            title: `${currentUserProject.name} — ${r.roleInProject}`,
                            subtitle: `Personnel assigned as ${r.roleInProject} on ${currentUserProject.name}`,
                            badgeText: `${r.count} ${r.roleInProject}`,
                            badgeColor: "indigo",
                            type: "users",
                            items: r.users || [],
                          })}
                          className="px-3 py-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold transition-all cursor-pointer flex items-center gap-2 group"
                        >
                          <span>{r.roleInProject}:</span>
                          <strong className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-black group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                            {r.count}
                          </strong>
                          <span className="text-[10px] text-slate-400 group-hover:text-indigo-300 transition-colors">See Who →</span>
                        </button>
                      ))}
                      {currentUserProject.byRole.length === 0 && (
                        <p className="text-xs text-slate-400 italic">No staff assigned to this project yet</p>
                      )}
                    </div>
                  </div>

                  {/* Assigned Staff Cards Grid */}
                  <div className="space-y-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                      Assigned Personnel Profiles:
                    </span>

                    {currentUserProject.staff.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {currentUserProject.staff.map((s) => {
                          const meta = getRoleMeta(s.roleName);
                          return (
                            <div
                              key={s.id}
                              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                                isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {s.profilePhotoUrl ? (
                                  <img
                                    src={s.profilePhotoUrl}
                                    alt={s.fullName}
                                    className="w-9 h-9 rounded-xl object-cover ring-1 ring-indigo-500/20 shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                                    {s.fullName?.charAt(0) || "U"}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.fullName}</p>
                                  <span className="text-[10px] text-slate-400 font-mono block truncate">{s.email}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${meta.bg}`}>
                                  {s.roleInProject || s.roleLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setInspectUser(s)}
                                  className="p-1 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer"
                                  title="Inspect Staff Profile"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic py-6 text-center">
                        No administrative personnel assigned to this project yet
                      </p>
                    )}
                  </div>

                </div>
              )}

            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              SUB-VIEW B: ALL SYSTEM USERS DIRECTORY TABLE
          ══════════════════════════════════════════════════════════════ */}
          {userViewMode === "allDirectory" && (
            <div className="space-y-4">
              {/* Filter Controls & Search */}
              <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
                isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
              }`}>
                <div className="flex flex-1 flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search staff name, email, phone, role, project..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                      }`}
                    />
                  </div>

                  <div className={`p-1 rounded-xl border flex items-center gap-1 shrink-0 ${
                    isDark ? "bg-slate-800/80 border-slate-700" : "bg-slate-100 border-slate-200"
                  }`}>
                    {[
                      { id: "all", label: "All" },
                      { id: "assigned", label: "Assigned" },
                      { id: "available", label: "Available" },
                      { id: "inactive", label: "Inactive" },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setUserStatusFilter(st.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          userStatusFilter === st.id
                            ? "bg-indigo-600 text-white shadow-2xs"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                  >
                    <option value="ALL">All System Roles</option>
                    {systemUsersByRole.map((r) => (
                      <option key={r.role} value={r.role}>
                        {r.roleLabel} ({r.totalCount})
                      </option>
                    ))}
                  </select>

                  <select
                    value={userProjectFilter}
                    onChange={(e) => setUserProjectFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                  >
                    <option value="ALL">All Project Sites</option>
                    <option value="UNASSIGNED">Unassigned Staff Only</option>
                    {projectsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {(userStatusFilter !== "all" || userRoleFilter !== "ALL" || userProjectFilter !== "ALL" || userSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserStatusFilter("all");
                      setUserRoleFilter("ALL");
                      setUserProjectFilter("ALL");
                      setUserSearch("");
                    }}
                    className="flex items-center gap-1 text-xs text-rose-500 hover:text-rose-400 font-bold px-3 py-2 rounded-xl border border-rose-500/20 bg-rose-500/10 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reset Filters</span>
                  </button>
                )}
              </div>

              {/* Table */}
              <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                        isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                      }`}>
                        <th className="py-3 px-4">Staff Member</th>
                        <th className="py-3 px-3">System Role</th>
                        <th className="py-3 px-3">Position &amp; Department</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-4">Project Responsibilities</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="py-16 text-center text-slate-400">
                            <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <span className="text-xs font-semibold">Loading system personnel...</span>
                          </td>
                        </tr>
                      ) : filteredSystemUsers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-16 text-center text-slate-400">
                            <Users className="w-10 h-10 mx-auto mb-2 opacity-30 text-indigo-500" />
                            <p className="text-sm font-bold text-slate-300">No personnel match your current selection</p>
                            <p className="text-xs text-slate-500 mt-1">Try resetting filters or search criteria.</p>
                          </td>
                        </tr>
                      ) : (
                        filteredSystemUsers.map((u) => {
                          const meta = getRoleMeta(u.roleName);
                          return (
                            <tr key={u.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3">
                                  {u.profilePhotoUrl ? (
                                    <img
                                      src={u.profilePhotoUrl}
                                      alt={u.fullName}
                                      className="w-9 h-9 rounded-xl object-cover ring-2 ring-indigo-500/20 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                                      {u.fullName?.charAt(0) || "U"}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[170px]">
                                      {u.fullName}
                                    </p>
                                    <p className="text-[11px] font-mono text-slate-400">
                                      {u.email} · {u.phone}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold border ${meta.bg}`}>
                                  <span>{meta.icon}</span>
                                  <span>{u.roleLabel}</span>
                                </span>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
                                  {u.jobPosition}
                                </span>
                                <span className="text-[10px] text-slate-400 font-medium">
                                  {u.department}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center whitespace-nowrap">
                                {u.availabilityStatus === "ASSIGNED" && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                    Active On Sites
                                  </span>
                                )}
                                {u.availabilityStatus === "AVAILABLE" && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                    Available
                                  </span>
                                )}
                                {u.availabilityStatus === "INACTIVE" && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                    Account Inactive
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-4">
                                {u.assignedProjects && u.assignedProjects.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5 max-w-sm">
                                    {u.assignedProjects.map((p) => (
                                      <span
                                        key={p.id}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                          isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-slate-100 border-slate-200 text-slate-800"
                                        }`}
                                      >
                                        <Building2 className="w-3 h-3 text-blue-500 shrink-0" />
                                        <span className="truncate max-w-[120px]">{p.projectName}</span>
                                        <span className="text-[9px] text-blue-400">({p.roleInProject})</span>
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">
                                    No site projects assigned · Available for appointment
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Link
                                    to="/hr/assignments"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs transition-colors"
                                  >
                                    <span>Assign</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => setInspectUser(u)}
                                    className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                      isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                    }`}
                                    title="Inspect Staff Details"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className={`p-3.5 border-t text-xs flex items-center justify-between ${
                  isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-600"
                }`}>
                  <span>
                    Showing <strong className="text-slate-900 dark:text-white">{filteredSystemUsers.length}</strong> of {systemUserCounts.total} personnel entries
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {systemUserCounts.assigned} Assigned on sites · {systemUserCounts.available} Available for appointment
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          DRILL-DOWN MODAL: "SEE DETAILS OF WHO ARE THESE"
      ══════════════════════════════════════════════════════════════ */}
      {drillDownModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className={`w-full max-w-3xl rounded-3xl border shadow-2xl flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
          }`}>
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    {drillDownModal.title}
                  </h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    drillDownModal.badgeColor === "indigo"
                      ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                      : drillDownModal.badgeColor === "cyan"
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                      : drillDownModal.badgeColor === "amber"
                      ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                      : drillDownModal.badgeColor === "violet"
                      ? "bg-violet-500/10 text-violet-400 border border-violet-500/20"
                      : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                  }`}>
                    {drillDownModal.badgeText}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {drillDownModal.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDrillDownModal((prev) => ({ ...prev, isOpen: false }))}
                className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Search & Sub-Filter Bar */}
            <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter personnel in this list by name, code, phone..."
                  value={drillDownSearch}
                  onChange={(e) => setDrillDownSearch(e.target.value)}
                  className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
              </div>

              {drillDownModal.type === "workers" && (
                <div className={`p-1 rounded-xl border flex items-center gap-1 shrink-0 ${
                  isDark ? "bg-slate-800 border-slate-700" : "bg-slate-100 border-slate-200"
                }`}>
                  {["ALL", "PERMANENT", "CONTRACT", "DAILY"].map((et) => (
                    <button
                      key={et}
                      type="button"
                      onClick={() => setDrillDownEmpFilter(et)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        drillDownEmpFilter === et
                          ? "bg-indigo-600 text-white shadow-2xs"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {et === "ALL" ? "All Types" : et === "PERMANENT" ? "Permanent" : et === "CONTRACT" ? "Contract" : "Daily"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Body List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 [scrollbar-width:none]">
              {filteredDrillDownItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <p className="text-sm font-semibold">No personnel match your search</p>
                </div>
              ) : (
                filteredDrillDownItems.map((item, idx) => {
                  if (drillDownModal.type === "workers") {
                    const empTypeMeta = getEmpTypeBadge(item.employmentType);
                    return (
                      <div
                        key={item.id || idx}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                          isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                            {item.fullName?.charAt(0) || "W"}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {item.fullName}
                            </p>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {item.employeeCode} · {item.phone || "No Phone"}
                            </span>
                            {item.assignedProject && (
                              <span className="block text-[10px] text-indigo-400 font-semibold mt-0.5 truncate">
                                🏗️ {item.assignedProject.projectName}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-500">
                            {formatTradeName(item.trade)}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${empTypeMeta.bg}`}>
                            {empTypeMeta.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {currencySymbol} {item.dailyRate || 400}/d
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDrillDownModal((prev) => ({ ...prev, isOpen: false }));
                              setInspectWorker(item);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title="Inspect Worker Profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  }

                  // System Users in Drill Down
                  const meta = getRoleMeta(item.roleName);
                  return (
                    <div
                      key={item.id || idx}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.profilePhotoUrl ? (
                          <img
                            src={item.profilePhotoUrl}
                            alt={item.fullName}
                            className="w-9 h-9 rounded-xl object-cover ring-1 ring-indigo-500/20 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                            {item.fullName?.charAt(0) || "U"}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {item.fullName}
                          </p>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {item.email} · {item.phone || "—"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${meta.bg}`}>
                          {item.roleInProject || item.roleLabel || meta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setDrillDownModal((prev) => ({ ...prev, isOpen: false }));
                            setInspectUser(item);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                          title="Inspect Staff Profile"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400">
                Showing <strong>{filteredDrillDownItems.length}</strong> of {drillDownModal.items.length} personnel records
              </span>
              <button
                type="button"
                onClick={() => setDrillDownModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          INSPECT MODAL: WORKER DETAILS
      ══════════════════════════════════════════════════════════════ */}
      {inspectWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white font-black text-sm flex items-center justify-center shadow-md">
                  {inspectWorker.fullName?.charAt(0) || "W"}
                </div>
                <div>
                  <h3 className="font-bold text-base">{inspectWorker.fullName}</h3>
                  <p className="text-xs text-slate-400 font-mono">{inspectWorker.employeeCode} · {formatTradeName(inspectWorker.trade)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectWorker(null)}
                className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Contact Phone</span>
                <span className="font-bold mt-0.5 block">{inspectWorker.phone || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Classification</span>
                <span className="font-bold mt-0.5 block">{getEmpTypeBadge(inspectWorker.employmentType).label}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Daily Wage Rate</span>
                <span className="font-bold mt-0.5 block font-mono">{currencySymbol} {inspectWorker.dailyRate} / day</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Work Team</span>
                <span className="font-bold mt-0.5 block">{inspectWorker.workTeam || "Main Team"}</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">Current Assignment Status</span>
              {inspectWorker.assignedProject ? (
                <div className="text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">{inspectWorker.assignedProject.projectName}</p>
                  <p className="text-slate-400 text-[11px] font-mono mt-0.5">
                    Code: {inspectWorker.assignedProject.projectCode} · Location: {inspectWorker.assignedProject.location}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-cyan-400 font-bold">
                  ✓ Available in Talent Pool for Site Assignment
                </p>
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectWorker(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
              <Link
                to={`/hr/assignments?workerId=${inspectWorker.id}`}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition-colors"
              >
                Go to Assignments →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          INSPECT MODAL: SYSTEM USER DETAILS
      ══════════════════════════════════════════════════════════════ */}
      {inspectUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-3">
                {inspectUser.profilePhotoUrl ? (
                  <img
                    src={inspectUser.profilePhotoUrl}
                    alt={inspectUser.fullName}
                    className="w-10 h-10 rounded-2xl object-cover ring-2 ring-indigo-500/20"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white font-black text-sm flex items-center justify-center shadow-md">
                    {inspectUser.fullName?.charAt(0) || "U"}
                  </div>
                )}
                <div>
                  <h3 className="font-bold text-base">{inspectUser.fullName}</h3>
                  <p className="text-xs text-slate-400 font-mono">{inspectUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectUser(null)}
                className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">System Role</span>
                <span className="font-bold mt-0.5 block">{inspectUser.roleLabel}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Contact Phone</span>
                <span className="font-bold mt-0.5 block">{inspectUser.phone || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Job Position</span>
                <span className="font-bold mt-0.5 block">{inspectUser.jobPosition}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Department</span>
                <span className="font-bold mt-0.5 block">{inspectUser.department}</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1.5">Project Allocations</span>
              {inspectUser.assignedProjects && inspectUser.assignedProjects.length > 0 ? (
                <div className="space-y-1.5">
                  {inspectUser.assignedProjects.map((p) => (
                    <div key={p.id} className="text-xs flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{p.projectName}</span>
                      <span className="text-indigo-400 font-semibold text-[11px]">{p.roleInProject}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No current site project allocations. Available for appointment.</p>
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
              <Link
                to="/hr/assignments"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition-colors"
              >
                Manage Staff Assignment →
              </Link>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
