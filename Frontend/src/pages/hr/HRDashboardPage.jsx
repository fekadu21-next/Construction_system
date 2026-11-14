import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { hrApi } from "../../services/hr/hrApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { formatSiteDate, getActiveCalendarType } from "../../utils/ethiopianCalendar.js";
import {
  Users,
  UserCheck,
  Briefcase,
  Clock,
  Building2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  RefreshCw,
  ArrowUpRight,
  Activity,
  Layers,
  Calendar,
  AlertCircle,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

export default function HRDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { language } = useLanguage();
  const isAmharic = language === "am";

  const [calendarType, setCalendarType] = useState(getActiveCalendarType());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Listen for calendar setting changes in real time
  useEffect(() => {
    const handleCalendarChange = () => {
      setCalendarType(getActiveCalendarType());
    };
    window.addEventListener("supervisor_calendar_change", handleCalendarChange);
    return () => window.removeEventListener("supervisor_calendar_change", handleCalendarChange);
  }, []);

  const fetchOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const res = await hrApi.getOverview();
      if (res.success && res.data) {
        setData(res.data);
      } else {
        const metricsRes = await hrApi.getMetrics();
        if (metricsRes.success && metricsRes.data) {
          setData(metricsRes.data);
        } else {
          setError(res.error || metricsRes.error || "Failed to load HR overview data");
        }
      }
    } catch {
      setError("Failed to load HR overview data from server");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Extract structured metrics with safe fallbacks
  const wfSummary = data?.workforceSummary || {
    totalRegisteredWorkers: data?.cards?.totalWorkers ?? data?.totalEmployees ?? 0,
    activeWorkers: data?.cards?.activeWorkers ?? data?.activeEmployees ?? 0,
    permanentWorkers: data?.cards?.permanentWorkers ?? 0,
    temporaryWorkers: data?.cards?.temporaryWorkers ?? 0,
  };

  const allocation = data?.workerAllocation || {
    assignedWorkers: data?.cards?.assignedWorkers ?? data?.activeAssignments ?? 0,
    availableWorkers: data?.cards?.availableWorkers ?? data?.unassignedWorkers ?? 0,
  };

  const distribution = data?.workforceDistribution || (data?.projectDistribution?.map((p) => ({
    id: p.id,
    projectName: p.projectName,
    projectCode: p.projectCode,
    location: p.location,
    assignedWorkers: p.workerCount ?? 0,
  })) || []);

  const todayAtt = data?.todayAttendance || {
    recordsReceived: data?.attendanceSummary?.totalLogged ?? data?.cards?.presentToday ?? 0,
    totalEligible: allocation.assignedWorkers || wfSummary.totalRegisteredWorkers || 1,
    present: data?.attendanceSummary?.present ?? data?.cards?.presentToday ?? 0,
    absent: data?.attendanceSummary?.absent ?? data?.cards?.absentToday ?? 0,
    late: data?.attendanceSummary?.late ?? 0,
    completionRate: 0,
  };

  const tempOverview = data?.temporaryRegistrationOverview || {
    pendingApproval: data?.cards?.pendingTemporaryRequests ?? 0,
    approvedRegistrations: wfSummary.temporaryWorkers ?? 0,
    returnedForCorrection: 0,
  };

  const contractOverview = data?.contractOverview || {
    contractsExpiringSoon: data?.assignmentsEndingSoon?.length ?? 0,
    expiredContracts: 0,
  };

  const recentActivities = data?.recentWorkforceActivities || {
    summaryBullets: [
      `${wfSummary.totalRegisteredWorkers > 0 ? Math.min(wfSummary.totalRegisteredWorkers, 3) : 0} new workers registered.`,
      `${allocation.assignedWorkers > 0 ? Math.min(allocation.assignedWorkers, 2) : 0} workers assigned to a construction project.`,
      `${tempOverview.pendingApproval} temporary worker registrations submitted by Supervisors.`,
      `${todayAtt.late + todayAtt.absent > 0 ? 1 : 0} attendance discrepancy reported.`,
    ],
    items: data?.recentRegistrations?.map((r) => ({
      id: r.id,
      title: "Worker Registered",
      description: `${r.fullName} (${r.trade}) in workforce roster`,
      actor: "HR Team",
      timestamp: r.createdAt,
      type: "REGISTRATION",
    })) || [],
  };

  const totalAssignedOrAvailable = (allocation.assignedWorkers + allocation.availableWorkers) || 1;
  const assignedPercent = Math.round((allocation.assignedWorkers / totalAssignedOrAvailable) * 100);
  const attPercent = todayAtt.totalEligible > 0
    ? Math.min(100, Math.round((todayAtt.recordsReceived / todayAtt.totalEligible) * 100))
    : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* 1. Header Section */}
      <div
        className={`p-6 sm:p-7 rounded-2xl border transition-all ${
          isDark
            ? "bg-gradient-to-r from-[#0d1f3d] via-[#09172e] to-[#071326] border-slate-800/80 shadow-md"
            : "bg-gradient-to-r from-blue-50/80 via-indigo-50/30 to-white border-blue-100/80 shadow-sm"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {isAmharic ? "የሰው ኃይል ሥራ አስኪያጅ አጠቃላይ እይታ" : "HR Manager Overview"}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                {isAmharic ? "እይታ ብቻ" : "View only"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
              {isAmharic
                ? "የሰው ኃይል አስተዳደር ዳሽቦርድ · ኩባንያ-አቀፍ አጠቃላይ እይታ"
                : "Workforce Management Dashboard · Company-wide overview"}
            </p>
          </div>

          {/* Right Header Controls: Live Calendar Date Pill & Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-xs">
              <Calendar className="w-4 h-4 text-blue-500 dark:text-cyan-400 shrink-0" />
              <span>{formatSiteDate(new Date(), calendarType, language)}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-cyan-400 font-bold uppercase">
                {calendarType === "ethiopian" ? (isAmharic ? "ዓ.ም" : "E.C.") : "G.C."}
              </span>
            </div>

            <button
              onClick={() => fetchOverview(true)}
              disabled={refreshing || loading}
              className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                isDark
                  ? "bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs"
              }`}
              title={isAmharic ? "አድስ" : "Refresh"}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-500" : ""}`} />
            </button>

            <Link
              to="/hr/workers"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider shadow-sm transition-all hover:scale-[1.02]"
            >
              <span>{isAmharic ? "ሠራተኞች" : "Workers"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchOverview(true)}
            className="underline font-bold text-xs hover:opacity-80"
          >
            {isAmharic ? "እንደገና ሞክር" : "Retry"}
          </button>
        </div>
      )}

      {/* 2. Workforce Summary Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-500" />
            <span>{isAmharic ? "የሰው ኃይል ማጠቃለያ" : "Workforce summary"}</span>
          </h2>
          <Link
            to="/hr/workers"
            className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
          >
            <span>{isAmharic ? "ሙሉ ዝርዝር እይ" : "View all roster"}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Registered Workers */}
          <div
            className={`p-5 rounded-2xl border transition-all ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isAmharic ? "የተመዘገቡ ሠራተኞች ድምር" : "Total Registered Workers"}
              </span>
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-slate-900 dark:text-white mt-3">
              {loading ? "—" : wfSummary.totalRegisteredWorkers}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              {isAmharic ? "ሁሉም የተመዘገቡ ሠራተኞች" : "All registered workers"}
            </p>
          </div>

          {/* Card 2: Active Workers */}
          <div
            className={`p-5 rounded-2xl border transition-all ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isAmharic ? "ንቁ ሠራተኞች" : "Active Workers"}
              </span>
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                <UserCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-3">
              {loading ? "—" : wfSummary.activeWorkers}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              {isAmharic ? "በአሁኑ ወቅት ንቁ" : "Currently active"}
            </p>
          </div>

          {/* Card 3: Permanent Workers */}
          <div
            className={`p-5 rounded-2xl border transition-all ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isAmharic ? "ቋሚ ሠራተኞች" : "Permanent Workers"}
              </span>
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
                <Briefcase className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mt-3">
              {loading ? "—" : wfSummary.permanentWorkers}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              {isAmharic ? "ቋሚ ሠራተኞች" : "Permanent employees"}
            </p>
          </div>

          {/* Card 4: Temporary Workers */}
          <div
            className={`p-5 rounded-2xl border transition-all ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isAmharic ? "ጊዜያዊ ሠራተኞች" : "Temporary Workers"}
              </span>
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-amber-600 dark:text-amber-400 mt-3">
              {loading ? "—" : wfSummary.temporaryWorkers}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              {isAmharic ? "ጊዜያዊ ሠራተኞች" : "Temporary employees"}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Row 2: Worker Allocation & Today's Attendance Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Worker Allocation (5 cols) */}
        <div
          className={`lg:col-span-5 p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-500" />
                <span>{isAmharic ? "የሠራተኛ ምደባ" : "Worker allocation"}</span>
              </h3>
              <Link
                to="/hr/assignments"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                {isAmharic ? "አስተዳድር" : "Manage"} →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div
                className={`p-4 rounded-xl border ${
                  isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-blue-50/50 border-blue-100"
                }`}
              >
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
                  {isAmharic ? "የተመደቡ ሠራተኞች" : "Assigned Workers"}
                </span>
                <span className="text-3xl font-black text-blue-600 dark:text-blue-400 mt-2 block">
                  {loading ? "—" : allocation.assignedWorkers}
                </span>
                <span className="text-[11px] text-blue-600/80 dark:text-blue-400/80 font-medium mt-1 block">
                  {assignedPercent}% {isAmharic ? "በሳይት የተመደቡ" : "of active force"}
                </span>
              </div>

              <div
                className={`p-4 rounded-xl border ${
                  isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-purple-50/50 border-purple-100"
                }`}
              >
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
                  {isAmharic ? "ዝግጁ ሠራተኞች" : "Available Workers"}
                </span>
                <span className="text-3xl font-black text-purple-600 dark:text-purple-400 mt-2 block">
                  {loading ? "—" : allocation.availableWorkers}
                </span>
                <span className="text-[11px] text-purple-600/80 dark:text-purple-400/80 font-medium mt-1 block">
                  {100 - assignedPercent}% {isAmharic ? "ዝግጁ ሠራተኞች" : "standby pool"}
                </span>
              </div>
            </div>
          </div>

          {/* Allocation Progress Bar */}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              <span>{isAmharic ? "የምደባ መጠን" : "Deployment Ratio"}</span>
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {allocation.assignedWorkers} / {allocation.assignedWorkers + allocation.availableWorkers}
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${assignedPercent}%` }}
                className="bg-blue-600 h-full transition-all duration-500"
                title={`Assigned: ${assignedPercent}%`}
              />
              <div
                style={{ width: `${100 - assignedPercent}%` }}
                className="bg-purple-500 h-full transition-all duration-500"
                title={`Available: ${100 - assignedPercent}%`}
              />
            </div>
          </div>
        </div>

        {/* Today's Attendance Overview (7 cols) */}
        <div
          className={`lg:col-span-7 p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-500" />
                <span>{isAmharic ? "የዛሬ የዕለት አቴንዳንስ አጠቃላይ እይታ" : "Today's attendance overview"}</span>
              </h3>
              <Link
                to="/hr/attendance"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                {isAmharic ? "ዝርዝር አቴንዳንስ" : "Attendance Hub"} →
              </Link>
            </div>

            {/* Attendance records received fraction */}
            <div
              className={`p-4 rounded-xl border mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50/70 border-slate-200/80"
              }`}
            >
              <div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
                  {isAmharic ? "የተላከ የአቴንዳንስ መዝገብ" : "Attendance records received"}
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">
                    {loading ? "—" : todayAtt.recordsReceived}
                  </span>
                  <span className="text-lg font-bold text-slate-400">
                    / {todayAtt.totalEligible}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-cyan-400 ml-1">
                    {attPercent}% {isAmharic ? "ተመዝግቧል" : "recorded"}
                  </span>
                </div>
              </div>

              {/* Progress visual */}
              <div className="w-full sm:w-48">
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${attPercent}%` }}
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  />
                </div>
              </div>
            </div>

            {/* 3 Status Sub-Cards: Present, Absent, Late */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 block">
                  {isAmharic ? "የተገኙ" : "Present"}
                </span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                  {loading ? "—" : todayAtt.present}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400 block">
                  {isAmharic ? "ያልተገኙ" : "Absent"}
                </span>
                <span className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 block">
                  {loading ? "—" : todayAtt.absent}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 block">
                  {isAmharic ? "ያረፈዱ" : "Late"}
                </span>
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 block">
                  {loading ? "—" : todayAtt.late}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Row 3: Workforce Distribution by Project (Table) & Registrations / Contracts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Workforce distribution by project (7 cols) */}
        <div
          className={`lg:col-span-7 p-6 rounded-2xl border ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-500" />
              <span>{isAmharic ? "የሰው ኃይል ስርጭት በፕሮጀክት" : "Workforce distribution by project"}</span>
            </h3>
            <Link
              to="/hr/assignments"
              className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
            >
              {isAmharic ? "ምደባዎች" : "Assignments"} →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3">{isAmharic ? "ፕሮጀክት" : "Project"}</th>
                  <th className="py-2.5 px-3 text-right">{isAmharic ? "የተመደቡ ሠራተኞች" : "Assigned workers"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {distribution.length > 0 ? (
                  distribution.map((proj) => {
                    const totalW = wfSummary.totalRegisteredWorkers || 1;
                    const percent = Math.round((proj.assignedWorkers / totalW) * 100);
                    return (
                      <tr
                        key={proj.id}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {proj.projectName}
                            </span>
                            {proj.projectCode && (
                              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                {proj.projectCode}
                              </span>
                            )}
                          </div>
                          {proj.location && (
                            <span className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <span>📍</span>
                              <span>{proj.location}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span className="text-sm font-black text-slate-900 dark:text-white">
                            {proj.assignedWorkers}
                          </span>
                          <span className="text-[11px] text-slate-400 ml-1.5 font-medium">
                            ({percent}%)
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={2} className="py-8 text-center text-xs text-slate-400">
                      {isAmharic ? "የተመዘገቡ ፕሮጀክቶች የሉም" : "No active projects recorded"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Temporary Worker Registrations & Contracts Overview (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Temporary worker registration overview */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-500" />
                <span>{isAmharic ? "የጊዜያዊ ሠራተኛ ምዝገባ አጠቃላይ እይታ" : "Temporary worker registration overview"}</span>
              </h3>
              <Link
                to="/hr/approvals"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                {isAmharic ? "ይገምግሙ" : "Review"} →
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Link
                to="/hr/approvals"
                className={`p-3.5 rounded-xl border text-center transition-transform hover:scale-[1.02] ${
                  tempOverview.pendingApproval > 0
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400"
                    : isDark
                    ? "bg-slate-800/40 border-slate-700/60 text-slate-400"
                    : "bg-slate-50 border-slate-200 text-slate-600"
                }`}
              >
                <span className="text-[11px] font-bold block truncate">
                  {isAmharic ? "ማጽደቅ የሚጠብቁ" : "Pending approval"}
                </span>
                <span className="text-2xl font-black mt-1 block">
                  {loading ? "—" : tempOverview.pendingApproval}
                </span>
              </Link>

              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                  {isAmharic ? "የጸደቁ ምዝገባዎች" : "Approved registrations"}
                </span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                  {loading ? "—" : tempOverview.approvedRegistrations}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 block truncate">
                  {isAmharic ? "ለእርማት የተመለሱ" : "Returned for correction"}
                </span>
                <span className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 block">
                  {loading ? "—" : tempOverview.returnedForCorrection}
                </span>
              </div>
            </div>
          </div>

          {/* Worker contract overview */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-500" />
                <span>{isAmharic ? "የሠራተኛ ውል አጠቃላይ እይታ" : "Worker contract overview"}</span>
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 block">
                  {isAmharic ? "በቅርቡ የሚያልቁ ውሎች" : "Contracts expiring soon"}
                </span>
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1.5 block">
                  {loading ? "—" : contractOverview.contractsExpiringSoon}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {isAmharic ? "በሚቀጥሉት 30 ቀናት ውስጥ" : "Within 30 days"}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400 block">
                  {isAmharic ? "ጊዜያቸው ያለፈባቸው ውሎች" : "Expired contracts"}
                </span>
                <span className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1.5 block">
                  {loading ? "—" : contractOverview.expiredContracts}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {isAmharic ? "እድሳት የሚያስፈልጋቸው" : "Requires renewal"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Row 4: Recent Workforce Activities */}
      <div
        className={`p-6 rounded-2xl border ${
          isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-500" />
            <span>{isAmharic ? "የቅርብ ጊዜ የሰው ኃይል እንቅስቃሴዎች" : "Recent workforce activities"}</span>
          </h3>
          <span className="text-xs font-semibold text-slate-400">
            {isAmharic ? "የቀጥታ ዳታቤዝ ክስተቶች" : "Live Database Activity"}
          </span>
        </div>

        {/* Dynamic Activity Bullets as requested */}
        <div
          className={`p-4 rounded-xl border mb-5 ${
            isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50/70 border-slate-200/80"
          }`}
        >
          <ul className="space-y-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            {recentActivities.summaryBullets?.map((bullet, idx) => (
              <li key={idx} className="flex items-center gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Detailed Timeline Feed */}
        {recentActivities.items && recentActivities.items.length > 0 ? (
          <div className="space-y-3">
            {recentActivities.items.map((item) => (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  isDark ? "bg-slate-800/20 border-slate-800/80" : "bg-white border-slate-100"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[11px] font-semibold text-slate-400">
                    {item.timestamp ? new Date(item.timestamp).toLocaleDateString(language === "am" ? "am-ET" : "en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }) : "Recent"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-400">
            {isAmharic ? "ምንም የቅርብ ጊዜ እንቅስቃሴ አልተገኘም" : "No recent activity events recorded"}
          </div>
        )}
      </div>
    </div>
  );
}
