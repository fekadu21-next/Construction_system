import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { supervisorApi } from "../../services/supervisor/supervisorApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  getActiveCalendarType,
  formatSiteDate,
  formatSiteShortDate,
  toEthiopianDate,
  ethiopianToGregorianDate,
  ETHIOPIAN_MONTHS,
} from "../../utils/ethiopianCalendar.js";

/* ══════════════════════════════ CONSTANTS & HELPERS ══════════════════════════════ */

const ATTENDANCE_STATUSES = [
  { value: "PRESENT",    label: "Present",           badgeCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500" },
  { value: "ABSENT",     label: "Absent",            badgeCls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",             dot: "bg-rose-500" },
  { value: "LATE",       label: "Late",              badgeCls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",          dot: "bg-amber-500" },
  { value: "HALF_DAY",   label: "Half-day",          badgeCls: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",             dot: "bg-blue-500" },
  { value: "ON_LEAVE",   label: "On approved leave", badgeCls: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",       dot: "bg-purple-500" },
  { value: "UNRECORDED", label: "Not recorded",      badgeCls: "bg-slate-500/10 text-slate-400 border-slate-500/20",                              dot: "bg-slate-400" },
];

const TRADES = [
  { value: "GENERAL_LABORER", label: "General Laborer" },
  { value: "CARPENTER",       label: "Carpenter" },
  { value: "MASON",           label: "Mason" },
  { value: "STEEL_FIXER",     label: "Steel Fixer" },
  { value: "ELECTRICIAN",     label: "Electrician" },
  { value: "PLUMBER",         label: "Plumber" },
  { value: "PAINTER",         label: "Painter" },
  { value: "WELDER",          label: "Welder" },
  { value: "SCAFFOLDER",      label: "Scaffolder" },
  { value: "HEAVY_OPERATOR",  label: "Heavy Equipment Operator" },
  { value: "SITE_HELPER",     label: "Site Helper" },
];

const tradeName = (val) => {
  const match = TRADES.find((t) => t.value === val);
  if (match) return match.label;
  return val?.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "—";
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "—";

const fmtShortDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const statusMeta = (st) => {
  const normalized = (st || "UNRECORDED").toUpperCase();
  const match = ATTENDANCE_STATUSES.find((s) => s.value === normalized);
  return match || ATTENDANCE_STATUSES[5];
};

const StatusBadge = ({ status }) => {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${m.badgeCls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

const Avatar = ({ name, size = "md" }) => {
  const initials = (name || "?").split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const sz = size === "lg" ? "w-11 h-11 text-base" : "w-8 h-8 text-xs";
  return (
    <div className={`${sz} rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white shrink-0`}>
      {initials}
    </div>
  );
};

const card = (isDark) =>
  `rounded-2xl border ${isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`;

const InfoRow = ({ label, value, isDark, highlight = false }) => (
  <div className={`flex items-start justify-between py-2 border-b last:border-0 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide w-40 shrink-0">{label}</span>
    <span className={`text-xs text-right ${highlight ? "font-bold text-blue-500" : isDark ? "text-slate-200" : "text-slate-700"}`}>
      {value || "—"}
    </span>
  </div>
);

/* ══════════════════════════════ RECORD DETAILS MODAL ══════════════════════════════ */

function AttendanceDetailModal({ record, isDark, onClose, calendarType, language }) {
  if (!record) return null;
  const sm = statusMeta(record.status || record.attendanceStatus);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl flex flex-col max-h-[90vh] ${
        isDark ? "bg-[#0b1a30] border-slate-700" : "bg-white border-slate-200"
      }`}>
        {/* Header */}
        <div className={`flex items-start justify-between p-5 border-b ${isDark ? "border-slate-800" : "border-slate-100"}`}>
          <div>
            <h3 className={`text-base font-bold ${isDark ? "text-white" : "text-slate-900"}`}>
              Attendance Record Details
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatSiteDate(record.date || record.attendanceDate, calendarType, language)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-4 mt-0.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-5 space-y-4">
          <div className={`flex items-center gap-4 p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
            <Avatar name={record.fullName} size="lg" />
            <div className="flex-1 min-w-0">
              <h4 className={`text-base font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{record.fullName}</h4>
              <p className="text-xs text-slate-400 mt-0.5">{tradeName(record.trade)} • {record.employeeCode}</p>
              <div className="mt-1.5"><StatusBadge status={record.status || record.attendanceStatus} /></div>
            </div>
          </div>

          <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/20 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <InfoRow label="Attendance Date" value={formatSiteDate(record.date || record.attendanceDate, calendarType, language)} isDark={isDark} />
            <InfoRow label="Attendance Status" value={sm.label} isDark={isDark} highlight />
            <InfoRow label="Check-in Time" value={record.checkInTime || record.checkIn || "—"} isDark={isDark} />
            <InfoRow label="Check-out Time" value={record.checkOutTime || record.checkOut || "—"} isDark={isDark} />
            <InfoRow label="Work Hours" value={record.workHours ? `${record.workHours} hrs` : "—"} isDark={isDark} />
            <InfoRow label="Overtime Hours" value={record.overtimeHours ? `${record.overtimeHours} hrs` : "0.0 hrs"} isDark={isDark} />
          </div>

          <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/20 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <InfoRow label="Project Site" value={record.projectName || record.project?.projectName} isDark={isDark} />
            <InfoRow label="Recorded By" value={record.supervisorName || record.recordedBy?.fullName || "Site Supervisor"} isDark={isDark} />
            <InfoRow label="Review Status" value={record.approvalStatus || "SUBMITTED"} isDark={isDark} />
            {record.correctionReason && (
              <InfoRow label="HR Notes / Correction" value={record.correctionReason} isDark={isDark} highlight />
            )}
            {record.notes && <InfoRow label="Supervisor Notes" value={record.notes} isDark={isDark} />}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════ MAIN COMPONENT ══════════════════════════════ */

export default function SupervisorAttendancePage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { language } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  // Calendar preference (Gregorian / Ethiopian) – synced with Settings
  const [calendarType, setCalendarType] = useState(() => getActiveCalendarType());

  useEffect(() => {
    const handleCalendarChange = () => setCalendarType(getActiveCalendarType());
    window.addEventListener("supervisor_calendar_change", handleCalendarChange);
    return () => window.removeEventListener("supervisor_calendar_change", handleCalendarChange);
  }, []);

  // Tab: "daily" (Today's Attendance) | "history" (Attendance History)
  const tabParam = searchParams.get("tab");
  const activeTab = tabParam === "history" ? "history" : "daily";

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get("projectId") || "");
  const [selectedDate, setSelectedDate] = useState(searchParams.get("date") || new Date().toISOString().split("T")[0]);

  /* Daily Tab State */
  const [attendanceData, setAttendanceData] = useState(null);
  const [roster, setRoster] = useState([]);
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ text: "", type: "" });
  const [dailySearch, setDailySearch] = useState("");
  const [dailyStatusFilter, setDailyStatusFilter] = useState("ALL");

  /* History Tab State */
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historySummary, setHistorySummary] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [historyFilters, setHistoryFilters] = useState({
    startDate: "",
    endDate: "",
    status: "ALL",
    trade: "ALL",
    search: "",
    datePreset: "ALL", // "TODAY" | "YESTERDAY" | "LAST_7" | "LAST_30" | "ALL"
  });

  const [selectedRecordDetail, setSelectedRecordDetail] = useState(null);

  /* Load Initial Projects */
  useEffect(() => {
    loadProjects();
  }, []);

  /* Load Data when Project / Date / Tab changes */
  useEffect(() => {
    if (selectedProjectId) {
      if (activeTab === "daily") {
        loadAttendanceRoster();
      } else {
        loadAttendanceHistory();
      }
    }
  }, [selectedProjectId, selectedDate, activeTab, historyPagination.page, historyFilters]);

  const loadProjects = async () => {
    try {
      const res = await supervisorApi.getProjects();
      if (res.success && res.data.length > 0) {
        setProjects(res.data);
        if (!selectedProjectId || !res.data.some((p) => p.id === selectedProjectId)) {
          setSelectedProjectId(res.data[0].id);
        }
      } else {
        setProjects([]);
        setSelectedProjectId("");
        setRoster([]);
        setLoadingDaily(false);
      }
    } catch {
      setStatusMsg({ text: "Failed to load assigned site project", type: "error" });
      setLoadingDaily(false);
    }
  };

  const loadAttendanceRoster = async () => {
    setLoadingDaily(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await supervisorApi.getAttendance(selectedProjectId, selectedDate);
      if (res.success) {
        setAttendanceData(res.data);
        // Workers that are approved and assigned
        const filteredWorkers = (res.data.roster || []).filter(
          (w) => w.trade !== "SUPERVISOR" && w.trade !== "SUPERVISER"
        );
        setRoster(filteredWorkers);
      } else {
        setStatusMsg({ text: res.error || "Failed to load attendance roster", type: "error" });
      }
    } catch {
      setStatusMsg({ text: "Failed to load attendance roster", type: "error" });
    } finally {
      setLoadingDaily(false);
    }
  };

  const loadAttendanceHistory = async () => {
    setLoadingHistory(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await supervisorApi.getAttendanceHistory({
        projectId: selectedProjectId,
        page: historyPagination.page,
        limit: historyPagination.limit,
        startDate: historyFilters.startDate,
        endDate: historyFilters.endDate,
        status: historyFilters.status,
        trade: historyFilters.trade,
        search: historyFilters.search,
      });

      if (res.success && res.data) {
        setHistoryRecords(res.data.records || []);
        setHistorySummary(res.data.summary || null);
        setHistoryPagination((prev) => ({
          ...prev,
          page: res.data.pagination?.page || prev.page,
          total: res.data.pagination?.total || 0,
          totalPages: res.data.pagination?.totalPages || 1,
        }));
      } else {
        setStatusMsg({ text: res.error || "Failed to load attendance history", type: "error" });
      }
    } catch {
      setStatusMsg({ text: "Failed to load attendance history", type: "error" });
    } finally {
      setLoadingHistory(false);
    }
  };

  /* Tab switching */
  const switchTab = (tab) => {
    setSearchParams({ tab });
  };

  /* Date Stepper / Navigator for Daily Tab */
  const handlePrevDay = () => {
    const cur = new Date(selectedDate);
    cur.setDate(cur.getDate() - 1);
    setSelectedDate(cur.toISOString().split("T")[0]);
  };

  const handleNextDay = () => {
    const cur = new Date(selectedDate);
    cur.setDate(cur.getDate() + 1);
    setSelectedDate(cur.toISOString().split("T")[0]);
  };

  const handleToday = () => {
    setSelectedDate(new Date().toISOString().split("T")[0]);
  };

  const currentEth = toEthiopianDate(selectedDate);

  const handleEthDateChange = (field, val) => {
    const y = field === "year" ? Number(val) : currentEth.year;
    const m = field === "month" ? Number(val) : currentEth.month;
    const d = field === "day" ? Number(val) : currentEth.day;
    const converted = ethiopianToGregorianDate(y, m, d);
    setSelectedDate(converted.iso);
  };

  /* Ethiopian Date Range Handlers for History Tab */
  const fromEth = historyFilters.startDate ? toEthiopianDate(historyFilters.startDate) : currentEth;
  const toEth = historyFilters.endDate ? toEthiopianDate(historyFilters.endDate) : currentEth;

  const handleEthHistoryFilterChange = (rangeType, field, val) => {
    const base = rangeType === "from" ? fromEth : toEth;
    const y = field === "year" ? Number(val) : base.year;
    const m = field === "month" ? Number(val) : base.month;
    const d = field === "day" ? Number(val) : base.day;
    const converted = ethiopianToGregorianDate(y, m, d);
    setHistoryFilters((prev) => ({
      ...prev,
      datePreset: "CUSTOM",
      [rangeType === "from" ? "startDate" : "endDate"]: converted.iso,
    }));
  };

  /* Quick Date Preset Handler for History */
  const handleDatePreset = (preset) => {
    const today = new Date();
    const endStr = today.toISOString().split("T")[0];
    let startStr = "";

    if (preset === "TODAY") {
      startStr = endStr;
    } else if (preset === "YESTERDAY") {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      startStr = y.toISOString().split("T")[0];
    } else if (preset === "LAST_7") {
      const d7 = new Date(today);
      d7.setDate(d7.getDate() - 7);
      startStr = d7.toISOString().split("T")[0];
    } else if (preset === "LAST_30") {
      const d30 = new Date(today);
      d30.setDate(d30.getDate() - 30);
      startStr = d30.toISOString().split("T")[0];
    }

    setHistoryFilters((prev) => ({
      ...prev,
      datePreset: preset,
      startDate: startStr,
      endDate: preset === "YESTERDAY" ? startStr : endStr,
    }));
  };

  /* Field changes in daily roster */
  const handleStatusChange = (employeeId, statusValue) => {
    setRoster((prev) =>
      prev.map((worker) => {
        if (worker.employeeId !== employeeId) return worker;
        const updated = { ...worker, status: statusValue, isLogged: statusValue !== "UNRECORDED" };

        if (statusValue === "PRESENT") {
          if (!updated.checkInTime) updated.checkInTime = "07:45";
          if (!updated.checkOutTime) updated.checkOutTime = "17:00";
          updated.workHours = 8.0;
        } else if (statusValue === "LATE") {
          if (!updated.checkInTime) updated.checkInTime = "09:15";
          if (!updated.checkOutTime) updated.checkOutTime = "17:00";
          updated.workHours = 7.0;
        } else if (statusValue === "HALF_DAY") {
          if (!updated.checkInTime) updated.checkInTime = "08:00";
          if (!updated.checkOutTime) updated.checkOutTime = "12:00";
          updated.workHours = 4.0;
        } else if (["ABSENT", "ON_LEAVE"].includes(statusValue)) {
          updated.checkInTime = "";
          updated.checkOutTime = "";
          updated.workHours = 0.0;
        }

        return updated;
      })
    );
  };

  const handleTimeChange = (employeeId, field, val) => {
    setRoster((prev) =>
      prev.map((worker) => {
        if (worker.employeeId !== employeeId) return worker;
        return { ...worker, [field]: val };
      })
    );
  };

  const handleNotesChange = (employeeId, val) => {
    setRoster((prev) =>
      prev.map((worker) => {
        if (worker.employeeId !== employeeId) return worker;
        return { ...worker, notes: val };
      })
    );
  };

  /* Shortcut: Mark All Present */
  const handleMarkAllPresent = () => {
    setRoster((prev) =>
      prev.map((worker) => {
        if (worker.status === "ON_LEAVE") return worker;
        return {
          ...worker,
          status: "PRESENT",
          isLogged: true,
          checkInTime: worker.checkInTime || "07:45",
          checkOutTime: worker.checkOutTime || "17:00",
          workHours: 8.0,
        };
      })
    );
    setStatusMsg({ text: "✓ Marked all eligible workers as Present (07:45 - 17:00)", type: "success" });
  };

  /* Save Draft */
  const handleSaveDraft = async () => {
    setSaving(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const payload = {
        projectId: selectedProjectId,
        date: selectedDate,
        records: roster
          .filter((r) => r.status && r.status !== "UNRECORDED")
          .map((r) => ({
            employeeId: r.employeeId,
            status: r.status,
            checkInTime: r.checkInTime,
            checkOutTime: r.checkOutTime,
            workHours: Number(r.workHours) || 8.0,
            overtimeHours: Number(r.overtimeHours) || 0.0,
            notes: r.notes || "",
            workTeam: r.workTeam || "Site Crew",
          })),
      };

      const res = await supervisorApi.saveAttendance(payload);
      if (res.success) {
        setStatusMsg({
          text: "✓ Attendance draft saved successfully! You can resume and submit anytime.",
          type: "success",
        });
        loadAttendanceRoster();
      } else {
        setStatusMsg({ text: res.error || "Failed to save draft", type: "error" });
      }
    } catch (e) {
      setStatusMsg({ text: e.message || "Failed to save draft", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  /* Submit to HR */
  const handleSubmitAttendance = async () => {
    // Check if any workers are unrecorded
    const unrecordedCount = roster.filter((r) => !r.status || r.status === "UNRECORDED").length;
    if (unrecordedCount > 0) {
      if (
        !window.confirm(
          `There are ${unrecordedCount} workers with 'Not recorded' status. They will be submitted as absent. Continue?`
        )
      ) {
        return;
      }
    }

    setSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      // 1. Save all records first (converting unrecorded to ABSENT if needed)
      const payload = {
        projectId: selectedProjectId,
        date: selectedDate,
        records: roster.map((r) => ({
          employeeId: r.employeeId,
          status: !r.status || r.status === "UNRECORDED" ? "ABSENT" : r.status,
          checkInTime: r.checkInTime || "",
          checkOutTime: r.checkOutTime || "",
          workHours: Number(r.workHours) || (r.status === "PRESENT" ? 8.0 : 0.0),
          overtimeHours: Number(r.overtimeHours) || 0.0,
          notes: r.notes || "",
          workTeam: r.workTeam || "Site Crew",
        })),
      };

      await supervisorApi.saveAttendance(payload);

      // 2. Submit to HR and Accountant
      const res = await supervisorApi.submitAttendance({
        projectId: selectedProjectId,
        date: selectedDate,
      });

      if (res.success) {
        setStatusMsg({
          text: "✓ Daily attendance submitted successfully! Records are now available to HR Manager for workforce tracking and to Accountant for daily labor cost & wage review.",
          type: "success",
        });
        loadAttendanceRoster();
      } else {
        setStatusMsg({ text: res.error || "Failed to submit attendance", type: "error" });
      }
    } catch (e) {
      setStatusMsg({ text: e.message || "Failed to submit attendance", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  /* Export History CSV */
  const exportHistoryCSV = () => {
    if (!historyRecords || historyRecords.length === 0) return;

    const headers = ["Date", "Worker Code", "Full Name", "Trade", "Status", "Check In", "Check Out", "Work Hours", "Approval Status", "Notes"];
    const rows = historyRecords.map((r) => [
      r.date || r.attendanceDate,
      r.employeeCode,
      `"${r.fullName}"`,
      r.trade,
      r.status,
      r.checkInTime || r.checkIn || "—",
      r.checkOutTime || r.checkOut || "—",
      r.workHours || 8,
      r.approvalStatus || "SUBMITTED",
      `"${(r.notes || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `site_attendance_history_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /* Daily Roster Statistics */
  const stats = useMemo(() => {
    const total = roster.length;
    let present = 0;
    let absent = 0;
    let late = 0;
    let remaining = 0;

    roster.forEach((w) => {
      const st = (w.status || "UNRECORDED").toUpperCase();
      if (st === "PRESENT" || st === "HALF_DAY") present++;
      else if (st === "ABSENT") absent++;
      else if (st === "LATE") late++;
      else remaining++;
    });

    const recorded = total - remaining;
    const completionPct = total > 0 ? Math.round((recorded / total) * 100) : 0;

    return { total, present, absent, late, remaining, recorded, completionPct };
  }, [roster]);

  /* Filtered Roster for Search / Filter */
  const filteredRoster = useMemo(() => {
    return roster.filter((w) => {
      const q = dailySearch.toLowerCase();
      const matchSearch =
        !q ||
        w.fullName?.toLowerCase().includes(q) ||
        w.employeeCode?.toLowerCase().includes(q) ||
        w.trade?.toLowerCase().includes(q);
      const matchStatus = dailyStatusFilter === "ALL" || (w.status || "UNRECORDED").toUpperCase() === dailyStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [roster, dailySearch, dailyStatusFilter]);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0];
  const sheetApprovalStatus = attendanceData?.sheetStatus || "DRAFT";

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* ══════════════════ TOP HEADER ══════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
            Attendance Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {activeProject ? `${activeProject.projectName} • ${activeProject.location || "Site"}` : "Assigned Construction Site"} · {formatSiteDate(selectedDate, calendarType, language)}
          </p>
        </div>

        {/* Project Selector if multiple */}
        {projects.length > 1 && (
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
              isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
            }`}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectName}</option>
            ))}
          </select>
        )}
      </div>

      {/* ── Status Message Toast ── */}
      {statusMsg.text && (
        <div className={`flex items-start justify-between p-4 rounded-xl border text-sm ${
          statusMsg.type === "success"
            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
            : "border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
        }`}>
          <span>{statusMsg.text}</span>
          <button onClick={() => setStatusMsg({ text: "", type: "" })} className="ml-4 font-bold text-xs opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      {/* ══════════════════ 4 KPI METRIC CARDS ══════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${card(isDark)} p-4 flex items-center justify-between`}>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Present</p>
            <p className="text-2xl font-black text-emerald-500 mt-1">{stats.present}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">On site today</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          </div>
        </div>

        <div className={`${card(isDark)} p-4 flex items-center justify-between`}>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Absent</p>
            <p className="text-2xl font-black text-rose-500 mt-1">{stats.absent}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Workers absent</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </div>
        </div>

        <div className={`${card(isDark)} p-4 flex items-center justify-between`}>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Late</p>
            <p className="text-2xl font-black text-amber-500 mt-1">{stats.late}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Delayed arrivals</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
        </div>

        <div className={`${card(isDark)} p-4 flex items-center justify-between`}>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Remaining</p>
            <p className={`text-2xl font-black mt-1 ${stats.remaining > 0 ? "text-slate-400" : "text-emerald-500"}`}>
              {stats.remaining}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{stats.remaining > 0 ? "Not yet recorded" : "All recorded"}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-500/10 flex items-center justify-center text-slate-400">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
          </div>
        </div>
      </div>

      {/* ══════════════════ SEGMENTED TAB SWITCHER ══════════════════ */}
      <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
        <div className={`flex rounded-xl border p-1 ${isDark ? "bg-slate-900 border-slate-800" : "bg-slate-100 border-slate-200"}`}>
          <button
            onClick={() => switchTab("daily")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === "daily"
                ? isDark ? "bg-slate-800 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <span>☀️</span>
            <span>Today's Attendance</span>
            <span className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
              activeTab === "daily" ? "bg-blue-500 text-white" : isDark ? "bg-slate-700 text-slate-400" : "bg-slate-200 text-slate-500"
            }`}>
              {stats.total}
            </span>
          </button>

          <button
            onClick={() => switchTab("history")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === "history"
                ? isDark ? "bg-slate-800 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <span>📜</span>
            <span>Attendance History</span>
          </button>
        </div>

        {/* Status Badge of Sheet */}
        {activeTab === "daily" && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 hidden sm:inline">Sheet Status:</span>
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
              sheetApprovalStatus === "APPROVED"
                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                : sheetApprovalStatus === "SUBMITTED"
                ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                : "bg-slate-500/10 text-slate-400 border-slate-500/20"
            }`}>
              {sheetApprovalStatus === "APPROVED"
                ? "✓ Approved & Labor Cost Posted"
                : sheetApprovalStatus === "SUBMITTED"
                ? "✓ Submitted (Visible to HR & Accountant)"
                : "Draft Mode"}
            </span>
          </div>
        )}
      </div>

      {/* ══════════════════ SECTION 1: TODAY'S ATTENDANCE (DAILY RECORDING) ══════════════════ */}
      {activeTab === "daily" && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className={`${card(isDark)} p-4 flex flex-col md:flex-row md:items-center justify-between gap-4`}>
            {/* Left: Date selector & completion summary */}
            <div className="flex flex-wrap items-center gap-3">
              {calendarType === "ethiopian" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {language === "am" ? "የስራ ቀን፡" : "Date (EC):"}
                  </span>

                  {/* Day Stepper */}
                  <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 shadow-2xs">
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      title={language === "am" ? "ያለፈው ቀን" : "Previous Day"}
                      className="px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      onClick={handleToday}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                        selectedDate === new Date().toISOString().split("T")[0]
                          ? "bg-blue-600 text-white"
                          : "text-blue-600 dark:text-cyan-400 hover:bg-blue-500/10"
                      }`}
                    >
                      {language === "am" ? "ዛሬ" : "Today"}
                    </button>
                    <button
                      type="button"
                      onClick={handleNextDay}
                      title={language === "am" ? "ቀጣይ ቀን" : "Next Day"}
                      className="px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      ▶
                    </button>
                  </div>

                  {/* Ethiopian Month Dropdown */}
                  <select
                    value={currentEth.month}
                    onChange={(e) => handleEthDateChange("month", e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                    }`}
                  >
                    {ETHIOPIAN_MONTHS[language === "am" ? "am" : "en"].map((name, idx) => (
                      <option key={name} value={idx + 1}>{name}</option>
                    ))}
                  </select>

                  {/* Ethiopian Day Dropdown */}
                  <select
                    value={currentEth.day}
                    onChange={(e) => handleEthDateChange("day", e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                    }`}
                  >
                    {Array.from({ length: currentEth.month === 13 ? 6 : 30 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>

                  {/* Ethiopian Year Dropdown */}
                  <select
                    value={currentEth.year}
                    onChange={(e) => handleEthDateChange("year", e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                    }`}
                  >
                    {[2016, 2017, 2018, 2019, 2020, 2021, 2022].map((y) => (
                      <option key={y} value={y}>{y} {language === "am" ? "ዓ.ም" : "E.C."}</option>
                    ))}
                  </select>

                  {/* Ethiopian Full Date Badge */}
                  <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-cyan-300 border border-blue-500/20">
                    {formatSiteDate(selectedDate, "ethiopian", language)}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Date:</span>
                  
                  {/* Day Stepper */}
                  <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 shadow-2xs">
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      title="Previous Day"
                      className="px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      onClick={handleToday}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                        selectedDate === new Date().toISOString().split("T")[0]
                          ? "bg-blue-600 text-white"
                          : "text-blue-600 dark:text-cyan-400 hover:bg-blue-500/10"
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={handleNextDay}
                      title="Next Day"
                      className="px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      ▶
                    </button>
                  </div>

                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                    }`}
                  />

                  <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-cyan-300 border border-blue-500/20">
                    {formatSiteDate(selectedDate, "gregorian", language)}
                  </span>
                </div>
              )}

              <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 hidden lg:block" />

              <div className="text-xs font-semibold text-slate-400">
                <span className={`font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{stats.total}</span> assigned workers •{" "}
                <span className="text-emerald-500 font-bold">{stats.recorded} recorded</span> ·{" "}
                <span className="text-slate-400">{stats.remaining} remaining</span>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleMarkAllPresent}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  isDark ? "border-slate-700 hover:bg-slate-800 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700"
                }`}
              >
                ✓ Mark All Present
              </button>

              <button
                onClick={handleSaveDraft}
                disabled={saving || submitting}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  isDark ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {saving ? "Saving..." : "Save Draft"}
              </button>

              <button
                onClick={handleSubmitAttendance}
                disabled={saving || submitting}
                className="px-5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Daily Attendance"}
              </button>
            </div>
          </div>

          {/* Roster Table */}
          <div className={card(isDark)}>
            {/* Table Header */}
            <div className={`px-5 py-3 border-b text-[11px] font-semibold uppercase tracking-widest text-slate-400 grid grid-cols-12 gap-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              <span className="col-span-3">Worker</span>
              <span className="col-span-2">Skill / Trade</span>
              <span className="col-span-3">Attendance Status</span>
              <span className="col-span-2">Check-in / Out</span>
              <span className="col-span-2">Notes</span>
            </div>

            {loadingDaily ? (
              <div className="py-16 flex items-center justify-center">
                <div className="w-8 h-8 border-[3px] border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : filteredRoster.length > 0 ? (
              <div className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                {filteredRoster.map((worker) => {
                  const currentStatus = worker.status || "UNRECORDED";
                  return (
                    <div
                      key={worker.employeeId}
                      className={`px-5 py-3.5 grid grid-cols-12 gap-3 items-center transition-colors ${
                        isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"
                      }`}
                    >
                      {/* Worker Info */}
                      <div className="col-span-3 flex items-center gap-3 min-w-0">
                        <Avatar name={worker.fullName} />
                        <div className="min-w-0">
                          <p className={`text-sm font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{worker.fullName}</p>
                          <p className="text-[11px] text-slate-400 truncate">{worker.employeeCode}</p>
                        </div>
                      </div>

                      {/* Trade */}
                      <div className="col-span-2">
                        <p className={`text-xs font-semibold ${isDark ? "text-slate-200" : "text-slate-700"}`}>{tradeName(worker.trade)}</p>
                        <p className="text-[10px] text-slate-400">{worker.workTeam || "Site Crew"}</p>
                      </div>

                      {/* Status Selector */}
                      <div className="col-span-3">
                        <select
                          value={currentStatus}
                          onChange={(e) => handleStatusChange(worker.employeeId, e.target.value)}
                          className={`w-full px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            currentStatus === "PRESENT"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              : currentStatus === "ABSENT"
                              ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30"
                              : currentStatus === "LATE"
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                              : currentStatus === "HALF_DAY"
                              ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"
                              : currentStatus === "ON_LEAVE"
                              ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30"
                              : isDark
                              ? "bg-slate-800 text-slate-400 border-slate-700"
                              : "bg-slate-100 text-slate-500 border-slate-200"
                          }`}
                        >
                          {ATTENDANCE_STATUSES.map((st) => (
                            <option key={st.value} value={st.value}>{st.label}</option>
                          ))}
                        </select>
                      </div>

                      {/* Check-in / Check-out Times */}
                      <div className="col-span-2 flex items-center gap-1.5">
                        <input
                          type="time"
                          value={worker.checkInTime || ""}
                          disabled={["ABSENT", "ON_LEAVE", "UNRECORDED"].includes(currentStatus)}
                          onChange={(e) => handleTimeChange(worker.employeeId, "checkInTime", e.target.value)}
                          className={`w-1/2 px-2 py-1 rounded-lg text-xs border text-center font-mono ${
                            isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                          } disabled:opacity-30 disabled:cursor-not-allowed`}
                        />
                        <span className="text-slate-400 text-xs">-</span>
                        <input
                          type="time"
                          value={worker.checkOutTime || ""}
                          disabled={["ABSENT", "ON_LEAVE", "UNRECORDED"].includes(currentStatus)}
                          onChange={(e) => handleTimeChange(worker.employeeId, "checkOutTime", e.target.value)}
                          className={`w-1/2 px-2 py-1 rounded-lg text-xs border text-center font-mono ${
                            isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                          } disabled:opacity-30 disabled:cursor-not-allowed`}
                        />
                      </div>

                      {/* Remarks */}
                      <div className="col-span-2">
                        <input
                          type="text"
                          placeholder="Optional remarks..."
                          value={worker.notes || ""}
                          onChange={(e) => handleNotesChange(worker.employeeId, e.target.value)}
                          className={`w-full px-2.5 py-1 rounded-lg text-xs border ${
                            isDark ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-800"
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-14 text-center">
                <p className="text-sm font-semibold text-slate-400">
                  No approved workers assigned to this site on {formatSiteDate(selectedDate, calendarType, language)}.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Temporary workers must be approved by the HR Manager before appearing in site attendance.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════ SECTION 2: ATTENDANCE HISTORY (HISTORICAL RECORDS) ══════════════════ */}
      {activeTab === "history" && (
        <div className="space-y-4">
          {/* History Header & Filter Card */}
          <div className={`${card(isDark)} p-5 space-y-4`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className={`text-base font-bold ${isDark ? "text-white" : "text-slate-900"}`}>
                  Historical Attendance Records
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Browse and audit past attendance sheets recorded for {activeProject?.projectName || "this site"}
                </p>
              </div>

              <button
                onClick={exportHistoryCSV}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  isDark ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                <span>Export CSV</span>
              </button>
            </div>

            {/* Quick Date Range Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide mr-1">
                {language === "am" ? "ፈጣን ምርጫ፡" : "Quick Range:"}
              </span>
              {[
                { key: "TODAY",     label: language === "am" ? "ዛሬ" : "Today" },
                { key: "YESTERDAY", label: language === "am" ? "ትናንት" : "Yesterday" },
                { key: "LAST_7",    label: language === "am" ? "ያለፉት 7 ቀናት" : "Last 7 Days" },
                { key: "LAST_30",   label: language === "am" ? "ያለፉት 30 ቀናት" : "Last 30 Days" },
                { key: "ALL",       label: language === "am" ? "ሁሉም መዛግብት" : "All Records" },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => handleDatePreset(p.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    historyFilters.datePreset === p.key
                      ? "bg-blue-600 text-white font-bold"
                      : isDark
                      ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Comprehensive Filter Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {/* Worker Search */}
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search worker name or code..."
                  value={historyFilters.search}
                  onChange={(e) => setHistoryFilters({ ...historyFilters, search: e.target.value })}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-white border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              {/* Status Filter */}
              <select
                value={historyFilters.status}
                onChange={(e) => setHistoryFilters({ ...historyFilters, status: e.target.value })}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                }`}
              >
                <option value="ALL">All Statuses</option>
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half-day</option>
                <option value="ON_LEAVE">On approved leave</option>
              </select>

              {/* Trade Filter */}
              <select
                value={historyFilters.trade}
                onChange={(e) => setHistoryFilters({ ...historyFilters, trade: e.target.value })}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                }`}
              >
                <option value="ALL">All Trades</option>
                {TRADES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>

              {/* Custom Date Pickers: Ethiopian or Gregorian */}
              {calendarType === "ethiopian" ? (
                <div className="flex flex-col gap-1.5 min-w-[240px]">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400 font-bold shrink-0">{language === "am" ? "ከ፡" : "From:"}</span>
                    <select
                      value={fromEth.month}
                      onChange={(e) => handleEthHistoryFilterChange("from", "month", e.target.value)}
                      className={`px-1.5 py-1 rounded-lg text-xs font-semibold border ${
                        isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                      }`}
                    >
                      {ETHIOPIAN_MONTHS[language === "am" ? "am" : "en"].map((name, idx) => (
                        <option key={name} value={idx + 1}>{name}</option>
                      ))}
                    </select>
                    <select
                      value={fromEth.day}
                      onChange={(e) => handleEthHistoryFilterChange("from", "day", e.target.value)}
                      className={`px-1.5 py-1 rounded-lg text-xs font-semibold border ${
                        isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                      }`}
                    >
                      {Array.from({ length: fromEth.month === 13 ? 6 : 30 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    
                    <span className="text-slate-400 font-bold shrink-0 ml-1">{language === "am" ? "እስከ፡" : "To:"}</span>
                    <select
                      value={toEth.month}
                      onChange={(e) => handleEthHistoryFilterChange("to", "month", e.target.value)}
                      className={`px-1.5 py-1 rounded-lg text-xs font-semibold border ${
                        isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                      }`}
                    >
                      {ETHIOPIAN_MONTHS[language === "am" ? "am" : "en"].map((name, idx) => (
                        <option key={name} value={idx + 1}>{name}</option>
                      ))}
                    </select>
                    <select
                      value={toEth.day}
                      onChange={(e) => handleEthHistoryFilterChange("to", "day", e.target.value)}
                      className={`px-1.5 py-1 rounded-lg text-xs font-semibold border ${
                        isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                      }`}
                    >
                      {Array.from({ length: toEth.month === 13 ? 6 : 30 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  {(historyFilters.startDate || historyFilters.endDate) && (
                    <div className="flex items-center justify-between text-[10px] text-blue-500 dark:text-cyan-400 font-semibold">
                      <span>
                        {historyFilters.startDate ? formatSiteShortDate(historyFilters.startDate, "ethiopian", language) : "—"} → {historyFilters.endDate ? formatSiteShortDate(historyFilters.endDate, "ethiopian", language) : "—"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setHistoryFilters((p) => ({ ...p, startDate: "", endDate: "", datePreset: "ALL" }))}
                        className="text-rose-400 hover:underline"
                      >
                        {language === "am" ? "አጽዳ" : "Clear"}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    placeholder="From"
                    value={historyFilters.startDate}
                    onChange={(e) => setHistoryFilters({ ...historyFilters, startDate: e.target.value, datePreset: "CUSTOM" })}
                    className={`w-1/2 px-2.5 py-1.5 rounded-xl text-xs border ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                    }`}
                  />
                  <span className="text-slate-400 text-xs">-</span>
                  <input
                    type="date"
                    placeholder="To"
                    value={historyFilters.endDate}
                    onChange={(e) => setHistoryFilters({ ...historyFilters, endDate: e.target.value, datePreset: "CUSTOM" })}
                    className={`w-1/2 px-2.5 py-1.5 rounded-xl text-xs border ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              )}
            </div>
          </div>

          {/* History Records Table */}
          <div className={card(isDark)}>
            <div className={`px-5 py-3 border-b text-[11px] font-semibold uppercase tracking-widest text-slate-400 grid grid-cols-12 gap-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              <span className="col-span-2">Date</span>
              <span className="col-span-3">Worker</span>
              <span className="col-span-2">Skill / Trade</span>
              <span className="col-span-2">Status</span>
              <span className="col-span-2">Times</span>
              <span className="col-span-1 text-right">Details</span>
            </div>

            {loadingHistory ? (
              <div className="py-16 flex items-center justify-center">
                <div className="w-8 h-8 border-[3px] border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : historyRecords.length > 0 ? (
              <div className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                {historyRecords.map((rec, i) => (
                  <div
                    key={rec.id || i}
                    className={`px-5 py-3.5 grid grid-cols-12 gap-3 items-center transition-colors ${
                      isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"
                    }`}
                  >
                    {/* Date */}
                    <div className="col-span-2">
                      <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-900"}`}>
                        {formatSiteShortDate(rec.date || rec.attendanceDate, calendarType, language)}
                      </p>
                      <p className="text-[10px] text-slate-400">{rec.approvalStatus || "SUBMITTED"}</p>
                    </div>

                    {/* Worker */}
                    <div className="col-span-3 flex items-center gap-2.5 min-w-0">
                      <Avatar name={rec.fullName} />
                      <div className="min-w-0">
                        <p className={`text-xs font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{rec.fullName}</p>
                        <p className="text-[10px] text-slate-400 truncate">{rec.employeeCode}</p>
                      </div>
                    </div>

                    {/* Trade */}
                    <div className="col-span-2">
                      <p className={`text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>{tradeName(rec.trade)}</p>
                    </div>

                    {/* Status */}
                    <div className="col-span-2">
                      <StatusBadge status={rec.status || rec.attendanceStatus} />
                    </div>

                    {/* Check-in / Out */}
                    <div className="col-span-2 text-xs font-mono text-slate-400">
                      {rec.checkInTime || rec.checkIn ? (
                        <span>
                          {rec.checkInTime || rec.checkIn} - {rec.checkOutTime || rec.checkOut || "—"}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </div>

                    {/* Details Action */}
                    <div className="col-span-1 text-right">
                      <button
                        onClick={() => setSelectedRecordDetail(rec)}
                        title="View Record Details"
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isDark ? "border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700" : "border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-14 text-center">
                <p className="text-sm font-semibold text-slate-400">No attendance history records match your filter criteria.</p>
              </div>
            )}

            {/* Pagination Controls */}
            {historyPagination.totalPages > 1 && (
              <div className={`px-5 py-3 border-t flex items-center justify-between text-xs text-slate-400 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
                <span>
                  Page {historyPagination.page} of {historyPagination.totalPages} ({historyPagination.total} total records)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={historyPagination.page <= 1}
                    onClick={() => setHistoryPagination((p) => ({ ...p, page: p.page - 1 }))}
                    className={`px-3 py-1 rounded-lg border text-xs font-semibold ${
                      historyPagination.page <= 1
                        ? "opacity-30 cursor-not-allowed"
                        : isDark
                        ? "border-slate-700 hover:bg-slate-800 text-slate-200"
                        : "border-slate-200 hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    Previous
                  </button>
                  <button
                    disabled={historyPagination.page >= historyPagination.totalPages}
                    onClick={() => setHistoryPagination((p) => ({ ...p, page: p.page + 1 }))}
                    className={`px-3 py-1 rounded-lg border text-xs font-semibold ${
                      historyPagination.page >= historyPagination.totalPages
                        ? "opacity-30 cursor-not-allowed"
                        : isDark
                        ? "border-slate-700 hover:bg-slate-800 text-slate-200"
                        : "border-slate-200 hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════ RECORD DETAILS MODAL ══════════════════ */}
      {selectedRecordDetail && (
        <AttendanceDetailModal
          record={selectedRecordDetail}
          isDark={isDark}
          onClose={() => setSelectedRecordDetail(null)}
          calendarType={calendarType}
          language={language}
        />
      )}
    </div>
  );
}
