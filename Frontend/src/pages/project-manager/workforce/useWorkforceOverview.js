import { useCallback, useMemo, useState } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys } from "../../../lib/queryKeys.js";

export function useWorkforceOverview() {
  const { selectedProjectId: contextProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("assignments");
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [selectedTrade, setSelectedTrade] = useState("ALL");
  const [selectedAvailability, setSelectedAvailability] = useState("ALL");

  const fetchWorkforce = useCallback(
    () =>
      projectManagerService.getWorkforce(
        selectedProjectId !== "ALL" ? { projectId: selectedProjectId } : {}
      ),
    [selectedProjectId]
  );
  const query = useAsyncData(fetchWorkforce, "Failed to load workforce allocation records.", {
    cacheKey: pmKeys.workforce(selectedProjectId),
  });

  const planProjectId = selectedProjectId !== "ALL" ? selectedProjectId : contextProjectId;
  const fetchPlan = useCallback(
    () => projectManagerService.getPlanningResources(planProjectId, { category: "LABOR", status: "ACTIVE" }),
    [planProjectId]
  );
  const planQuery = useAsyncData(fetchPlan, "Failed to load planned labor.", {
    cacheKey: pmKeys.laborPlan(planProjectId),
    enabled: Boolean(planProjectId && activeTab === "plan"),
  });

  const workers = query.data?.workers || [];
  const summary = query.data?.summary || {};
  const projects = query.data?.projects || [];

  const uniqueTrades = useMemo(() => {
    const trades = new Set();
    workers.forEach((worker) => worker.trade && trades.add(worker.trade));
    return Array.from(trades).sort();
  }, [workers]);

  const filteredWorkers = useMemo(
    () =>
      workers.filter((worker) => {
        const matchesTrade = selectedTrade === "ALL" || worker.trade === selectedTrade;
        const matchesAvailability =
          selectedAvailability === "ALL" || worker.availability === selectedAvailability;
        return matchesTrade && matchesAvailability;
      }),
    [workers, selectedTrade, selectedAvailability]
  );

  const statistics = useMemo(() => {
    const totalAssigned = summary.totalWorkers ?? workers.length;
    const presentToday =
      summary.activeOnSiteToday ??
      workers.filter((w) => w.todayAttendance?.status === "PRESENT" || w.availability === "ON_SITE").length;
    const onLeaveToday = summary.onLeaveToday ?? workers.filter((w) => w.availability === "ON_LEAVE").length;
    return {
      totalAssigned,
      presentToday,
      onLeaveToday,
      absentToday: Math.max(0, totalAssigned - presentToday - onLeaveToday),
    };
  }, [summary, workers]);

  return {
    activeTab,
    setActiveTab,
    selectedProjectId,
    setSelectedProjectId,
    selectedTrade,
    setSelectedTrade,
    selectedAvailability,
    setSelectedAvailability,
    query,
    workers,
    filteredWorkers,
    projects,
    uniqueTrades,
    statistics,
    planQuery,
    plannedLabor: planQuery.data?.items || [],
  };
}