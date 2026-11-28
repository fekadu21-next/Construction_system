// pages/project-manager/dashboard/usePMDashboard.js
import { useCallback, useMemo } from "react";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useToast } from "../../../hooks/useToast.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { selectPMDashboard } from "./selectors.js";
import { useRequestDecisions } from "../../../features/material-requests/pm/useRequestDecisions.js";
import { pmKeys, pmScopes } from "../../../lib/queryKeys.js";

const DEFAULT_REVIEW_NOTES = {
  REVIEWED: "Acknowledged by Project Manager",
  FLAGGED: "Flagged for technical clarification",
};

export function usePMDashboard() {
  const fetchOverview = useCallback(() => projectManagerService.getDashboardOverview(), []);
  const query = useAsyncData(fetchOverview, "Failed to load dashboard.", { cacheKey: pmKeys.dashboard() });
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.dashboard, pmScopes.schedule, "mr"],
  });
  const { approve: approveRequest, decide: decideRequest } = useRequestDecisions(run);
  const view = useMemo(() => selectPMDashboard(query.data), [query.data]);

 const reviewReport = (report, { decision, notes }) => {
  const text = notes || DEFAULT_REVIEW_NOTES[decision];
  return run(
    () =>
      projectManagerService.reviewProgressReport(report.id, {
        reviewNotes: text,
        reviewerNotes: text,
        decision,
        status: decision,
      }),
    { success: "Report review saved.", failure: "Failed to review the report." }
  );
};
  return { query, view, toast, dismissToast: dismiss, busy, approveRequest, decideRequest, reviewReport };
}