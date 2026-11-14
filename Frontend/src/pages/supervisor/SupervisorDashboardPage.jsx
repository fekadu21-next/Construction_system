import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supervisorApi } from "../../services/supervisor/supervisorApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function SupervisorDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await supervisorApi.getDashboard();
      if (res.success) {
        setMetrics(res.data);
      } else {
        setError(res.error);
      }
    } catch {
      setError("Failed to load supervisor dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Loading site workforce overview...</span>
        </div>
      </div>
    );
  }

  const primaryProject = metrics?.assignedProjects?.[0];
  const workforce = metrics?.workforce || {};
  const totalAssigned = workforce.totalWorkers ?? 0;
  const presentCount = workforce.presentCount ?? 0;
  const lateCount = workforce.lateCount ?? 0;
  const absentCount = workforce.absentCount ?? 0;
  const pendingApprovalsCount = workforce.pendingTemporaryRegistrationsCount ?? 0;
  const attendanceStatus = workforce.attendanceCompletionStatus || "NOT_RECORDED";

  const getAttendanceStatusBadge = (status) => {
    switch (status) {
      case "APPROVED":
        return {
          label: "Approved by HR",
          bg: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
          dot: "bg-emerald-500",
        };
      case "SUBMITTED":
        return {
          label: "Submitted to HR",
          bg: "bg-blue-500/10 text-blue-500 border-blue-500/20",
          dot: "bg-blue-500",
        };
      case "IN_PROGRESS":
        return {
          label: "Draft in Progress",
          bg: "bg-amber-500/10 text-amber-500 border-amber-500/20",
          dot: "bg-amber-500",
        };
      default:
        return {
          label: "Not Yet Recorded Today",
          bg: "bg-slate-500/10 text-slate-400 border-slate-500/20",
          dot: "bg-slate-400",
        };
    }
  };

  const statusBadge = getAttendanceStatusBadge(attendanceStatus);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Welcome & Site Overview Banner */}
      <div
        className={`p-6 sm:p-7 rounded-2xl border transition-all ${
          isDark
            ? "bg-gradient-to-r from-[#0d1f3d] via-[#09172e] to-[#071326] border-slate-800/80 shadow-md"
            : "bg-gradient-to-r from-blue-50 via-indigo-50/40 to-white border-blue-100 shadow-sm"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wider uppercase bg-blue-600/15 text-blue-600 dark:text-cyan-400 border border-blue-500/30">
                Site Supervisor Desk
              </span>
              <span className="text-xs text-slate-400 font-medium">
                • Shift Date: <strong className="text-slate-700 dark:text-slate-200">{metrics?.todayDate || "Today"}</strong>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Hello, {user?.fullName || "Supervisor"}! 👋
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              Monitor daily site attendance, register temporary workers for HR authorization, and manage your assigned site workforce.
            </p>
          </div>

          {/* Quick Action Navigation Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/supervisor/attendance"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-600/25 transition-all hover:scale-[1.02]"
            >
              <span>⏱️</span>
              <span>Record Attendance</span>
            </Link>

            <Link
              to="/supervisor/workers?tab=temporary&action=register"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 transition-all hover:scale-[1.02]"
            >
              <span>👷</span>
              <span>Register Temp Worker</span>
            </Link>

            <Link
              to="/supervisor/workers"
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                isDark
                  ? "bg-slate-800/80 border-slate-700 hover:bg-slate-700 text-slate-200"
                  : "bg-white border-slate-300 hover:bg-slate-50 text-slate-700 shadow-xs"
              }`}
            >
              <span>👥</span>
              <span>View Site Workers</span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center justify-between shadow-xs">
          <span>⚠️ {error}</span>
          <button onClick={fetchDashboardData} className="underline font-bold text-xs hover:opacity-80">
            Retry
          </button>
        </div>
      )}

      {/* Assigned Site / Project Banner */}
      {primaryProject ? (
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-amber-500/20 to-blue-500/20 border border-amber-500/30 flex items-center justify-center text-2xl shrink-0">
              🏗️
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Site:</span>
                <h2 className="font-extrabold text-base text-slate-900 dark:text-white">{primaryProject.projectName}</h2>
                <span className="text-xs px-2 py-0.5 rounded-md font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  {primaryProject.projectCode}
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  Active Construction
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-3">
                <span>📍 Location: <strong>{primaryProject.location || "Addis Ababa Site"}</strong></span>
                <span>•</span>
                <span>Project Manager: <strong>{primaryProject.projectManager?.fullName || "Assigned PM"}</strong></span>
                <span>•</span>
                <span className="text-blue-500 dark:text-cyan-400 font-medium">Scoping: Only workers on this site are displayed</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${statusBadge.bg}`}>
              <span className={`w-2 h-2 rounded-full ${statusBadge.dot}`} />
              <span>Attendance: {statusBadge.label}</span>
            </span>
          </div>
        </div>
      ) : (
        <div className="p-5 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-sm flex items-start gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <h3 className="font-bold text-base">No Assigned Construction Site</h3>
            <p className="text-xs mt-1 text-amber-700 dark:text-amber-400">
              Your supervisor account has not been assigned to a project yet. Site operations, attendance tracking, and laborer registration will activate once you are assigned to a site by the General Manager.
            </p>
          </div>
        </div>
      )}

      {/* Exact 6 Core Metric Cards required by Specification */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Card 1: Assigned Workers */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800 hover:border-slate-700" : "bg-white border-slate-200/90 shadow-xs hover:border-blue-400"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Workers</span>
            <span className="text-base">👥</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{totalAssigned}</div>
          <p className="text-[11px] text-slate-400 mt-1">Authorized site workforce</p>
        </div>

        {/* Card 2: Present Today */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800 hover:border-emerald-500/40" : "bg-white border-slate-200/90 shadow-xs hover:border-emerald-400"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Present Today</span>
            <span className="text-base text-emerald-500">👷‍♂️</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-500">{presentCount}</div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
            {totalAssigned > 0 ? Math.round((presentCount / totalAssigned) * 100) : 0}% on site
          </p>
        </div>

        {/* Card 3: Late Today */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800 hover:border-amber-500/40" : "bg-white border-slate-200/90 shadow-xs hover:border-amber-400"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Late Today</span>
            <span className="text-base text-amber-500">⏱️</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-500">{lateCount}</div>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1">Delayed arrival</p>
        </div>

        {/* Card 4: Absent Today */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800 hover:border-rose-500/40" : "bg-white border-slate-200/90 shadow-xs hover:border-rose-400"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Absent Today</span>
            <span className="text-base text-rose-500">❌</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-500">{absentCount}</div>
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">Unreported absence</p>
        </div>

        {/* Card 5: Attendance Status */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800 hover:border-blue-500/40" : "bg-white border-slate-200/90 shadow-xs hover:border-blue-400"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Shift Status</span>
            <span className="text-base">📋</span>
          </div>
          <div className="text-xs font-black truncate text-slate-900 dark:text-white mt-1">
            {statusBadge.label}
          </div>
          <p className="text-[10px] text-slate-400 mt-1 truncate">Daily attendance sheet</p>
        </div>

        {/* Card 6: Pending Temp Registrations */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            pendingApprovalsCount > 0
              ? "bg-amber-500/10 border-amber-500/30"
              : isDark
              ? "bg-[#0b172d]/80 border-slate-800"
              : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Temp</span>
            <span className="text-base text-amber-500">⏳</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-500">{pendingApprovalsCount}</div>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1">Awaiting HR approval</p>
        </div>
      </div>

      {/* Main Grid: Shift Progress & Recent Workforce Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Attendance Overview & Quick Workflow */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Shift Attendance Progress */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Daily Site Attendance Progress</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Real-time ratio of present, late, and absent workers on {metrics?.todayDate || "today's shift"}
                </p>
              </div>
              <Link
                to="/supervisor/attendance"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Open Full Roster →
              </Link>
            </div>

            {totalAssigned > 0 ? (
              <div className="space-y-4">
                {/* Visual Progress Bar */}
                <div className="h-4 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  <div
                    style={{ width: `${(presentCount / totalAssigned) * 100}%` }}
                    className="bg-emerald-500 transition-all duration-500"
                    title={`Present: ${presentCount}`}
                  />
                  <div
                    style={{ width: `${(lateCount / totalAssigned) * 100}%` }}
                    className="bg-amber-500 transition-all duration-500"
                    title={`Late: ${lateCount}`}
                  />
                  <div
                    style={{ width: `${(absentCount / totalAssigned) * 100}%` }}
                    className="bg-rose-500 transition-all duration-500"
                    title={`Absent: ${absentCount}`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 text-center pt-2">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-xs font-bold text-emerald-500 block">Present: {presentCount}</span>
                    <span className="text-[10px] text-slate-400">
                      {totalAssigned > 0 ? Math.round((presentCount / totalAssigned) * 100) : 0}% of site
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <span className="text-xs font-bold text-amber-500 block">Late: {lateCount}</span>
                    <span className="text-[10px] text-slate-400">
                      {totalAssigned > 0 ? Math.round((lateCount / totalAssigned) * 100) : 0}% delayed
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                    <span className="text-xs font-bold text-rose-500 block">Absent: {absentCount}</span>
                    <span className="text-[10px] text-slate-400">
                      {totalAssigned > 0 ? Math.round((absentCount / totalAssigned) * 100) : 0}% absent
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                No active workers currently assigned to this construction site.
              </div>
            )}
          </div>

          {/* Quick Workforce Workflow Guidance */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">Supervisor Operational Workflow</h3>
            <p className="text-xs text-slate-400 mb-4">Guidelines for daily workforce recording and HR coordination</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200/80"}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-base">1️⃣</span>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Permanent Workers
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  HR registers and officially assigns workers to your site. You verify check-in/out and record attendance daily.
                </p>
              </div>

              <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200/80"}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-base">2️⃣</span>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Temporary Daily Workers
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Register daily laborers from My Site Workers. Once HR approves, they become authorized and appear in your eligible attendance list.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Recent Site Workforce Activity */}
        <div className="space-y-6">
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Recent Workforce Activity</h3>
                <p className="text-xs text-slate-400 mt-0.5">Latest site registrations & updates</p>
              </div>
              <span className="text-base">⚡</span>
            </div>

            <div className="space-y-3">
              {metrics?.recentWorkforceActivity && metrics.recentWorkforceActivity.length > 0 ? (
                metrics.recentWorkforceActivity.map((act) => {
                  const isApproved = act.status === "ACTIVE" || act.status === "APPROVED";
                  const isReturned = act.status === "RETURNED";
                  return (
                    <div
                      key={act.id}
                      className={`p-3 rounded-xl border flex items-start gap-3 transition-colors ${
                        isDark ? "bg-slate-800/30 border-slate-700/60 hover:bg-slate-800/60" : "bg-slate-50/70 border-slate-200/80 hover:bg-white"
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                        👷
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {act.workerName}
                          </h4>
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md ${
                              isApproved
                                ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                                : isReturned
                                ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                                : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                            }`}
                          >
                            {act.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {act.trade} • {act.workerCode}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {new Date(act.timestamp).toLocaleDateString()} {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  No recent workforce registration activity recorded for this site.
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/supervisor/workers?tab=temporary"
                className="w-full py-2 px-3 rounded-xl border border-blue-500/30 bg-blue-500/5 hover:bg-blue-500/10 text-blue-600 dark:text-cyan-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>View All Temporary Registrations</span>
                <span>→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
