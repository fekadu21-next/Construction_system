/**
 * Shared workflow helpers for daily work logs and weekly/monthly progress reports.
 *
 * The database keeps legacy ReportReviewStatus values (PENDING_REVIEW, REVIEWED,
 * FLAGGED) so old rows remain valid while all new workflow rows use
 * DRAFT / SUBMITTED / APPROVED / RETURNED. API responses expose the normalized
 * status so clients can use one consistent set of values.
 */

export const REPORT_REVIEW_STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "RETURNED"];

export function normalizeProgressReportStatus(status) {
  switch (String(status || "").toUpperCase()) {
    case "DRAFT":
      return "DRAFT";
    case "SUBMITTED":
    case "PENDING_REVIEW":
      return "SUBMITTED";
    case "APPROVED":
    case "REVIEWED":
      return "APPROVED";
    case "RETURNED":
    case "FLAGGED":
      return "RETURNED";
    default:
      return "SUBMITTED";
  }
}

export function progressReportStatusValues(status) {
  const normalized = String(status || "").toUpperCase();
  if (!normalized || normalized === "ALL") return null;
  switch (normalized) {
    case "DRAFT":
      return ["DRAFT"];
    case "SUBMITTED":
    case "PENDING_REVIEW":
      return ["SUBMITTED", "PENDING_REVIEW"];
    case "APPROVED":
    case "REVIEWED":
      return ["APPROVED", "REVIEWED"];
    case "RETURNED":
    case "FLAGGED":
      return ["RETURNED", "FLAGGED"];
    default:
      return null;
  }
}

export function normalizeWorkLogStatusFilter(status) {
  const normalized = String(status || "").toUpperCase();
  if (!normalized || normalized === "ALL") return undefined;
  if (normalized === "SUBMITTED") return "PENDING_REVIEW";
  return normalized;
}

export function serializeReviewHistoryRow(row) {
  return {
    id: row.id,
    action: row.action,
    notes: row.notes || null,
    actor: row.actor ? { id: row.actor.id, fullName: row.actor.fullName } : null,
    actorName: row.actor?.fullName || null,
    createdAt: row.createdAt,
  };
}

export function legacyProgressReportHistory(report) {
  const history = [];
  const engineerName = report.siteEngineer?.fullName || "Site Engineer";
  if (report.submittedAt || report.reviewStatus !== "DRAFT") {
    const submittedAt = report.submittedAt || report.createdAt;
    if (submittedAt) {
      history.push({
        id: `legacy-submitted-${report.id}`,
        action: "SUBMITTED",
        notes: null,
        actor: report.siteEngineer
          ? { id: report.siteEngineer.id, fullName: engineerName }
          : null,
        actorName: engineerName,
        createdAt: submittedAt,
      });
    }
  }
  if (report.reviewedAt) {
    const normalized = normalizeProgressReportStatus(report.reviewStatus);
    history.push({
      id: `legacy-reviewed-${report.id}`,
      action: normalized === "RETURNED" ? "RETURNED" : "APPROVED",
      notes: report.reviewerNotes || null,
      actor: report.reviewedBy
        ? { id: report.reviewedBy.id, fullName: report.reviewedBy.fullName }
        : null,
      actorName: report.reviewedBy?.fullName || "Project Manager",
      createdAt: report.reviewedAt,
    });
  }
  return history;
}

function parseProgressPercent(report) {
  if (report.summaryData && typeof report.summaryData === "object") {
    const stored = Number(report.summaryData.progressPercent);
    if (Number.isFinite(stored)) return Math.max(0, Math.min(100, Math.round(stored)));
  }
  const raw = String(report.reportedProgress ?? "").trim();
  const match = raw.match(/-?\d+(\.\d+)?/);
  if (match) {
    const parsed = Number(match[0]);
    if (Number.isFinite(parsed)) return Math.max(0, Math.min(100, Math.round(parsed)));
  }
  return 0;
}

export function serializeProgressReportRecord(report, history = null) {
  if (!report) return null;
  const normalizedStatus = normalizeProgressReportStatus(report.reviewStatus);
  const summaryData = report.summaryData && typeof report.summaryData === "object" ? report.summaryData : {};
  const entries = Array.isArray(summaryData.entries) ? summaryData.entries : [];
  const progressPercent = parseProgressPercent(report);
  const nextPeriodPlans =
    report.recommendations ||
    (typeof summaryData.nextPeriodPlans === "string" ? summaryData.nextPeriodPlans : null);

  const reviewHistory = Array.isArray(history) && history.length
    ? history
    : legacyProgressReportHistory(report);

  return {
    ...report,
    reportType: report.reportType || "WEEKLY",
    periodStart: report.periodStart
      ? new Date(report.periodStart).toISOString().slice(0, 10)
      : null,
    periodEnd: report.periodEnd ? new Date(report.periodEnd).toISOString().slice(0, 10) : null,
    reviewStatus: normalizedStatus,
    status: normalizedStatus,
    progressPercent,
    workCompleted: report.workCompleted || summaryData.generatedSummary || "",
    issuesOrDelays: report.issuesOrDelays || null,
    nextPeriodPlans: nextPeriodPlans || null,
    attachmentUrls: Array.isArray(report.attachmentUrls) ? report.attachmentUrls : [],
    summaryData: {
      ...summaryData,
      generatedSummary: summaryData.generatedSummary || report.workCompleted || "",
      progressPercent,
      entries,
      logCount: summaryData.logCount ?? entries.length,
      activityCount: summaryData.activityCount ?? new Set(entries.map((entry) => entry.activityId).filter(Boolean)).size,
    },
    entries,
    logCount: summaryData.logCount ?? entries.length,
    activityCount:
      summaryData.activityCount ??
      new Set(entries.map((entry) => entry.activityId).filter(Boolean)).size,
    reviewHistory,
  };
}

/**
 * Build the automatic weekly/monthly report content from approved daily logs.
 * Each daily log records overall activity progress, so the period progress is
 * the average of each activity's latest approved overall percentage — never a
 * sum of cumulative percentages.
 */
export function buildPeriodSummary(logs = []) {
  const approvedLogs = [...logs].sort((a, b) => {
    const ad = a.workDate instanceof Date ? a.workDate.getTime() : new Date(a.workDate).getTime();
    const bd = b.workDate instanceof Date ? b.workDate.getTime() : new Date(b.workDate).getTime();
    if (ad !== bd) return ad - bd;
    return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
  });

  const activityIds = new Set();
  const latestPercentByActivity = new Map();
  const lines = [];

  for (const log of approvedLogs) {
    const activityTitle = log.activity?.title || "Activity";
    const activityId = log.activityId || log.activity?.id || activityTitle;
    const date = log.workDate instanceof Date
      ? log.workDate.toISOString().slice(0, 10)
      : String(log.workDate || "").slice(0, 10);
    const percent = log.reportedPercent != null ? Number(log.reportedPercent) : null;
    if (Number.isFinite(percent)) {
      latestPercentByActivity.set(activityId, Math.max(0, Math.min(100, Math.round(percent))));
    }
    activityIds.add(activityId);

    const progressText = Number.isFinite(percent) ? ` — ${Math.round(percent)}%` : "";
    const quantityText =
      log.quantityCompleted != null && Number(log.quantityCompleted) > 0
        ? ` (${Number(log.quantityCompleted)} ${log.quantityUnit || log.activity?.quantityUnit || "units"})`
        : "";
    const challengeText =
      log.problemsDelays && String(log.problemsDelays).trim()
        ? ` | Challenges: ${String(log.problemsDelays).trim()}`
        : "";
    lines.push(`${date} · ${activityTitle}: ${String(log.description || "").trim()}${progressText}${quantityText}${challengeText}`);
  }

  const percentValues = [...latestPercentByActivity.values()];
  const progressPercent = percentValues.length
    ? Math.round(percentValues.reduce((sum, value) => sum + value, 0) / percentValues.length)
    : 0;

  return {
    logCount: approvedLogs.length,
    activityCount: activityIds.size,
    progressPercent: Math.max(0, Math.min(100, progressPercent)),
    generatedSummary: lines.length
      ? lines.join("\n")
      : "No approved daily logs were recorded for this period.",
    entries: approvedLogs.map((log) => ({
      id: log.id,
      workDate:
        log.workDate instanceof Date
          ? log.workDate.toISOString().slice(0, 10)
          : String(log.workDate || "").slice(0, 10),
      activityId: log.activityId || log.activity?.id || null,
      activityTitle: log.activity?.title || "Activity",
      description: log.description,
      reportedPercent: log.reportedPercent != null ? Number(log.reportedPercent) : null,
      quantityCompleted: log.quantityCompleted != null ? Number(log.quantityCompleted) : null,
      quantityUnit: log.quantityUnit || log.activity?.quantityUnit || null,
      problemsDelays: log.problemsDelays || null,
      nextDayPlan: log.nextDayPlan || null,
      photoUrls: log.photoUrls || [],
      engineer: log.siteEngineer || null,
    })),
  };
}
