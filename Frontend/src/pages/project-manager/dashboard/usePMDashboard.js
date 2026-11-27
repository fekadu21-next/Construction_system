// pages/project-manager/dashboard/usePMDashboard.js
import { useCallback, useMemo } from "react";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useToast } from "../../../hooks/useToast.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { selectPMDashboard } from "./selectors.js";

const DEFAULT_REVIEW_NOTES = {
  REVIEWED: "Acknowledged by Project Manager",
  FLAGGED: "Flagged for technical clarification",
};

export function usePMDashboard() {
  const fetchOverview = useCallback(() => projectManagerService.getDashboardOverview(), []);
  const query = useAsyncData(fetchOverview);
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({ toast: show, onDone: query.reload });
  const view = useMemo(() => selectPMDashboard(query.data), [query.data]);

  const approveRequest = (request) =>
    run(() => projectManagerService.approveMaterialRequest(request.id, "Approved via Project Manager Dashboard"), {
      success: `Requisition #${request.number} approved and sent to procurement.`,
      failure: "Failed to approve the request.",
    });

  const decideRequest = (request, { decision, notes, approvedItems }) => {
    const actions = {
      APPROVE: () => projectManagerService.approveMaterialRequest(request.id, notes),
      PARTIAL_APPROVE: () =>
        projectManagerService.partiallyApproveMaterialRequest(request.id, { approvedItems, notes }),
      REQUEST_CHANGES: () => projectManagerService.requestChangesMaterialRequest(request.id, notes),
      REJECT: () => projectManagerService.rejectMaterialRequest(request.id, notes),
    };
    return run(actions[decision], { success: "Decision saved.", failure: "Failed to save the decision." });
  };

  const reviewReport = (report, { decision, notes }) =>
    run(
      () => projectManagerService.reviewProgressReport(report.id, notes || DEFAULT_REVIEW_NOTES[decision], decision),
      { success: "Report review saved.", failure: "Failed to review the report." }
    );

  return { query, view, toast, dismissToast: dismiss, busy, approveRequest, decideRequest, reviewReport };
}