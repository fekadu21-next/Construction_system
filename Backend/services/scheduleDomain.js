import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, todayDateOnly, toDateOnly } from "../utils/scheduleDates.js";

export function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Prevent circular dependencies.
 * Edge format: { activityId, dependsOnActivityId } meaning activityId depends on dependsOnActivityId.
 */
export function assertNoDependencyCycles(existingEdges, newEdges) {
  const adjacency = new Map();
  for (const edge of [...existingEdges, ...newEdges]) {
    if (!adjacency.has(edge.activityId)) adjacency.set(edge.activityId, []);
    adjacency.get(edge.activityId).push(edge.dependsOnActivityId);
  }

  const visits = new Set();
  const stack = new Set();

  const visit = (node) => {
    if (stack.has(node)) return false;
    if (visits.has(node)) return true;
    visits.add(node);
    stack.add(node);
    for (const next of adjacency.get(node) || []) {
      if (!visit(next)) return false;
    }
    stack.delete(node);
    return true;
  };

  for (const edge of newEdges) {
    visits.clear();
    stack.clear();
    if (!visit(edge.activityId)) {
      throw httpError(409, "Dependency creates a circular reference between activities.");
    }
  }
}

/**
 * Progress is only derived from approved daily work logs.
 */
export function computeActivityProgress({ isMeasurable, plannedQuantity, approvedQuantity, approvedPercent }) {
  let progress = 0;
  if (isMeasurable) {
    const planned = Number(plannedQuantity || 0);
    const done = Number(approvedQuantity || 0);
    progress = planned > 0 ? Math.round((done / planned) * 100) : 0;
  } else {
    progress = Math.round(Number(approvedPercent || 0));
  }
  return Math.max(0, Math.min(100, progress));
}

/**
 * Derive milestone progress and status from its activities.
 * Returns null when the milestone has no activities (manual milestone).
 */
export function deriveMilestoneState(activities, dueDate, today = todayDateOnly()) {
  const active = (activities || []).filter((a) => a.status !== "CANCELLED");
  if (active.length === 0) return null;

  let weightedSum = 0;
  let weightTotal = 0;
  for (const activity of active) {
    const weight =
      activity.isMeasurable && Number(activity.plannedQuantity) > 0
        ? Number(activity.plannedQuantity)
        : 1;
    weightedSum += weight * Number(activity.progressPercent || 0);
    weightTotal += weight;
  }

  const progressPercent = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : 0;
  const allCompleted = active.every((a) => a.status === "COMPLETED");
  const hasStarted = active.some(
    (a) =>
      Number(a.progressPercent) > 0 ||
      ["IN_PROGRESS", "SUBMITTED_FOR_REVIEW", "BLOCKED"].includes(a.status)
  );
  const due = toDateOnly(dueDate);

  let status = "UPCOMING";
  if (allCompleted) status = "COMPLETED";
  else if (due && due.getTime() < today.getTime()) status = "BEHIND_SCHEDULE";
  else if (hasStarted) status = "IN_PROGRESS";

  return { progressPercent, status };
}

export function periodBounds(periodType, referenceDate) {
  const ref = toDateOnly(referenceDate) || todayDateOnly();
  if (periodType === "DAILY") {
    return { periodStart: ref, periodEnd: ref };
  }
  if (periodType === "WEEKLY") {
    return { periodStart: startOfWeek(ref), periodEnd: endOfWeek(ref) };
  }
  if (periodType === "MONTHLY") {
    return { periodStart: startOfMonth(ref), periodEnd: endOfMonth(ref) };
  }
  throw httpError(400, "periodType must be DAILY, WEEKLY or MONTHLY.");
}

export function groupPeriodKey(periodType, date) {
  const d = toDateOnly(date);
  if (periodType === "DAILY") return d.toISOString().slice(0, 10);
  if (periodType === "WEEKLY") return startOfWeek(d).toISOString().slice(0, 10);
  if (periodType === "MONTHLY") return startOfMonth(d).toISOString().slice(0, 7);
  return d.toISOString().slice(0, 10);
}
