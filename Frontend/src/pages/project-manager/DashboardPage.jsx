import { useCallback, useState, useEffect } from "react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import {
  filterUpcomingMilestonesOnly,
  filterPendingMaterialRequestsOnly,
} from "../../utils/pmHelpers.js";
import OverviewWelcomeCard from "../../components/project-manager/overview/OverviewWelcomeCard.jsx";
import OverviewKpiCards from "../../components/project-manager/overview/OverviewKpiCards.jsx";
import OverviewNeedsAttention from "../../components/project-manager/overview/OverviewNeedsAttention.jsx";
import OverviewQuickNav from "../../components/project-manager/overview/OverviewQuickNav.jsx";
import UpcomingMilestonesCard from "../../components/project-manager/overview/UpcomingMilestonesCard.jsx";
import PendingMaterialRequestsCard from "../../components/project-manager/overview/PendingMaterialRequestsCard.jsx";

export default function DashboardPage() {
  const { isDark } = useTheme();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [staleAt, setStaleAt] = useState(null);
  const [pendingWorkLogs, setPendingWorkLogs] = useState(0);

  const fetchDashboardData = useCallback(async ({ force = true } = {}) => {
    setLoading(true);
    setError("");
    try {
      const [res, scheduleRes] = await Promise.all([
        projectManagerService.getDashboardOverview({ force }),
        projectManagerService.getScheduleActivities(),
      ]);
      if (res.success) {
        setData(res.data);
        setStaleAt(res.isStale ? res.cachedAt || Date.now() : null);
      } else {
        setError(res.error || "Unable to fetch project manager overview data");
      }
      if (scheduleRes.success) {
        setPendingWorkLogs(
          (scheduleRes.data || []).reduce((total, activity) => total + (activity.pendingLogsCount || 0), 0)
        );
      }
    } catch {
      setError("Failed to communicate with project manager service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [res, scheduleRes] = await Promise.all([
          projectManagerService.getDashboardOverview(),
          projectManagerService.getScheduleActivities(),
        ]);
        if (!active) return;
        if (res.success) {
          setData(res.data);
          setStaleAt(res.isStale ? res.cachedAt || Date.now() : null);
        } else {
          setError(res.error || "Unable to fetch project manager overview data");
        }
        if (scheduleRes.success) {
          setPendingWorkLogs(
            (scheduleRes.data || []).reduce((total, activity) => total + (activity.pendingLogsCount || 0), 0)
          );
        }
      } catch {
        if (active) setError("Failed to communicate with project manager service.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => fetchDashboardData();
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [fetchDashboardData]);

  const upcomingMilestones = filterUpcomingMilestonesOnly(data?.upcomingMilestones || []);
  const pendingRequests = filterPendingMaterialRequestsOnly(data?.pendingMaterialRequests || []);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto animate-pulse">
        <div
          className={`p-8 rounded-2xl border ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          }`}
        >
          <div className="h-8 w-72 bg-slate-200 dark:bg-slate-700 rounded-lg mb-3" />
          <div className="h-4 w-96 bg-slate-200 dark:bg-slate-700 rounded-md" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`p-6 rounded-2xl border h-24 ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-center py-12 text-slate-500">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mr-3" />
          <span className="text-sm font-semibold">Loading Project Manager Overview...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <h3 className="font-bold text-sm">Overview Error</h3>
            <p className="text-xs mt-0.5">{error}</p>
          </div>
        </div>
        <button
          onClick={() => fetchDashboardData()}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors"
        >
          Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {staleAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-amber-800 dark:text-amber-200">
          <p className="text-xs font-semibold">
            Offline — showing the last saved overview from{" "}
            {new Date(staleAt).toLocaleString()}. Changes may be out of date.
          </p>
          <button
            type="button"
            onClick={() => fetchDashboardData()}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
          >
            Try again
          </button>
        </div>
      )}

      <OverviewWelcomeCard isDark={isDark} />

      <OverviewKpiCards isDark={isDark} metrics={data?.summaryMetrics} />

      <OverviewNeedsAttention
        isDark={isDark}
        pendingWorkLogs={pendingWorkLogs}
        pendingMaterialRequests={pendingRequests.length}
      />

      <OverviewQuickNav isDark={isDark} />

      <UpcomingMilestonesCard milestones={upcomingMilestones} isDark={isDark} />

      <PendingMaterialRequestsCard requests={pendingRequests} isDark={isDark} />
    </div>
  );
}
