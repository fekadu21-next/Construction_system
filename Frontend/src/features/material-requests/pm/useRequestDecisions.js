
import { projectManagerService as service } from "../../../services/project-manager/projectManagerService.js";

export function useRequestDecisions(run) {
  const approve = (request, notes = "Approved by Project Manager") =>
    run(() => service.approveMaterialRequest(request.id, notes), {
      success: `Requisition #${request.number} approved and sent to procurement.`,
      failure: "Failed to approve the request.",
    });

  const decide = (request, { decision, notes, approvedItems }) => {
    const calls = {
      APPROVE: () => service.approveMaterialRequest(request.id, notes),
      PARTIAL_APPROVE: () => service.partiallyApproveMaterialRequest(request.id, { approvedItems, notes }),
      REQUEST_CHANGES: () => service.requestChangesMaterialRequest(request.id, notes),
      REJECT: () => service.rejectMaterialRequest(request.id, notes),
    };
    return run(calls[decision], { success: "Decision saved.", failure: "Failed to save the decision." });
  };

  return { approve, decide };
}