import { siteEngineerService as service } from "../../../services/site-engineer/siteEngineerService.js";

const DEFAULT_SUBMIT_NOTE = "Work complete, ready for Project Manager verification";

export function useEngineerActions(run) {
  const accept = (task) =>
    run(() => service.acceptActivity(task.id), {
      success: `Accepted “${task.name}”.`,
      failure: "Failed to accept the activity.",
    });

  const reject = (task, reason) =>
    run(() => service.rejectActivity(task.id, reason), {
      success: "Activity rejected. The project manager was notified.",
      failure: "Failed to reject the activity.",
    });

  const start = (task) =>
    run(() => service.startActivity(task.id), {
      success: `Started “${task.name}”.`,
      failure: "Failed to start the activity.",
    });

  const resume = (task) =>
    run(() => service.continueActivity(task.id), {
      success: `Resumed work on “${task.name}”.`,
      failure: "Failed to resume the activity.",
    });

  // This is the engineer's *daily activity log* (a different record from the assigned activity).
  const logWork = (task, entry) =>
    run(
      () =>
        service.createActivity({
          projectId: task.projectId,
          taskId: task.id,
          activityDescription: `Execution of ${task.name}`,
          status: "SUBMITTED",
          ...entry,
        }),
      { success: "Daily work recorded and progress updated.", failure: "Failed to record the daily work." }
    );

  const submitForReview = (task, notes) =>
    run(
      () =>
        service.updateTaskProgress(task.id, {
          submitForReview: true,
          status: "UNDER_REVIEW",
          completionNotes: notes || DEFAULT_SUBMIT_NOTE,
        }),
      { success: "Submitted for project manager review.", failure: "Failed to submit for review." }
    );

  return { accept, reject, start, resume, logWork, submitForReview };
}