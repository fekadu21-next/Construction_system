import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  HardHat,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";
import {
  ACTIVITY_STATUS_STYLES,
  LOG_STATUS_STYLES,
  PRIORITY_STYLES,
  ProgressBar,
  Badge,
  EmptyState,
  label,
  formatDate,
} from "../../components/schedule/scheduleUi.jsx";

function MetricCard({ icon: Icon, title, value, hint, tone, isDark }) {
  const tones = {
    blue: "from-blue-500/15 to-blue-500/5 text-blue-600 dark:text-blue-400 border-blue-200/70 dark:border-blue-900/60",
    emerald:
      "from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-900/60",
    amber:
      "from-amber-500/15 to-amber-500/5 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-900/60",
    rose: "from-rose-500/15 to-rose-500/5 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-900/60",
  };
  return (
    <div
      className={`p-4 rounded-2xl border bg-gradient-to-br ${tones[tone]} ${
        isDark ? "bg-[#0d1c33]" : "bg-white shadow-xs"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className={`h-9 w-9 rounded-xl bg-white/70 dark:bg-slate-900/60 flex items-center justify-center ${tones[tone].split(" ").find((c) => c.startsWith("text-"))}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">{value}</span>
      </div>
      <p className="mt-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">{title}</p>
      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{hint}</p>
    </div>
  );
}

function ActivityRow({ activity, isDark }) {
  const dueSoon = activity.isOverdue;
  return (
    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <Badge className={ACTIVITY_STATUS_STYLES[activity.status]}>{label(activity.status)}</Badge>
            <Badge className={PRIORITY_STYLES[activity.priority]}>{activity.priority}</Badge>
            {activity.myAcceptance?.isLead && (
              <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800">
                Lead
              </Badge>
            )}
            {!activity.dependenciesReady && (
              <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                <Clock className="w-2.5 h-2.5" /> Waiting
              </Badge>
            )}
          </div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{activity.title}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {activity.project.projectCode} · {activity.project.projectName}
            {activity.milestone ? ` · ${activity.milestone.milestoneName}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to={`/site-engineer/activities?activityId=${activity.id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            Open <ArrowRight className="w-3 h-3" />
          </Link>
          {activity.canLog && (
            <Link
              to={`/site-engineer/site-diary?activityId=${activity.id}&log=1`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold"
            >
              Log work
            </Link>
          )}
          {activity.myAcceptance?.acceptanceStatus !== "ACCEPTED" && (
            <Link
              to={`/site-engineer/activities?activityId=${activity.id}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
            >
              Accept
            </Link>
          )}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <ProgressBar
          value={activity.progressPercent}
          tone={activity.status === "BLOCKED" ? "rose" : activity.progressPercent >= 100 ? "emerald" : "blue"}
          className="flex-1"
        />
        <span className={`text-[11px] font-semibold whitespace-nowrap ${dueSoon ? "text-rose-600" : "text-slate-500"}`}>
          Due {formatDate(activity.plannedEndDate)}
        </span>
      </div>
      {(activity.pendingLogsCount > 0 || activity.returnedLogsCount > 0) && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {activity.pendingLogsCount > 0 && (
            <Badge className={LOG_STATUS_STYLES.PENDING_REVIEW}>{activity.pendingLogsCount} log awaiting PM review</Badge>
          )}
          {activity.returnedLogsCount > 0 && (
            <Badge className={LOG_STATUS_STYLES.RETURNED}>{activity.returnedLogsCount} log returned</Badge>
          )}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const result = await siteEngineerService.getDashboardOverview();
    if (result.success) {
      setData(result.data);
      setError("");
    } else {
      setError(result.error || "Unable to load dashboard.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = data?.summaryMetrics || {};
  const todayWork = data?.todayActivities || [];
  const attention = useMemo(() => {
    const awaiting = (data?.awaitingAcceptance || []).map((activity) => ({ type: "ACCEPT", activity }));
    const returned = (data?.returnedLogs || []).map((log) => ({ type: "RETURNED", log }));
    return [...awaiting, ...returned].slice(0, 5);
  }, [data]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <div className={`p-5 sm:p-6 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" /> {formatDate(data?.today || new Date())}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {greeting}, {user?.fullName?.split(" ")[0] || "Engineer"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Here is what needs your attention on site today.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={load}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
            <Link
              to="/site-engineer/activities"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20"
            >
              <ClipboardList className="w-3.5 h-3.5" /> My Activities
            </Link>
          </div>
        </div>
      </div>

      {loading ? (
        <PageLoadingSkeleton
          isDark={isDark}
          kpiLabels={["Active activities", "Awaiting acceptance", "Logs needing attention", "Assigned projects"]}
          message="Loading today's site picture..."
        />
      ) : error ? (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={load} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              icon={HardHat}
              title="Active activities"
              value={metrics.activeActivities ?? 0}
              hint="Currently in progress"
              tone="emerald"
              isDark={isDark}
            />
            <MetricCard
              icon={Clock}
              title="Awaiting acceptance"
              value={metrics.awaitingAcceptance ?? 0}
              hint="Assignments to confirm"
              tone="amber"
              isDark={isDark}
            />
            <MetricCard
              icon={ShieldAlert}
              title="Logs needing attention"
              value={(metrics.pendingReviewLogs ?? 0) + (metrics.returnedLogs ?? 0)}
              hint={`${metrics.returnedLogs ?? 0} returned by PM`}
              tone="rose"
              isDark={isDark}
            />
            <MetricCard
              icon={Building2}
              title="Assigned projects"
              value={metrics.assignedProjects ?? 0}
              hint={`${metrics.overdue ?? 0} overdue activities`}
              tone="blue"
              isDark={isDark}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className={`xl:col-span-2 p-4 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">Today&apos;s work</h2>
                  <p className="text-[11px] text-slate-500">Activities that need action at the site today.</p>
                </div>
                <Link to="/site-engineer/activities" className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline">
                  View all
                </Link>
              </div>
              {todayWork.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Nothing urgent today"
                  description="You have no active or due activities right now. Check My Activities for upcoming assignments."
                  isDark={isDark}
                />
              ) : (
                <div className="space-y-2.5">
                  {todayWork.map((activity) => (
                    <ActivityRow key={activity.id} activity={activity} isDark={isDark} />
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
                <h2 className="text-sm font-black text-slate-900 dark:text-white mb-1">Needs your attention</h2>
                <p className="text-[11px] text-slate-500 mb-3">Assignments to accept and logs returned for correction.</p>
                {attention.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">You are all caught up.</p>
                ) : (
                  <div className="space-y-2">
                    {attention.map((item, index) =>
                      item.type === "ACCEPT" ? (
                        <Link
                          key={`accept-${item.activity.id}-${index}`}
                          to={`/site-engineer/activities?activityId=${item.activity.id}`}
                          className={`block p-2.5 rounded-xl border hover:border-emerald-400 transition-colors ${
                            isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              {item.activity.title}
                            </span>
                            <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                              Accept
                            </Badge>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5">{item.activity.project.projectCode}</p>
                        </Link>
                      ) : (
                        <Link
                          key={`log-${item.log.id}-${index}`}
                          to={`/site-engineer/site-diary?activityId=${item.log.activity.id}`}
                          className={`block p-2.5 rounded-xl border hover:border-rose-400 transition-colors ${
                            isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              {item.log.activity.title}
                            </span>
                            <Badge className={LOG_STATUS_STYLES.RETURNED}>Returned</Badge>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                            {item.log.reviewNotes || "Correct and resubmit your log."}
                          </p>
                        </Link>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">Upcoming milestones</h2>
                  <CalendarDays className="w-4 h-4 text-slate-400" />
                </div>
                {(data?.upcomingMilestones || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">No milestones due in the next 14 days.</p>
                ) : (
                  <div className="space-y-2">
                    {data.upcomingMilestones.map((milestone) => (
                      <div key={milestone.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {milestone.milestoneName}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {milestone.project.projectCode} · due {formatDate(milestone.dueDate)}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                          {milestone.progressPercent}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {(metrics.overdue ?? 0) > 0 && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {metrics.overdue} activit{metrics.overdue === 1 ? "y is" : "ies are"} overdue. Report blockers or update progress from My Activities.
            </div>
          )}
        </>
      )}
    </div>
  );
}
