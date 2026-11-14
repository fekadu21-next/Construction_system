import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { hrApi } from "../../services/hr/hrApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function HRDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();

  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData(selectedDate);
  }, [selectedDate]);

  const fetchDashboardData = async (date) => {
    setLoading(true);
    setError("");
    try {
      const res = await hrApi.getOverview({ date });
      if (res.success && res.data) {
        setData(res.data);
      } else {
        const metricsRes = await hrApi.getMetrics();
        if (metricsRes.success) {
          setData(metricsRes.data);
        } else {
          setError(res.error || metricsRes.error || "Failed to load HR dashboard data");
        }
      }
    } catch {
      setError("Failed to load HR dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const cards = data?.cards || {
    totalWorkers: data?.totalEmployees || 0,
    activeWorkers: data?.activeEmployees || 0,
    permanentWorkers: 0,
    temporaryWorkers: 0,
    assignedWorkers: data?.activeAssignments || 0,
    availableWorkers: data?.unassignedWorkers || 0,
    pendingTemporaryRequests: data?.pendingTemporaryRequests || 0,
    activeAssignments: data?.activeAssignments || 0,
    unassignedWorkers: data?.unassignedWorkers || 0,
    presentToday: data?.presentToday || 0,
    absentToday: data?.absentToday || 0,
    missingAttendanceSubmissions: data?.missingAttendanceSubmissions || 0,
  };

  const attendanceSummary = data?.attendanceSummary || {
    present: cards.presentToday || 0,
    absent: cards.absentToday || 0,
    late: 0,
    halfDay: 0,
    onLeave: data?.onLeaveEmployees || 0,
    totalLogged: (cards.presentToday || 0) + (cards.absentToday || 0),
  };

  const projectDistribution = data?.projectDistribution || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Welcome Banner & Quick Action Shortcuts */}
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
                Human Resources Suite
              </span>
              <span className="text-xs text-slate-400 font-medium">
                • Shift Date: <strong className="text-slate-700 dark:text-slate-200">{selectedDate}</strong>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Welcome back, {user?.fullName || "HR Manager"}! 👋
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              Official workforce roster management, site project assignments, temporary worker approvals, and attendance verification.
            </p>
          </div>

          {/* Quick Action Navigation Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/hr/workers"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/25 transition-all hover:scale-[1.02]"
            >
              <span>👷</span>
              <span>Worker Roster</span>
            </Link>

            <Link
              to="/hr/approvals"
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all hover:scale-[1.02] ${
                cards.pendingTemporaryRequests > 0
                  ? "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/25"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              }`}
            >
              <span>📋</span>
              <span>Approvals ({cards.pendingTemporaryRequests || 0})</span>
            </Link>

            <Link
              to="/hr/assignments"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-indigo-600/25 transition-all hover:scale-[1.02]"
            >
              <span>🏗️</span>
              <span>Assignments</span>
            </Link>

            <Link
              to="/hr/attendance"
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                isDark
                  ? "bg-slate-800/80 border-slate-700 hover:bg-slate-700 text-slate-200"
                  : "bg-white border-slate-300 hover:bg-slate-50 text-slate-700 shadow-xs"
              }`}
            >
              <span>⏱️</span>
              <span>Attendance Hub</span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center justify-between shadow-xs">
          <span>⚠️ {error}</span>
          <button
            onClick={() => fetchDashboardData(selectedDate)}
            className="underline font-bold text-xs hover:opacity-80"
          >
            Retry
          </button>
        </div>
      )}

      {/* Core KPI Metrics Grid (Exactly aligned with Specification requirements) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* 1. Total Registered Workers */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Workers</span>
            <span className="text-base">👥</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            {cards.totalWorkers}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Total registered roster</p>
        </div>

        {/* 2. Active Workers */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Workers</span>
            <span className="text-base text-emerald-500">🟢</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-500">
            {cards.activeWorkers}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">Available for work</p>
        </div>

        {/* 3. Permanent & Temporary Workers */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Worker Types</span>
            <span className="text-base text-indigo-400">📜</span>
          </div>
          <div className="text-sm font-black text-slate-900 dark:text-white mt-1">
            <span className="text-indigo-500">{cards.permanentWorkers || Math.max(0, cards.totalWorkers - (cards.temporaryWorkers || 0))}</span> Perm
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-amber-500">{cards.temporaryWorkers || cards.pendingTemporaryRequests || 0}</span> Temp
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Workforce composition</p>
        </div>

        {/* 4. Workers Assigned to Projects */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned</span>
            <span className="text-base text-blue-500">🏗️</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-500">
            {cards.assignedWorkers || cards.activeAssignments}
          </div>
          <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-1">Deployed on sites</p>
        </div>

        {/* 5. Available Workers */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Available</span>
            <span className="text-base text-purple-400">✨</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-purple-500">
            {cards.availableWorkers || cards.unassignedWorkers}
          </div>
          <p className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold mt-1">Ready for assignment</p>
        </div>

        {/* 6. Pending Temporary Approvals */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            cards.pendingTemporaryRequests > 0
              ? "bg-amber-500/10 border-amber-500/30"
              : isDark
              ? "bg-[#0b172d]/80 border-slate-800"
              : "bg-white border-slate-200/90 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Approvals</span>
            <span className="text-base text-amber-500">📋</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-500">
            {cards.pendingTemporaryRequests}
          </div>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1">
            <Link to="/hr/approvals" className="hover:underline">
              {cards.pendingTemporaryRequests > 0 ? "Review requests →" : "All reviewed"}
            </Link>
          </p>
        </div>
      </div>

      {/* Missing Submissions Alert Notice */}
      {data?.missingSubmissionsList?.length > 0 && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="text-2xl shrink-0">⚠️</span>
            <div>
              <h4 className="font-bold text-sm text-amber-700 dark:text-amber-300">
                {data.missingSubmissionsList.length} Site(s) have not submitted daily attendance for {selectedDate}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily attendance is submitted by Site Supervisors. HR reviews submitted sheets to compute verified labor costs.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/hr/attendance"
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
            >
              Review Attendance →
            </Link>
          </div>
        </div>
      )}

      {/* Main Grid: Workforce Distribution & Daily Attendance Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Distribution by Project & Attendance Summary */}
        <div className="lg:col-span-2 space-y-6">
          {/* Workforce Distribution by Project */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Workforce Distribution by Project</h3>
                <p className="text-xs text-slate-400 mt-0.5">Active worker allocation across authorized construction sites</p>
              </div>
              <Link to="/hr/assignments" className="text-xs font-bold text-blue-500 dark:text-cyan-400 hover:underline">
                Manage Assignments →
              </Link>
            </div>

            {projectDistribution.length > 0 ? (
              <div className="space-y-3">
                {projectDistribution.map((proj) => {
                  const percent = cards.totalWorkers > 0 ? Math.round((proj.workerCount / cards.totalWorkers) * 100) : 0;
                  return (
                    <div
                      key={proj.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDark ? "bg-slate-800/30 border-slate-700/60" : "bg-slate-50/70 border-slate-200/80"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {proj.projectName}
                          </h4>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            {proj.projectCode}
                          </span>
                          {proj.hasSubmittedToday ? (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                              ✓ Submitted
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-500/10 text-amber-500 border border-amber-500/20">
                              Pending Sheet
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          📍 {proj.location} • Supervisor: {proj.supervisorName}
                        </p>
                        {/* Mini bar */}
                        <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mt-2 max-w-xs">
                          <div style={{ width: `${percent}%` }} className="bg-blue-600 h-full rounded-full" />
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-base font-black text-slate-900 dark:text-white">{proj.workerCount}</span>
                        <span className="text-xs text-slate-400 ml-1">workers ({percent}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                No active construction projects with deployed workforce recorded.
              </div>
            )}
          </div>

          {/* Attendance Summary */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Daily Attendance Summary</h3>
                <p className="text-xs text-slate-400 mt-0.5">Company-wide presence across all sites on {selectedDate}</p>
              </div>
              <Link to="/hr/attendance" className="text-xs font-bold text-blue-500 dark:text-cyan-400 hover:underline">
                View Detailed Sheet →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                <span className="text-xs font-bold text-emerald-500 block">Present</span>
                <span className="text-2xl font-black text-emerald-500 mt-1 block">{attendanceSummary.present}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
                <span className="text-xs font-bold text-amber-500 block">Late</span>
                <span className="text-2xl font-black text-amber-500 mt-1 block">{attendanceSummary.late}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-center">
                <span className="text-xs font-bold text-indigo-400 block">Half-Day</span>
                <span className="text-2xl font-black text-indigo-400 mt-1 block">{attendanceSummary.halfDay}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
                <span className="text-xs font-bold text-rose-500 block">Absent</span>
                <span className="text-2xl font-black text-rose-500 mt-1 block">{attendanceSummary.absent}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-center col-span-2 sm:col-span-1">
                <span className="text-xs font-bold text-blue-400 block">On Leave</span>
                <span className="text-2xl font-black text-blue-400 mt-1 block">{attendanceSummary.onLeave}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Expiring Contracts & HR Alerts */}
        <div className="space-y-6">
          {/* Expiring Contracts & HR Alerts */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>⏱️</span>
                  <span>Expiring Assignments & Alerts</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Ending within 14 days or requiring action</p>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500">
                {data?.assignmentsEndingSoon?.length || 0} Alerts
              </span>
            </div>

            <div className="space-y-3">
              {data?.assignmentsEndingSoon && data.assignmentsEndingSoon.length > 0 ? (
                data.assignmentsEndingSoon.map((a) => (
                  <div
                    key={a.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      isDark ? "bg-slate-800/30 border-slate-700/60" : "bg-slate-50 border-slate-200/80"
                    }`}
                  >
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{a.workerName}</h4>
                      <p className="text-[11px] text-slate-400 truncate">
                        {a.trade} • {a.projectName}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                        {a.daysRemaining} days left
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  ✓ No project assignments ending within the next 14 days.
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/hr/assignments"
                className="w-full py-2 px-3 rounded-xl border border-blue-500/30 bg-blue-500/5 hover:bg-blue-500/10 text-blue-600 dark:text-cyan-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Manage Project Assignments</span>
                <span>→</span>
              </Link>
            </div>
          </div>

          {/* Pending Temporary Approvals Card */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Temporary Worker Approvals</h3>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500">
                {cards.pendingTemporaryRequests} Pending
              </span>
            </div>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Supervisors register daily laborers on site. Once you approve, they become authorized and eligible for site attendance.
            </p>

            <Link
              to="/hr/approvals"
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all hover:scale-[1.02]"
            >
              <span>Review Temporary Requests ({cards.pendingTemporaryRequests || 0})</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
