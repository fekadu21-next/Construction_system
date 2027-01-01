import { useEffect, useState } from "react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { useAsyncData } from "../../hooks/useAsyncData.js";
import { queryKey } from "../../lib/queryCache.js";
import { filterUpcomingMilestonesOnly } from "../../utils/pmHelpers.js";
import OverviewWelcomeCard from "../../components/project-manager/overview/OverviewWelcomeCard.jsx";
import OverviewKpiCards from "../../components/project-manager/overview/OverviewKpiCards.jsx";
import OverviewQuickNav from "../../components/project-manager/overview/OverviewQuickNav.jsx";
import UpcomingMilestonesCard from "../../components/project-manager/overview/UpcomingMilestonesCard.jsx";
import PendingRequestsCard from "../../components/project-manager/overview/PendingRequestsCard.jsx";
import ProjectDetailsModal from "../../components/project-manager/projects/ProjectDetailsModal.jsx";

export default function DashboardPage() {
  const { isDark } = useTheme();
  const [selectedProject, setSelectedProject] = useState(null);

  const { data, loading, error, reload } = useAsyncData(
    () => projectManagerService.getDashboardOverview(),
    "Unable to fetch project manager overview data",
    { cacheKey: queryKey("pm:dashboard"), staleTime: 60_000 }
  );

  useEffect(() => {
    const handleOnline = () => reload();
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [reload]);

  const upcomingMilestones = filterUpcomingMilestonesOnly(data?.upcomingMilestones || []);
  const pendingRequests = data?.pendingRequests || data?.pendingMaterialRequests || [];

  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h3 className="font-bold text-sm">Overview Error</h3>
            <p className="text-xs mt-0.5">{error}</p>
          </div>
        </div>
        <button
          onClick={reload}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors"
        >
          Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">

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
