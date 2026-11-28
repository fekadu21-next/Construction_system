// pages/site-engineer/dashboard/useSEDashboard.js
import { useCallback, useMemo } from "react";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useToast } from "../../../hooks/useToast.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { selectSEDashboard } from "./selectors.js";
import { seKeys, seScopes } from "../../../lib/queryKeys.js";

export function useSEDashboard() {
  const fetchOverview = useCallback(() => siteEngineerService.getDashboardOverview(), []);
  const query = useAsyncData(fetchOverview, "Failed to load dashboard.", { cacheKey: seKeys.dashboard() });
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [seScopes.dashboard, seScopes.activities],
  });
  const view = useMemo(() => selectSEDashboard(query.data), [query.data]);

  const saveTaskProgress = (task, payload) =>
    run(() => siteEngineerService.updateTaskProgress(task.id, payload), {
      success: "Task progress updated.",
      failure: "Failed to update the task.",
    });

  const submitForSignoff = (task) =>
    run(
      () =>
        siteEngineerService.updateTaskProgress(task.id, {
          progressPercent: task.progress,
          status: "UNDER_REVIEW",
          notes: "Work completed on site and submitted for Project Manager verification.",
        }),
      { success: "Task sent to the project manager for sign-off.", failure: "Failed to submit the task." }
    );

  return { query, view, toast, dismissToast: dismiss, busy, saveTaskProgress, submitForSignoff };
}