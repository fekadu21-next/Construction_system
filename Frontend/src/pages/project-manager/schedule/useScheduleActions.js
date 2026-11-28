import { projectManagerService as service } from "../../../services/project-manager/projectManagerService.js";

export function useScheduleActions(run, projectId) {
  const saveMilestone = (milestone, values) => {
    const payload = { ...values, projectId, status: milestone?.status ?? "UPCOMING" };
    return run(
      () => (milestone ? service.updateMilestone(milestone.id, payload) : service.createMilestone(projectId, payload)),
      { success: milestone ? "Milestone updated." : "Milestone created.", failure: "Failed to save the milestone." }
    );
  };

  const verifyMilestone = (milestone, { decision, notes }) =>
    run(() => service.verifyMilestone(milestone.id, { decision, notes }), {
      success:
        decision === "VERIFIED"
          ? "Milestone verified and marked completed."
          : "Completion rejected. The site engineer was notified.",
      failure: "Failed to record the verification.",
    });

  const deleteMilestone = (milestone) =>
    run(() => service.deleteMilestone(milestone.id), {
      success: "Milestone deleted.",
      failure: "Failed to delete the milestone.",
    });

  const saveActivity = (activity, values) => {
    const payload = { ...values, projectId, description: activity?.description || values.taskName };
    return run(() => (activity ? service.updateTask(activity.id, payload) : service.createTask(payload)), {
      success: activity ? "Activity updated." : "Activity created and assigned.",
      failure: "Failed to save the activity.",
    });
  };

  const reassign = (activity, { assigneeId, reason }) =>
    run(
      () =>
        service.reassignTask(activity.id, {
          assignedToId: assigneeId,
          reason: reason || "Workload redistribution by PM",
        }),
      { success: "Activity reassigned.", failure: "Failed to reassign the activity." }
    );

  const reviewActivity = (activity, { decision, notes }) =>
    run(() => service.reviewTask(activity.id, { decision, reviewNotes: notes || undefined }), {
      success:
        decision === "APPROVED"
          ? "Activity approved and marked completed."
          : "Revision requested. The activity went back to the engineer.",
      failure: "Failed to submit the review.",
    });

  const deleteActivity = (activity) =>
    run(() => service.deleteTask(activity.id), {
      success: "Activity deleted.",
      failure: "Failed to delete the activity.",
    });

  return { saveMilestone, verifyMilestone, deleteMilestone, saveActivity, reassign, reviewActivity, deleteActivity };
}