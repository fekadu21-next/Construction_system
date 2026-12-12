import { isBeforeToday } from "./dates.js";

const up = (v) => String(v ?? "").toUpperCase();

/**
 * The API describes an activity with two fields (status + reviewDecision).
 * Every screen should use this single derived "stage" instead.
 */
export function activityStage({ status, reviewDecision, actualStartDate }) {
  const st = up(status);
  const dec = up(reviewDecision);
  if (st === "COMPLETED") return "COMPLETED";
  if (st === "CANCELLED") return "CANCELLED";
  if (dec === "REVISION_REQUESTED") return "REVISION_REQUESTED";
  if (st === "UNDER_REVIEW") return "UNDER_REVIEW";
  if (dec === "REJECTED") return "REJECTED";
  if (dec === "ACCEPTED") return actualStartDate || st === "IN_PROGRESS" ? "IN_PROGRESS" : "ACCEPTED";
  return st === "IN_PROGRESS" ? "IN_PROGRESS" : "PENDING_ACCEPTANCE";
}

const FINISHED = new Set(["COMPLETED", "CANCELLED"]);
export const isOpenStage = (stage) => !FINISHED.has(stage);

/** Late work: still open, and not simply waiting for the PM's review. */
export const isActivityOverdue = (t) =>
  isOpenStage(t.stage) && t.stage !== "UNDER_REVIEW" && isBeforeToday(t.dueDate);

// Business rules in one place, so a backend change is a one-line edit.
export const SUBMIT_MIN_PROGRESS = 100;
export const canEditActivity = (t) => isOpenStage(t.stage);
export const canReassignActivity = (t) => isOpenStage(t.stage);
export const canReviewActivity = (t) => t.stage === "UNDER_REVIEW";
export const canDeleteActivity = (t) =>
  (t.stage === "PENDING_ACCEPTANCE" || t.stage === "REJECTED") && t.progress === 0;
export const canDeleteMilestone = (activityCount) => activityCount === 0;

/** What the PM should see for a milestone, combining status, verification and dates. */
export function milestoneStatus(m) {
  if (m.status === "COMPLETED") return "COMPLETED";
  if (m.verificationStatus === "PENDING_VERIFICATION") return "PENDING_VERIFICATION";
  if (m.status === "BEHIND_SCHEDULE" || isBeforeToday(m.dueDate)) return "BEHIND_SCHEDULE";
  return m.status || "UPCOMING";
}