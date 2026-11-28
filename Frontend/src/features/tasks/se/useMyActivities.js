import { useCallback, useMemo, useState } from "react";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { mapTask } from "../../../services/mappers/index.js";
import { isActivityOverdue } from "../../../lib/schedule.js";
import { SE_TABS } from "../constants.js";

const EMPTY = [];
const extractTasks = (data) => data?.tasks ?? (Array.isArray(data) ? data : EMPTY);

export function useMyActivities() {
  const [projectId, setProjectId] = useState("ALL");
  const [priority, setPriority] = useState("ALL");

  const fetchTasks = useCallback(async () => {
    const res = await siteEngineerService.getTasks();
    return res?.success ? { success: true, data: extractTasks(res.data).map(mapTask) } : res;
  }, []);
  const query = useAsyncData(fetchTasks, "Failed to load your activities.", {
    cacheKey: "se:activities",
  });
  const tasks = query.data ?? EMPTY;

  const byTab = useMemo(() => {
    const filtered = tasks.filter(
      (t) => (projectId === "ALL" || t.projectId === projectId) && (priority === "ALL" || t.priority === priority)
    );
    return Object.fromEntries(SE_TABS.map((tab) => [tab.id, filtered.filter((t) => tab.stages.includes(t.stage))]));
  }, [tasks, projectId, priority]);

  const kpis = useMemo(() => {
    // Rejected or cancelled work is no longer the engineer's responsibility.
    const mine = tasks.filter((t) => t.stage !== "REJECTED" && t.stage !== "CANCELLED");
    const count = (...stages) => mine.filter((t) => stages.includes(t.stage)).length;
    return {
      total: mine.length,
      toAccept: count("PENDING_ACCEPTANCE"),
      active: count("ACCEPTED", "IN_PROGRESS"),
      overdue: mine.filter(isActivityOverdue).length,
    };
  }, [tasks]);

  return { query, byTab, kpis, projectId, priority, setProjectId, setPriority };
}