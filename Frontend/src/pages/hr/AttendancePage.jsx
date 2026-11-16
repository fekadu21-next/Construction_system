import { useState, useEffect, useMemo, useCallback } from "react";
import { hrApi } from "../../services/hr/hrApi.js";
import { usersApi } from "../../services/general-manager/usersApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useHRSettings, formatDateForDisplay, toEthiopianDate, fromEthiopianDate, ETHIOPIAN_MONTHS } from "../../contexts/HRSettingsContext.jsx";
import {
  CalendarCheck, Clock, Calendar, Users, Building2, MapPin,
  User, Search, Filter, Eye, X, CheckCircle2, AlertCircle,
  Briefcase, HardHat, Phone, ChevronRight, Layers, FileText,
  ArrowRight, ShieldCheck, UserCheck, Check
} from "lucide-react";

/* ══════════════════════════════════════════════════════════════════
   CONSTANTS & STATUS DEFINITIONS
══════════════════════════════════════════════════════════════════ */

const ATTENDANCE_STATUS_META = {
  PRESENT: {
    label: "Present",
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    dot: "bg-emerald-500",
  },
  LATE: {
    label: "Late Arrival",
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    dot: "bg-amber-500",
  },
  HALF_DAY: {
    label: "Half Day (4 hrs)",
    color: "text-purple-500",
    bg: "bg-purple-500/10",
    border: "border-purple-500/20",
    dot: "bg-purple-500",
  },
  ABSENT: {
    label: "Absent",
    color: "text-rose-500",
    bg: "bg-rose-500/10",
    border: "border-rose-500/20",
    dot: "bg-rose-500",
  },
  ON_LEAVE: {
    label: "On Leave",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
    dot: "bg-blue-500",
  },
  HOLIDAY: {
    label: "Public Holiday",
    color: "text-cyan-500",
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/20",
    dot: "bg-cyan-500",
  },
  REST_DAY: {
    label: "Rest Day / Sunday",
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    border: "border-slate-500/20",
    dot: "bg-slate-400",
  },
};

const getStatusMeta = (status) => {
  const norm = (status || "").toUpperCase();
  return ATTENDANCE_STATUS_META[norm] || ATTENDANCE_STATUS_META.PRESENT;
};

export default function AttendancePage() {
  const { isDark } = useTheme();
  const { settings } = useHRSettings();
  const calSys = settings?.calendarSystem || "gregorian";

  // Helper: format a date string for display using the active calendar system
  const fmtDate = useCallback((dateStr) => formatDateForDisplay(dateStr, calSys), [calSys]);

  // Active Section: "today" (Today's Site Attendance) | "history" (Attendance History)
  const [activeTab, setActiveTab] = useState("today");

  // Shared Reference Data
  const [projects, setProjects] = useState([]);
  const [supervisors, setSupervisors] = useState([]);

  // ── SECTION 1: TODAY'S ATTENDANCE STATE ──
  const [todayDate, setTodayDate] = useState(new Date().toISOString().split("T")[0]);
  const [todayProjectFilter, setTodayProjectFilter] = useState("all");
  const [todaySupervisorFilter, setTodaySupervisorFilter] = useState("all");
  const [todayStatusFilter, setTodayStatusFilter] = useState("all");
  const [todaySearch, setTodaySearch] = useState("");
  const [todayRoster, setTodayRoster] = useState([]);
  const [todaySummary, setTodaySummary] = useState(null);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState("");

  // ── SECTION 2: ATTENDANCE HISTORY STATE ──
  const [historyPreset, setHistoryPreset] = useState("today"); // "today" | "yesterday" | "7days" | "30days" | "custom"
  const [historyStartDate, setHistoryStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [historyEndDate, setHistoryEndDate] = useState(new Date().toISOString().split("T")[0]);
  const [historyProjectFilter, setHistoryProjectFilter] = useState("all");
  const [historySupervisorFilter, setHistorySupervisorFilter] = useState("all");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");
  const [historySearch, setHistorySearch] = useState("");
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  // Detail Modal
  const [inspectRecord, setInspectRecord] = useState(null);

  /* ─────────────────────────────────────────────────────────────
     DATA LOADERS
  ───────────────────────────────────────────────────────────── */
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const [projRes, supRes] = await Promise.all([
        hrApi.getProjects(),
        usersApi.getSupervisors(),
      ]);
      if (projRes.success && projRes.data) {
        setProjects(Array.isArray(projRes.data) ? projRes.data : (projRes.data.projects || []));
      }
      if (supRes && supRes.success && Array.isArray(supRes.data)) {
        setSupervisors((prev) => {
          const map = new Map();
          (prev || []).forEach((s) => map.set(s.id, s));
          supRes.data.forEach((s) => {
            if (!map.has(s.id)) {
              map.set(s.id, {
                id: s.id,
                fullName: s.fullName,
                email: s.email,
                phone: s.phone,
                projectId: null,
                projectName: "Site Supervisor",
                label: `${s.fullName} (Supervisor)`,
              });
            }
          });
          return Array.from(map.values());
        });
      }
    } catch {
      console.warn("Could not load initial projects or supervisors");
    }
  };

  // Load Today's Attendance
  const fetchTodayAttendance = useCallback(async () => {
    setTodayLoading(true);
    setTodayError("");
    try {
      const res = await hrApi.getAttendance({
        date: todayDate,
        projectId: todayProjectFilter,
      });

      if (res.success && res.data) {
        setTodayRoster(res.data.roster || []);
        setTodaySummary(res.data.summary || null);
        if (res.data.supervisors && Array.isArray(res.data.supervisors)) {
          setSupervisors((prev) => {
            const map = new Map();
            (prev || []).forEach((s) => map.set(s.id, s));
            res.data.supervisors.forEach((s) => map.set(s.id, s));
            return Array.from(map.values());
          });
        }
      } else {
        setTodayError(res.error || "Failed to load today's attendance roster");
      }
    } catch {
      setTodayError("Failed to load today's site attendance records");
    } finally {
      setTodayLoading(false);
    }
  }, [todayDate, todayProjectFilter]);

  useEffect(() => {
    if (activeTab === "today") {
      fetchTodayAttendance();
    }
  }, [activeTab, fetchTodayAttendance]);

  // Load Attendance History
  const fetchHistory = useCallback(async (page = 1) => {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const res = await hrApi.getAttendanceHistory({
        page,
        limit: 20,
        search: historySearch,
        projectId: historyProjectFilter,
        supervisorId: historySupervisorFilter,
        status: historyStatusFilter,
        startDate: historyStartDate,
        endDate: historyEndDate,
        sortBy: "date",
        sortOrder: "desc",
      });

      if (res.success && res.data) {
        setHistoryRecords(res.data.records || []);
        if (res.data.supervisors && Array.isArray(res.data.supervisors)) {
          setSupervisors((prev) => {
            const map = new Map();
            (prev || []).forEach((s) => map.set(s.id, s));
            res.data.supervisors.forEach((s) => map.set(s.id, s));
            return Array.from(map.values());
          });
        }
        if (res.data.pagination) {
          setHistoryPagination({
            page: res.data.pagination.page,
            limit: res.data.pagination.limit,
            total: res.data.pagination.total,
            totalPages: res.data.pagination.totalPages,
          });
        }
      } else {
        setHistoryError(res.error || "Failed to load attendance history");
      }
    } catch {
      setHistoryError("Failed to fetch historical attendance logs");
    } finally {
      setHistoryLoading(false);
    }
  }, [
    historySearch,
    historyProjectFilter,
    historySupervisorFilter,
    historyStatusFilter,
    historyStartDate,
    historyEndDate,
  ]);

  useEffect(() => {
    if (activeTab === "history") {
      fetchHistory(historyPagination.page);
    }
  }, [activeTab, historyPagination.page, fetchHistory]);

  // Preset Date Switcher for History
  const handlePresetChange = (preset) => {
    setHistoryPreset(preset);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (preset === "today") {
      setHistoryStartDate(todayStr);
      setHistoryEndDate(todayStr);
    } else if (preset === "yesterday") {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yStr = y.toISOString().split("T")[0];
      setHistoryStartDate(yStr);
      setHistoryEndDate(yStr);
    } else if (preset === "7days") {
      const d7 = new Date(today);
      d7.setDate(d7.getDate() - 6);
      setHistoryStartDate(d7.toISOString().split("T")[0]);
      setHistoryEndDate(todayStr);
    } else if (preset === "30days") {
      const d30 = new Date(today);
      d30.setDate(d30.getDate() - 29);
      setHistoryStartDate(d30.toISOString().split("T")[0]);
      setHistoryEndDate(todayStr);
    }
    setHistoryPagination((prev) => ({ ...prev, page: 1 }));
  };

  // Strictly exclude 7 system administrative roles from physical workforce attendance
  const SYSTEM_USER_ROLES = useMemo(() => [
    "GENERAL_MANAGER",
    "PROJECT_MANAGER",
    "HR_MANAGER",
    "SITE_ENGINEER",
    "ACCOUNTANT",
    "PROCUREMENT_OFFICER",
    "SUPERVISOR",
    "SUPERVISER",
  ], []);

  // Combined Supervisors list from both roster and database
  const allAvailableSupervisors = useMemo(() => {
    const map = new Map();
    supervisors.forEach((s) => {
      if (s.id) {
        const existing = map.get(s.id);
        const pIds = Array.from(new Set([
          ...(existing?.projectIds || []),
          ...(s.projectIds || []),
          ...(existing?.projectId ? [existing.projectId] : []),
          ...(s.projectId ? [s.projectId] : []),
        ])).filter(Boolean);

        const projectName = s.projectName && s.projectName !== "Site Supervisor" && s.projectName !== "General / Site"
          ? s.projectName
          : existing?.projectName || s.projectName || "All Sites";

        map.set(s.id, {
          ...existing,
          ...s,
          projectIds: pIds,
          projectId: s.projectId || existing?.projectId || (pIds[0] || null),
          projectName,
          label: `${projectName} — ${s.fullName}`,
        });
      }
    });

    // Add any recordedBy from today's roster
    todayRoster.forEach((r) => {
      const sId = r.supervisorId || r.recordedById || r.recordedBy?.id;
      if (sId) {
        const existing = map.get(sId);
        const pIds = Array.from(new Set([
          ...(existing?.projectIds || []),
          ...(r.projectId ? [r.projectId] : []),
        ])).filter(Boolean);

        const sName = r.supervisorName || r.recordedBy?.fullName || existing?.fullName || "Site Supervisor";
        const pName = existing?.projectName || r.projectName || "Site";

        map.set(sId, {
          ...existing,
          id: sId,
          fullName: sName,
          projectIds: pIds,
          projectId: existing?.projectId || r.projectId || null,
          projectName: pName,
          label: `${pName} — ${sName}`,
        });
      }
    });

    // Add any recordedBy from history records
    historyRecords.forEach((r) => {
      const sId = r.supervisorId || r.recordedById || r.recordedBy?.id;
      if (sId) {
        const existing = map.get(sId);
        const pIds = Array.from(new Set([
          ...(existing?.projectIds || []),
          ...(r.projectId ? [r.projectId] : []),
        ])).filter(Boolean);

        const sName = r.supervisorName || r.recordedBy?.fullName || existing?.fullName || "Site Supervisor";
        const pName = existing?.projectName || r.projectName || r.project?.projectName || "Site";

        map.set(sId, {
          ...existing,
          id: sId,
          fullName: sName,
          projectIds: pIds,
          projectId: existing?.projectId || r.projectId || null,
          projectName: pName,
          label: `${pName} — ${sName}`,
        });
      }
    });

    return Array.from(map.values());
  }, [supervisors, todayRoster, historyRecords]);

  /* ─────────────────────────────────────────────────────────────
     FILTERING TODAY'S ROSTER (In-Memory for Supervisor, Project, Status, Search)
  ───────────────────────────────────────────────────────────── */
  const filteredTodayRoster = useMemo(() => {
    return todayRoster.filter((row) => {
      // Exclude any staff members whose trade is an administrative system role
      const tr = (row.trade || row.employee?.trade || "").toUpperCase();
      if (SYSTEM_USER_ROLES.includes(tr)) return false;

      // 1. Supervisor filter (per-site supervisor filtering)
      if (todaySupervisorFilter !== "all") {
        const supObj = allAvailableSupervisors.find((s) => s.id === todaySupervisorFilter);
        const rowSupId = row.supervisorId || row.recordedById || row.recordedBy?.id;

        const matchesSupId = rowSupId && rowSupId === todaySupervisorFilter;
        const matchesProject = supObj && (
          (supObj.projectId && row.projectId === supObj.projectId) ||
          (Array.isArray(supObj.projectIds) && supObj.projectIds.includes(row.projectId))
        );
        const matchesName = supObj && row.supervisorName && (
          row.supervisorName.toLowerCase().includes(supObj.fullName.toLowerCase()) ||
          supObj.fullName.toLowerCase().includes(row.supervisorName.toLowerCase())
        );

        if (!matchesSupId && !matchesProject && !matchesName) {
          return false;
        }
      }

      // 2. Project Site filter
      if (todayProjectFilter !== "all") {
        if (row.projectId !== todayProjectFilter) return false;
      }

      // 3. Status filter
      if (todayStatusFilter !== "all") {
        if ((row.status || "").toUpperCase() !== todayStatusFilter.toUpperCase()) return false;
      }

      // 4. Search query
      if (todaySearch.trim()) {
        const q = todaySearch.toLowerCase();
        const matchesName = row.fullName?.toLowerCase().includes(q);
        const matchesCode = row.employeeCode?.toLowerCase().includes(q);
        const matchesTrade = row.trade?.toLowerCase().includes(q);
        const matchesPhone = row.employee?.phone?.includes(q);
        const matchesSupervisor = row.supervisorName?.toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesTrade && !matchesPhone && !matchesSupervisor) {
          return false;
        }
      }
      return true;
    });
  }, [todayRoster, todaySupervisorFilter, todayProjectFilter, todayStatusFilter, todaySearch, allAvailableSupervisors, SYSTEM_USER_ROLES]);

  // Dynamically calculated metrics matching the active filtered roster
  const activeTodaySummary = useMemo(() => {
    const list = filteredTodayRoster;
    const totalWorkers = list.length;
    const presentCount = list.filter((r) => r.status === "PRESENT").length;
    const lateCount = list.filter((r) => r.status === "LATE").length;
    const halfDayCount = list.filter((r) => r.status === "HALF_DAY").length;
    const absentCount = list.filter((r) => r.status === "ABSENT").length;
    const onLeaveCount = list.filter((r) => r.status === "ON_LEAVE").length;
    const totalOvertime = list.reduce((sum, r) => sum + (Number(r.overtimeHours) || 0), 0);
    const totalWorkHours = list.reduce((sum, r) => sum + (Number(r.workHours) || 0), 0);
    return {
      totalWorkers,
      presentCount,
      lateCount,
      halfDayCount,
      absentCount,
      onLeaveCount,
      totalOvertime: Math.round(totalOvertime * 10) / 10,
      totalWorkHours: Math.round(totalWorkHours * 10) / 10,
    };
  }, [filteredTodayRoster]);

  return (
    <div className="w-full space-y-6">

      {/* ── Section Switcher ── */}
      <div className="w-full flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className={`p-1 rounded-xl border flex items-center gap-1 ${
          isDark ? "bg-[#0a1628] border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}>
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "today"
                ? "bg-[#2563eb] text-white shadow-md shadow-blue-600/25 font-bold"
                : (isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900")
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Today</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
              activeTab === "today"
                ? "bg-white/20 text-white"
                : (isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600")
            }`}>
              {todayRoster.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "history"
                ? "bg-[#2daebf] text-white shadow-md shadow-cyan-600/25 font-bold"
                : (isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900")
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          SECTION 1: TODAY'S SITE ATTENDANCE
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === "today" && (
        <div className="space-y-5">
          {/* Summary Stat Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Total */}
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Workforce</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{activeTodaySummary.totalWorkers}</p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Scheduled for site</span>
            </div>

            {/* Present */}
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 block">Present On-Site</span>
              <p className="text-2xl font-black text-emerald-500 mt-1">{activeTodaySummary.presentCount}</p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Full 8.0 hr shift</span>
            </div>

            {/* Late */}
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 block">Late Arrivals</span>
              <p className="text-2xl font-black text-amber-500 mt-1">{activeTodaySummary.lateCount}</p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Recorded after 08:00</span>
            </div>

            {/* Half Day */}
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-500 block">Half Day</span>
              <p className="text-2xl font-black text-purple-500 mt-1">{activeTodaySummary.halfDayCount}</p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">4.0 work hours</span>
            </div>

            {/* Absent */}
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 block">Absent</span>
              <p className="text-2xl font-black text-rose-500 mt-1">{activeTodaySummary.absentCount}</p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Unreported absence</span>
            </div>

            {/* Total Hours */}
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 block">Total Hours</span>
              <p className="text-2xl font-black text-blue-500 mt-1">{activeTodaySummary.totalWorkHours} hrs</p>
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                {activeTodaySummary.totalOvertime ? `+${activeTodaySummary.totalOvertime}h Overtime` : "Standard shift"}
              </span>
            </div>
          </div>

          {/* Supervisor Filter Bar (Non-dropdown Pill Selector) */}
          <div className={`p-3.5 rounded-2xl border ${isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5 px-1">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg ${isDark ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"}`}>
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Filter by Site Supervisor
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2 hidden sm:inline">
                    Select a site supervisor to isolate their recorded worker attendance
                  </span>
                </div>
              </div>

              {todaySupervisorFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setTodaySupervisorFilter("all")}
                  className="text-[11px] font-bold text-blue-500 hover:text-blue-400 flex items-center gap-1 self-start sm:self-auto px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20"
                >
                  <X className="w-3 h-3" />
                  <span>Clear Supervisor Filter</span>
                </button>
              )}
            </div>

            {/* Horizontal Scrollable Supervisor Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {/* All Supervisors Chip */}
              <button
                type="button"
                onClick={() => setTodaySupervisorFilter("all")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  todaySupervisorFilter === "all"
                    ? "bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/30"
                    : isDark
                      ? "bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700/80"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>All Site Supervisors</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  todaySupervisorFilter === "all" ? "bg-white/20 text-white" : isDark ? "bg-slate-700 text-slate-300" : "bg-slate-200 text-slate-700"
                }`}>
                  {allAvailableSupervisors.length}
                </span>
              </button>

              {/* Individual Supervisor Chips */}
              {allAvailableSupervisors.map((sup) => {
                const isSelected = todaySupervisorFilter === sup.id;
                const initials = (sup.fullName || "S")
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();

                return (
                  <button
                    key={`${sup.id}_${sup.projectId || "all"}`}
                    type="button"
                    onClick={() => setTodaySupervisorFilter(isSelected ? "all" : sup.id)}
                    className={`group flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                      isSelected
                        ? "bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/30"
                        : isDark
                          ? "bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 hover:border-blue-500/50"
                          : "bg-slate-50 hover:bg-white text-slate-700 border border-slate-200 hover:border-blue-400 shadow-2xs"
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                      isSelected
                        ? "bg-white text-blue-600 shadow-2xs"
                        : isDark
                          ? "bg-slate-700 text-slate-300 group-hover:bg-blue-600 group-hover:text-white"
                          : "bg-slate-200 text-slate-700 group-hover:bg-blue-50 group-hover:text-blue-600"
                    }`}>
                      {initials}
                    </div>

                    <div className="flex flex-col text-left leading-tight">
                      <span className={`text-[10px] font-medium truncate max-w-[150px] ${
                        isSelected ? "text-blue-100" : "text-slate-400 dark:text-slate-400"
                      }`}>
                        📍 {sup.projectName || "Site"}
                      </span>
                      <span className="text-xs font-bold whitespace-nowrap">
                        {sup.fullName}
                      </span>
                    </div>

                    {isSelected && (
                      <Check className="w-3.5 h-3.5 ml-0.5 text-white shrink-0" />
                    )}
                  </button>
                );
              })}

              {allAvailableSupervisors.length === 0 && (
                <span className="text-xs text-slate-400 italic px-2 py-1">
                  No site supervisors recorded
                </span>
              )}
            </div>
          </div>

          {/* Controls & Shift Filter Bar */}
          <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}>
            <div className="flex flex-1 flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search worker name, code, trade, supervisor..."
                  value={todaySearch}
                  onChange={(e) => setTodaySearch(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                />
              </div>

              {/* Project Site Filter */}
              <select
                value={todayProjectFilter}
                onChange={(e) => setTodayProjectFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="all">All Project Sites ({projects.length})</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={todayStatusFilter}
                onChange={(e) => setTodayStatusFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="all">All Attendance Statuses</option>
                <option value="PRESENT">Present</option>
                <option value="LATE">Late Arrival</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="HOLIDAY">Public Holiday</option>
                <option value="REST_DAY">Rest Day</option>
              </select>

              {/* Date Filter — with Ethiopian display */}
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={todayDate}
                  onChange={(e) => setTodayDate(e.target.value)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                />
                {calSys === "ethiopian" && (
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${
                    isDark ? "bg-purple-500/10 border-purple-500/20 text-purple-400" : "bg-purple-50 border-purple-200 text-purple-600"
                  }`}>
                    {fmtDate(todayDate)}
                  </span>
                )}
              </div>
            </div>

            {/* Clear Filters Button */}
            {(todayProjectFilter !== "all" || todaySupervisorFilter !== "all" || todayStatusFilter !== "all" || todaySearch) && (
              <button
                type="button"
                onClick={() => {
                  setTodayProjectFilter("all");
                  setTodaySupervisorFilter("all");
                  setTodayStatusFilter("all");
                  setTodaySearch("");
                }}
                className="flex items-center gap-1 text-xs text-blue-500 hover:text-blue-400 font-bold px-3 py-2 rounded-xl border border-blue-500/20 bg-blue-500/10 shrink-0 self-start sm:self-auto"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {/* Today's Attendance Table (Strictly Read-Only HR Auditing) */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                  }`}>
                    <th className="py-3 px-4">Worker &amp; Identification</th>
                    <th className="py-3 px-4">Project Site</th>
                    <th className="py-3 px-4">Recorded By (Supervisor)</th>
                    <th className="py-3 px-3 text-center">Check-In / Out</th>
                    <th className="py-3 px-3 text-center">Work Hours</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                  {todayLoading ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <span className="text-xs font-semibold">Loading site attendance roster...</span>
                      </td>
                    </tr>
                  ) : filteredTodayRoster.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        <CalendarCheck className="w-10 h-10 mx-auto mb-2 opacity-30 text-blue-500" />
                        <p className="text-sm font-bold text-slate-300">No attendance entries recorded for this selection</p>
                        <p className="text-xs text-slate-500 mt-1">Adjust site filters, supervisor selection, or choose another date.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredTodayRoster.map((row) => {
                      const sm = getStatusMeta(row.status);
                      return (
                        <tr key={row.employeeId || row.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                          {/* Worker */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                                {row.fullName?.charAt(0) || "W"}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[160px]">{row.fullName}</p>
                                <p className="text-[11px] font-mono text-slate-400">
                                  {row.employeeCode || "—"} • {row.trade?.replace(/_/g, " ")}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Project Site */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                              <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                                {row.projectName || "Unassigned Site"}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                              {row.projectCode || "No Code"} · {row.workTeam || "Main Team"}
                            </span>
                          </td>

                          {/* Recorded By (Site Supervisor) */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                                {row.supervisorName || "Site Supervisor"}
                              </span>
                            </div>
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 inline-block mt-0.5">
                              Site Supervisor
                            </span>
                          </td>

                          {/* Times */}
                          <td className="py-3 px-3 text-center font-mono text-xs text-slate-400">
                            {row.checkInTime && row.checkOutTime ? (
                              <span>{row.checkInTime} – {row.checkOutTime}</span>
                            ) : row.checkInTime ? (
                              <span>In: {row.checkInTime}</span>
                            ) : (
                              <span>—</span>
                            )}
                          </td>

                          {/* Work Hours & Overtime */}
                          <td className="py-3 px-3 text-center">
                            <span className="font-bold text-xs text-slate-900 dark:text-white">
                              {row.workHours !== null && row.workHours !== undefined ? Number(row.workHours) : 8} hrs
                            </span>
                            {Number(row.overtimeHours) > 0 && (
                              <span className="block text-[10px] font-bold text-amber-500">
                                +{Number(row.overtimeHours)}h OT
                              </span>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${sm.bg} ${sm.color} border ${sm.border}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} />
                              {sm.label}
                            </span>
                          </td>

                          {/* Action */}
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectRecord(row)}
                              className={`p-1.5 rounded-lg border text-xs transition-colors ${
                                isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                              }`}
                              title="Inspect Attendance Record"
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

            {/* Footer count */}
            <div className={`p-3.5 border-t text-xs flex items-center justify-between ${
              isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-600"
            }`}>
              <span>
                Showing <strong className="text-slate-900 dark:text-white">{filteredTodayRoster.length}</strong> of {todayRoster.length} worker site attendance entries
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                Date: <strong className="text-slate-900 dark:text-white">{fmtDate(todayDate)}</strong>
                {calSys === "ethiopian" && (
                  <span className="ml-1.5 text-purple-400 font-normal">({todayDate})</span>
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 2: ATTENDANCE HISTORY
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === "history" && (
        <div className="space-y-5">
          {/* Quick Preset Filter Bar (Today, Yesterday, Last 7 Days, Last 30 Days) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className={`p-1.5 rounded-2xl border flex flex-wrap items-center gap-1 ${
              isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}>
              <button
                type="button"
                onClick={() => handlePresetChange("today")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  historyPreset === "today"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange("yesterday")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  historyPreset === "yesterday"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Yesterday
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange("7days")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  historyPreset === "7days"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => handlePresetChange("30days")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  historyPreset === "30days"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Last 30 Days
              </button>
              <button
                type="button"
                onClick={() => setHistoryPreset("custom")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  historyPreset === "custom"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Custom Range
              </button>
            </div>

            {/* Date Range Inputs — with Ethiopian calendar label */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={historyStartDate}
                  onChange={(e) => {
                    setHistoryStartDate(e.target.value);
                    setHistoryPreset("custom");
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
                {calSys === "ethiopian" && (
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${isDark ? "bg-purple-500/10 border-purple-500/20 text-purple-400" : "bg-purple-50 border-purple-200 text-purple-600"}`}>
                    {fmtDate(historyStartDate)}
                  </span>
                )}
              </div>
              <span className="text-xs text-slate-400 font-bold">to</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={historyEndDate}
                  onChange={(e) => {
                    setHistoryEndDate(e.target.value);
                    setHistoryPreset("custom");
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
                {calSys === "ethiopian" && (
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${isDark ? "bg-purple-500/10 border-purple-500/20 text-purple-400" : "bg-purple-50 border-purple-200 text-purple-600"}`}>
                    {fmtDate(historyEndDate)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* History Supervisor Filter Bar (Non-dropdown Pill Selector) */}
          <div className={`p-3.5 rounded-2xl border ${isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5 px-1">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg ${isDark ? "bg-indigo-500/10 text-indigo-400" : "bg-indigo-50 text-indigo-600"}`}>
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Filter History by Site Supervisor
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2 hidden sm:inline">
                    Click a supervisor to view only attendance logs recorded by them
                  </span>
                </div>
              </div>

              {historySupervisorFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    setHistorySupervisorFilter("all");
                    setHistoryPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  className="text-[11px] font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-1 self-start sm:self-auto px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20"
                >
                  <X className="w-3 h-3" />
                  <span>Clear Supervisor Filter</span>
                </button>
              )}
            </div>

            {/* Horizontal Scrollable Supervisor Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {/* All Supervisors Chip */}
              <button
                type="button"
                onClick={() => {
                  setHistorySupervisorFilter("all");
                  setHistoryPagination((prev) => ({ ...prev, page: 1 }));
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  historySupervisorFilter === "all"
                    ? "bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500/30"
                    : isDark
                      ? "bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700/80"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>All Site Supervisors</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  historySupervisorFilter === "all" ? "bg-white/20 text-white" : isDark ? "bg-slate-700 text-slate-300" : "bg-slate-200 text-slate-700"
                }`}>
                  {allAvailableSupervisors.length}
                </span>
              </button>

              {/* Individual Supervisor Chips */}
              {allAvailableSupervisors.map((sup) => {
                const isSelected = historySupervisorFilter === sup.id;
                const initials = (sup.fullName || "S")
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();

                return (
                  <button
                    key={`hist_${sup.id}_${sup.projectId || "all"}`}
                    type="button"
                    onClick={() => {
                      setHistorySupervisorFilter(isSelected ? "all" : sup.id);
                      setHistoryPagination((prev) => ({ ...prev, page: 1 }));
                    }}
                    className={`group flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                      isSelected
                        ? "bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500/30"
                        : isDark
                          ? "bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 hover:border-indigo-500/50"
                          : "bg-slate-50 hover:bg-white text-slate-700 border border-slate-200 hover:border-indigo-400 shadow-2xs"
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                      isSelected
                        ? "bg-white text-indigo-600 shadow-2xs"
                        : isDark
                          ? "bg-slate-700 text-slate-300 group-hover:bg-indigo-600 group-hover:text-white"
                          : "bg-slate-200 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                    }`}>
                      {initials}
                    </div>

                    <div className="flex flex-col text-left leading-tight">
                      <span className={`text-[10px] font-medium truncate max-w-[150px] ${
                        isSelected ? "text-indigo-100" : "text-slate-400 dark:text-slate-400"
                      }`}>
                        📍 {sup.projectName || "Site"}
                      </span>
                      <span className="text-xs font-bold whitespace-nowrap">
                        {sup.fullName}
                      </span>
                    </div>

                    {isSelected && (
                      <Check className="w-3.5 h-3.5 ml-0.5 text-white shrink-0" />
                    )}
                  </button>
                );
              })}

              {allAvailableSupervisors.length === 0 && (
                <span className="text-xs text-slate-400 italic px-2 py-1">
                  No site supervisors recorded
                </span>
              )}
            </div>
          </div>

          {/* Controls Bar: Search, Project & Status Filter */}
          <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}>
            <div className="flex flex-1 flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search worker by name, code or phone..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                />
              </div>

              {/* Project Filter */}
              <select
                value={historyProjectFilter}
                onChange={(e) => setHistoryProjectFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="all">All Project Sites ({projects.length})</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={historyStatusFilter}
                onChange={(e) => setHistoryStatusFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="HOLIDAY">Public Holiday</option>
                <option value="REST_DAY">Rest Day</option>
              </select>
            </div>

            {/* Reset Filters */}
            {(historyProjectFilter !== "all" || historySupervisorFilter !== "all" || historyStatusFilter !== "all" || historySearch) && (
              <button
                type="button"
                onClick={() => {
                  setHistoryProjectFilter("all");
                  setHistorySupervisorFilter("all");
                  setHistoryStatusFilter("all");
                  setHistorySearch("");
                }}
                className="flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-400 font-bold px-3 py-2 rounded-xl border border-indigo-500/20 bg-indigo-500/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {/* History Records Table */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                  }`}>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Worker &amp; Identification</th>
                    <th className="py-3 px-4">Project Site</th>
                    <th className="py-3 px-4">Recorded By (Supervisor)</th>
                    <th className="py-3 px-3 text-center">Work Hours</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                  {historyLoading ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <span className="text-xs font-semibold">Loading historical logs...</span>
                      </td>
                    </tr>
                  ) : historyRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30 text-indigo-500" />
                        <p className="text-sm font-bold text-slate-300">No attendance history records found</p>
                        <p className="text-xs text-slate-500 mt-1">Try broadening your date range or adjusting supervisor/site filters.</p>
                      </td>
                    </tr>
                  ) : (
                    historyRecords.map((r) => {
                      const sm = getStatusMeta(r.status);
                      const recDate = r.date ? new Date(r.date).toISOString().split("T")[0] : "—";
                      const recDateDisplay = recDate !== "—" ? fmtDate(recDate) : "—";
                      return (
                        <tr key={r.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                          {/* Date */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-xs block">{recDateDisplay}</span>
                            {calSys === "ethiopian" && (
                              <span className="text-[10px] text-purple-400 font-mono">{recDate}</span>
                            )}
                          </td>

                          {/* Worker */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-500/20">
                                {r.employee?.fullName?.charAt(0) || "W"}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[160px]">
                                  {r.employee?.fullName || "Worker"}
                                </p>
                                <p className="text-[11px] font-mono text-slate-400">
                                  {r.employee?.employeeCode || "—"} · {r.employee?.trade?.replace(/_/g, " ") || "Worker"}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Project */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                              <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                                {r.project?.projectName || "Unassigned"}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                              {r.project?.projectCode || "—"}
                            </span>
                          </td>

                          {/* Recorded By (Supervisor) */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                                {r.supervisorName || r.recordedBy?.fullName || "Site Supervisor"}
                              </span>
                            </div>
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 inline-block mt-0.5">
                              Site Supervisor
                            </span>
                          </td>

                          {/* Hours & Overtime */}
                          <td className="py-3 px-3 text-center">
                            <span className="font-bold text-xs text-slate-900 dark:text-white">
                              {Number(r.workHours || 8)} hrs
                            </span>
                            {Number(r.overtimeHours) > 0 && (
                              <span className="block text-[10px] font-bold text-amber-500">
                                +{Number(r.overtimeHours)}h OT
                              </span>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${sm.bg} ${sm.color} border ${sm.border}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} />
                              {sm.label}
                            </span>
                          </td>

                          {/* Inspect */}
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectRecord({
                                ...r,
                                fullName: r.employee?.fullName,
                                employeeCode: r.employee?.employeeCode,
                                trade: r.employee?.trade,
                                projectName: r.project?.projectName,
                                projectCode: r.project?.projectCode,
                                supervisorName: r.supervisorName || r.recordedBy?.fullName,
                              })}
                              className={`p-1.5 rounded-lg border text-xs transition-colors ${
                                isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                              }`}
                              title="Inspect Attendance Entry"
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

            {/* Pagination Controls */}
            <div className={`p-4 border-t flex items-center justify-between text-xs ${
              isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-600"
            }`}>
              <div>
                Showing Page <strong className="text-slate-900 dark:text-white">{historyPagination.page}</strong> of{" "}
                <strong className="text-slate-900 dark:text-white">{historyPagination.totalPages}</strong> ({historyPagination.total} total logs)
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={historyPagination.page <= 1}
                  onClick={() => setHistoryPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
                  className="px-3 py-1.5 rounded-xl border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Previous
                </button>
                <button
                  disabled={historyPagination.page >= historyPagination.totalPages}
                  onClick={() => setHistoryPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
                  className="px-3 py-1.5 rounded-xl border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: INSPECT RECORD DOSSIER (Strictly Read-Only for HR) ── */}
      {inspectRecord && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className={`max-w-lg w-full rounded-2xl p-6 border shadow-2xl relative ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <button
              onClick={() => setInspectRecord(null)}
              className="absolute right-5 top-5 p-1 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-xl flex items-center justify-center shadow-md">
                {inspectRecord.fullName?.charAt(0) || "W"}
              </div>
              <div>
                <h3 className="text-lg font-black">{inspectRecord.fullName}</h3>
                <p className="text-xs font-mono text-blue-500">
                  {inspectRecord.employeeCode || "No Code"} · {inspectRecord.trade?.replace(/_/g, " ")}
                </p>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs mb-5">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Attendance Date</span>
                <span className="font-bold mt-0.5 block">
                  {inspectRecord.date
                    ? fmtDate(new Date(inspectRecord.date).toISOString().split("T")[0])
                    : fmtDate(todayDate)}
                  {calSys === "ethiopian" && (
                    <span className="ml-1.5 text-[10px] text-purple-400 font-normal font-mono">
                      ({inspectRecord.date ? new Date(inspectRecord.date).toISOString().split("T")[0] : todayDate})
                    </span>
                  )}
                </span>
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Attendance Status</span>
                <span className={`font-bold mt-0.5 block ${getStatusMeta(inspectRecord.status).color}`}>
                  {getStatusMeta(inspectRecord.status).label}
                </span>
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Project Site</span>
                <span className="font-bold mt-0.5 block">{inspectRecord.projectName || "Unassigned Site"}</span>
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Work Hours</span>
                <span className="font-bold mt-0.5 block">
                  {Number(inspectRecord.workHours || 8)} hrs {Number(inspectRecord.overtimeHours) > 0 ? `(+${inspectRecord.overtimeHours}h OT)` : ""}
                </span>
              </div>

              {/* Recorded By Box */}
              <div className={`col-span-2 p-3 rounded-xl border ${isDark ? "bg-amber-500/10 border-amber-500/25" : "bg-amber-50/70 border-amber-200"}`}>
                <span className="text-amber-600 dark:text-amber-400 block text-[10px] uppercase font-bold">
                  Recorded By (Site Supervisor)
                </span>
                <div className="flex items-center justify-between mt-1">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-amber-500 shrink-0" />
                    <p className="font-bold text-slate-900 dark:text-white">
                      {inspectRecord.supervisorName || "Site Supervisor"}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-500">
                    Site Supervisor
                  </span>
                </div>
              </div>

              {/* Notes */}
              {inspectRecord.notes && (
                <div className={`col-span-2 p-3 rounded-xl border ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Site Observations / Notes</span>
                  <p className="text-slate-700 dark:text-slate-300 mt-1 italic">
                    "{inspectRecord.notes}"
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white transition-colors"
              >
                Close Audit View
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
