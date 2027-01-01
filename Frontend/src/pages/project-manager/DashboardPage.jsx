import { useCallback, useState, useEffect } from "react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { filterUpcomingMilestonesOnly } from "../../utils/pmHelpers.js";
import OverviewWelcomeCard from "../../components/project-manager/overview/OverviewWelcomeCard.jsx";
import OverviewKpiCards from "../../components/project-manager/overview/OverviewKpiCards.jsx";
import OverviewQuickNav from "../../components/project-manager/overview/OverviewQuickNav.jsx";
import UpcomingMilestonesCard from "../../components/project-manager/overview/UpcomingMilestonesCard.jsx";
import PendingRequestsCard from "../../components/project-manager/overview/PendingRequestsCard.jsx";
import ProjectDetailsModal from "../../components/project-manager/projects/ProjectDetailsModal.jsx";

export default function DashboardPage() {
  const { isDark } = useTheme();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [staleAt, setStaleAt] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);

  const fetchDashboardData = useCallback(async ({ force = false } = {}) => {
    setError("");
    try {
      const res = await projectManagerService.getDashboardOverview({ force });
      if (res.success) {
        setData(res.data);
        setStaleAt(res.isStale ? res.cachedAt || Date.now() : null);
      } else {
        setError(res.error || "Unable to fetch project manager overview data");
      }
    } catch {
      setError("Failed to communicate with project manager service.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await projectManagerService.getDashboardOverview();
        if (!active) return;
        if (res.success) {
          setData(res.data);
          setStaleAt(res.isStale ? res.cachedAt || Date.now() : null);
        } else {
          setError(res.error || "Unable to fetch project manager overview data");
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
  const pendingRequests = data?.pendingRequests || data?.pendingMaterialRequests || [];

  const handleViewProject = async (project) => {
    if (!project) return;
    setSelectedProject(project);
    try {
      const res = await projectManagerService.getProjectById(project.id);
      if (res?.success && res.data) {
        setSelectedProject(res.data);
      }
    } catch {
      // Keep showing the overview payload if detail refresh fails.
    }
  };

  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">âš ï¸</span>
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
            Offline â€” showing the last saved overview from{" "}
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

      <OverviewQuickNav isDark={isDark} />

      {loading && !data ? (
        <div
          className={`rounded-2xl border p-12 flex flex-col items-center justify-center text-slate-500 ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="w-7 h-7 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mb-2" />
          <span className="text-xs font-semibold">Loading overview data...</span>
        </div>
      ) : (
        <>
          <UpcomingMilestonesCard milestones={upcomingMilestones} isDark={isDark} />

          <PendingRequestsCard requests={pendingRequests} isDark={isDark} />
        </>
      )}

      <ProjectDetailsModal
        project={selectedProject}
        requests={[]}
        onClose={() => setSelectedProject(null)}
        isDark={isDark}
      />
    </div>
  );
}
