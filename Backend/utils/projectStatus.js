// Shared project status rules:
// - ON_HOLD and CANCELLED are manual states.
// - COMPLETED is derived when all milestones (or activities when no milestones) are done.
// - IN_PROGRESS is derived when any milestone/activity has started or progress > 0.
// - PLANNED is derived when nothing has started yet.

const STARTED_MILESTONE_STATUSES = new Set(["IN_PROGRESS", "BEHIND_SCHEDULE", "COMPLETED"]);
const STARTED_ACTIVITY_STATUSES = new Set([
  "IN_PROGRESS",
  "BLOCKED",
  "SUBMITTED_FOR_REVIEW",
  "UNDER_REVIEW",
  "COMPLETED",
]);

export function computeAutomaticProjectStatus(project = {}) {
  const milestones = (project.milestones || []).filter((milestone) => !milestone?.archivedAt);
  const activities = (project.activities || []).filter((activity) => activity?.status !== "CANCELLED");

  if (milestones.length > 0) {
    const allCompleted = milestones.every(
      (milestone) =>
        milestone.status === "COMPLETED" || Number(milestone.progressPercent || 0) >= 100
    );
    if (allCompleted) return "COMPLETED";
  } else if (activities.length > 0) {
    const allCompleted = activities.every(
      (activity) => activity.status === "COMPLETED" || Number(activity.progressPercent || 0) >= 100
    );
    if (allCompleted) return "COMPLETED";
  }

  const milestoneStarted = milestones.some(
    (milestone) =>
      Number(milestone.progressPercent || 0) > 0 || STARTED_MILESTONE_STATUSES.has(milestone.status)
  );
  const activityStarted = activities.some(
    (activity) =>
      Number(activity.progressPercent || 0) > 0 || STARTED_ACTIVITY_STATUSES.has(activity.status)
  );

  if (milestoneStarted || activityStarted) return "IN_PROGRESS";
  return "PLANNED";
}

export function resolveProjectStatus(project) {
  if (!project) return "PLANNED";
  if (project.status === "ON_HOLD" || project.status === "CANCELLED") {
    return project.status;
  }
  return computeAutomaticProjectStatus(project);
}

export function isDelayedProject(project, now = new Date()) {
  const status = resolveProjectStatus(project);
  if (status === "CANCELLED") return false;
  if (status === "ON_HOLD") return true;

  const milestones = (project.milestones || []).filter((milestone) => !milestone?.archivedAt);
  if (milestones.some((milestone) => milestone.status === "BEHIND_SCHEDULE")) return true;

  if (project.endDate && status !== "COMPLETED") {
    const endTime = new Date(project.endDate).getTime();
    if (!Number.isNaN(endTime) && endTime < now.getTime()) return true;
  }

  return false;
}
