import { useState, useEffect } from "react";
import { supervisorApi } from "../../services/supervisor/supervisorApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { getActiveCalendarType, formatSiteDate } from "../../utils/ethiopianCalendar.js";

/* ─────────────────────────── small helpers ─────────────────────────── */
const card = (isDark) =>
  `rounded-2xl border ${isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-sm"
  }`;

const StatusDot = ({ color }) => (
  <span className={`inline-block w-2 h-2 rounded-full ${color} mr-1.5`} />
);

const attendanceStatusMeta = (status) => {
  switch (status) {
    case "APPROVED":
      return { label: "Approved by HR", color: "text-emerald-500", dot: "bg-emerald-500", ring: "border-emerald-500/30 bg-emerald-500/8" };
    case "SUBMITTED":
      return { label: "Submitted to HR", color: "text-teal-500", dot: "bg-teal-500", ring: "border-teal-500/30 bg-teal-500/8" };
    case "IN_PROGRESS":
      return { label: "Draft — In Progress", color: "text-amber-500", dot: "bg-amber-500", ring: "border-amber-500/30 bg-amber-500/8" };
    default:
      return { label: "Not Yet Recorded", color: "text-slate-400", dot: "bg-slate-400", ring: "border-slate-500/20 bg-slate-500/5" };
  }
};

const activityStatusMeta = (status) => {
  if (status === "ACTIVE" || status === "APPROVED")
    return { label: "Approved", cls: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" };
  if (status === "RETURNED")
    return { label: "Returned", cls: "bg-orange-500/10 text-orange-500 border-orange-500/20" };
  if (status === "REJECTED")
    return { label: "Rejected", cls: "bg-rose-500/10 text-rose-500 border-rose-500/20" };
  return { label: "Pending", cls: "bg-amber-500/10 text-amber-500 border-amber-500/20" };
};

const pct = (n, total) => (total > 0 ? Math.round((n / total) * 100) : 0);
const fmtTime = (d) => new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/* ─────────────────────────── component ─────────────────────────── */
export default function SupervisorDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { language } = useLanguage();

  const [calendarType, setCalendarType] = useState(() => getActiveCalendarType());
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Listen to calendar type changes dispatched from Settings
  useEffect(() => {
    const handleCalendarChange = () => {
      setCalendarType(getActiveCalendarType());
    };
    window.addEventListener("supervisor_calendar_change", handleCalendarChange);
    return () => window.removeEventListener("supervisor_calendar_change", handleCalendarChange);
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await supervisorApi.getDashboard();
      if (res.success) setMetrics(res.data);
      else setError(res.error || "Failed to load dashboard");
    } catch {
      setError("Failed to load supervisor dashboard data");
    } finally {
      setLoading(false);
    }
  };

  /* ── derived values ── */
  const project = metrics?.assignedProjects?.[0];
  const wf = metrics?.workforce || {};
  const total = wf.totalWorkers ?? 0;
  const present = wf.presentCount ?? 0;
  const late = wf.lateCount ?? 0;
  const absent = wf.absentCount ?? 0;
  const permanent = wf.permanentWorkers ?? 0;
  const temporary = wf.temporaryWorkers ?? 0;
  const pendingTmp = wf.pendingTemporaryRegistrationsCount ?? 0;
  const approvedTmp = wf.approvedTemporaryCount ?? 0;
  const returnedTmp = wf.returnedTemporaryCount ?? 0;
  const attStatus = attendanceStatusMeta(wf.attendanceCompletionStatus || "NOT_RECORDED");
  const activity = metrics?.recentWorkforceActivity || [];
  const todayFormatted = formatSiteDate(new Date(), calendarType, language);

  /* ── loading ── */
  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 border-[3px] border-teal-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Loading overview…</span>
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-7">

      {/* ══════════════════ HEADER ══════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
            Welcome back,{" "}
            <span className="text-teal-500">{user?.fullName || "Supervisor"}</span>
          </h1>
        </div>
      </div>

      {/* ── error ── */}
      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={fetchData} className="underline font-bold text-xs hover:opacity-70">Retry</button>
        </div>
      )}

      {/* ══════════════════ 4 KPI CARDS ══════════════════ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Assigned workers */}
        <div className={`rounded-2xl border bg-gradient-to-br from-teal-500/15 to-teal-500/5 border-teal-200/70 dark:border-teal-900/60 p-4 shadow-xs ${isDark ? "bg-[#0d1c33]" : "bg-white"}`}>
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">Assigned workers</span>
            <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
          </div>
          <div className={`mt-2 text-2xl font-black leading-tight tabular-nums ${isDark ? "text-white" : "text-slate-900"}`}>{total}</div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">Workers at your site</div>
        </div>

        {/* Present */}
        <div className={`rounded-2xl border bg-gradient-to-br from-emerald-500/15 to-emerald-500/5 border-emerald-200/70 dark:border-emerald-900/60 p-4 shadow-xs ${isDark ? "bg-[#0d1c33]" : "bg-white"}`}>
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">Present today</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div className={`mt-2 text-2xl font-black leading-tight tabular-nums ${isDark ? "text-white" : "text-slate-900"}`}>{present}</div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">Attendance recorded</div>
        </div>

        {/* Absent */}
        <div className={`rounded-2xl border bg-gradient-to-br from-rose-500/15 to-rose-500/5 border-rose-200/70 dark:border-rose-900/60 p-4 shadow-xs ${isDark ? "bg-[#0d1c33]" : "bg-white"}`}>
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">Absent today</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div className={`mt-2 text-2xl font-black leading-tight tabular-nums ${isDark ? "text-white" : "text-slate-900"}`}>{absent}</div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">Workers absent</div>
        </div>

        {/* Late */}
        <div className={`rounded-2xl border bg-gradient-to-br from-amber-500/15 to-amber-500/5 border-amber-200/70 dark:border-amber-900/60 p-4 shadow-xs ${isDark ? "bg-[#0d1c33]" : "bg-white"}`}>
          <div className="flex min-h-8 items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">Late today</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div className={`mt-2 text-2xl font-black leading-tight tabular-nums ${isDark ? "text-white" : "text-slate-900"}`}>{late}</div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">Late arrivals</div>
        </div>

      </div>

      {/* ══════════════════ MAIN GRID ══════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── LEFT column (2 / 3 width) ── */}
        <div className="lg:col-span-2 space-y-6">

          {/* ── Site Information ── */}
          <div className={`${card(isDark)} p-6`}>
            <h2 className={`text-sm font-bold uppercase tracking-widest mb-4 ${isDark ? "text-slate-200" : "text-slate-700"}`}>
              Site Information
            </h2>

            {project ? (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className={`${isDark ? "border-slate-700" : "border-slate-100"} border-b`}>
                    <th className="py-2 pr-6 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider w-40">Information</th>
                    <th className="py-2 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Details</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                  <tr>
                    <td className="py-3 pr-6 text-xs font-semibold text-slate-400">Project</td>
                    <td className={`py-3 text-sm font-semibold ${isDark ? "text-white" : "text-slate-800"}`}>
                      {project.projectName}
                      {project.projectCode && (
                        <span className="ml-2 text-[11px] font-mono px-2 py-0.5 rounded bg-teal-500/10 text-teal-500 border border-teal-500/20">
                          {project.projectCode}
                        </span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-6 text-xs font-semibold text-slate-400">Site location</td>
                    <td className={`py-3 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      {project.location || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-6 text-xs font-semibold text-slate-400">Assigned supervisor</td>
                    <td className={`py-3 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      {user?.fullName || "Current Supervisor"}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-6 text-xs font-semibold text-slate-400">Project manager</td>
                    <td className={`py-3 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      {project.projectManager?.fullName || "Assigned Project Manager"}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-6 text-xs font-semibold text-slate-400">Project status</td>
                    <td className="py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <StatusDot color="bg-emerald-500" />
                        {project.status || "In Progress"}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <div className="py-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto mb-3">
                  <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.962-.833-2.732 0L3.07 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">No assigned construction site</p>
                <p className="text-xs text-slate-400 mt-1">Contact the General Manager to assign you to a project.</p>
              </div>
            )}
          </div>

          {/* ── Today's Attendance Summary ── */}
          <div className={`${card(isDark)} p-6`}>
            <h2 className={`text-sm font-bold uppercase tracking-widest mb-5 ${isDark ? "text-slate-200" : "text-slate-700"}`}>
              Today's Attendance Summary
            </h2>

            {total > 0 ? (
              <div className="space-y-5">
                {/* Completion label */}
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Attendance completion</p>
                    <p className={`text-2xl font-black mt-1 ${isDark ? "text-white" : "text-slate-900"}`}>
                      {present + late} <span className="text-base font-semibold text-slate-400">/ {total} workers</span>
                    </p>
                  </div>
                  <span className={`text-xs font-bold px-3 py-1.5 rounded-full border ${attStatus.ring} ${attStatus.color}`}>
                    <StatusDot color={attStatus.dot} />
                    {attStatus.label}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="h-3 w-full rounded-full overflow-hidden flex gap-0.5" style={{ background: isDark ? "#1e293b" : "#f1f5f9" }}>
                  <div
                    style={{ width: `${pct(present, total)}%` }}
                    className="bg-emerald-500 rounded-l-full transition-all duration-700"
                  />
                  <div
                    style={{ width: `${pct(late, total)}%` }}
                    className="bg-amber-500 transition-all duration-700"
                  />
                  <div
                    style={{ width: `${pct(absent, total)}%` }}
                    className="bg-rose-500 rounded-r-full transition-all duration-700"
                  />
                </div>

                {/* Three stat chips */}
                <div className="grid grid-cols-3 gap-3">
                  <div className={`p-3.5 rounded-xl border text-center ${isDark ? "bg-emerald-500/8 border-emerald-500/20" : "bg-emerald-50 border-emerald-200"}`}>
                    <StatusDot color="bg-emerald-500" />
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">Present: {present}</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{pct(present, total)}% on site</p>
                  </div>
                  <div className={`p-3.5 rounded-xl border text-center ${isDark ? "bg-rose-500/8 border-rose-500/20" : "bg-rose-50 border-rose-200"}`}>
                    <StatusDot color="bg-rose-500" />
                    <span className="text-sm font-black text-rose-600 dark:text-rose-400">Absent: {absent}</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{pct(absent, total)}% absent</p>
                  </div>
                  <div className={`p-3.5 rounded-xl border text-center ${isDark ? "bg-amber-500/8 border-amber-500/20" : "bg-amber-50 border-amber-200"}`}>
                    <StatusDot color="bg-amber-500" />
                    <span className="text-sm font-black text-amber-600 dark:text-amber-400">Late: {late}</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{pct(late, total)}% delayed</p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-6 text-center">No workers assigned to this site today.</p>
            )}
          </div>

          {/* ── Workforce Distribution ── */}
          <div className={`${card(isDark)} p-6`}>
            <h2 className={`text-sm font-bold uppercase tracking-widest mb-4 ${isDark ? "text-slate-200" : "text-slate-700"}`}>
              Workforce Distribution
            </h2>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-700" : "border-slate-100"}`}>
                  <th className="py-2 pr-6 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Worker category</th>
                  <th className="py-2 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Total</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                <tr>
                  <td className={`py-3 pr-6 text-sm ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-teal-500" />
                      Permanent workers
                    </span>
                  </td>
                  <td className={`py-3 text-right text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{permanent}</td>
                </tr>
                <tr>
                  <td className={`py-3 pr-6 text-sm ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Temporary workers
                    </span>
                  </td>
                  <td className={`py-3 text-right text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{temporary}</td>
                </tr>
                <tr className={`font-bold ${isDark ? "bg-slate-800/50" : "bg-slate-50"}`}>
                  <td className={`py-3 pr-6 text-sm rounded-bl-lg ${isDark ? "text-slate-200" : "text-slate-800"}`}>Total</td>
                  <td className={`py-3 text-right text-sm rounded-br-lg ${isDark ? "text-white" : "text-slate-900"}`}>{total}</td>
                </tr>
              </tbody>
            </table>
          </div>

        </div>

        {/* ── RIGHT column (1 / 3 width) ── */}
        <div className="space-y-6">

          {/* ── Temporary Worker Registration Overview ── */}
          <div className={`${card(isDark)} p-6`}>
            <h2 className={`text-sm font-bold uppercase tracking-widest mb-5 ${isDark ? "text-slate-200" : "text-slate-700"}`}>
              Temporary worker registration overview
            </h2>

            <div className="space-y-3">
              {/* Pending */}
              <div className={`flex items-center justify-between p-3.5 rounded-xl border ${isDark ? "bg-amber-500/8 border-amber-500/20" : "bg-amber-50 border-amber-200"}`}>
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center">
                    <svg className="w-3.5 h-3.5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Pending HR approval</span>
                </div>
                <span className="text-xl font-black text-amber-500">{pendingTmp}</span>
              </div>

              {/* Approved */}
              <div className={`flex items-center justify-between p-3.5 rounded-xl border ${isDark ? "bg-emerald-500/8 border-emerald-500/20" : "bg-emerald-50 border-emerald-200"}`}>
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                    <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Approved registrations</span>
                </div>
                <span className="text-xl font-black text-emerald-500">{approvedTmp}</span>
              </div>

              {/* Returned */}
              <div className={`flex items-center justify-between p-3.5 rounded-xl border ${isDark ? "bg-orange-500/8 border-orange-500/20" : "bg-orange-50 border-orange-200"}`}>
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-orange-500/15 flex items-center justify-center">
                    <svg className="w-3.5 h-3.5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                    </svg>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Returned for correction</span>
                </div>
                <span className="text-xl font-black text-orange-500">{returnedTmp}</span>
              </div>
            </div>
          </div>

          {/* ── Recent Site Workforce Activity ── */}
          <div className={`${card(isDark)} p-6`}>
            <div className="flex items-center justify-between mb-5">
              <h2 className={`text-sm font-bold uppercase tracking-widest ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                Recent Site Workforce Activity
              </h2>
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${isDark ? "bg-teal-500/10" : "bg-teal-50"}`}>
                <svg className="w-3 h-3 text-teal-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                </svg>
              </div>
            </div>

            {activity.length > 0 ? (
              <ol className="relative space-y-4 pl-4 border-l-2 border-slate-200 dark:border-slate-700">
                {activity.map((act, i) => {
                  const meta = activityStatusMeta(act.status);
                  return (
                    <li key={act.id || i} className="relative">
                      {/* timeline dot */}
                      <span className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-white dark:bg-[#0b172d] border-2 border-teal-400" />

                      <div className={`ml-1 p-3 rounded-xl border transition-colors ${isDark ? "bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/60" : "bg-slate-50 border-slate-200 hover:bg-white"}`}>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-xs font-bold truncate ${isDark ? "text-slate-100" : "text-slate-800"}`}>
                            {act.workerName}
                          </span>
                          <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border flex-shrink-0 ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">{act.trade}</p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {formatSiteDate(act.timestamp, calendarType, language)} · {fmtTime(act.timestamp)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="py-8 text-center">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                  <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                  </svg>
                </div>
                <p className="text-xs text-slate-400 font-medium">No recent activity recorded</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
