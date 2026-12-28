import {
  seProgressReportRepository,
  seNotificationRepository,
  seScheduleRepository,
} from "../../repositories/site-engineer/index.js";
import { seProjectService } from "./projectService.js";
import { reportHistoryRepository } from "../../repositories/reportHistoryRepository.js";
import {
  buildPeriodSummary,
  normalizeProgressReportStatus,
  progressReportStatusValues,
  serializeProgressReportRecord,
  serializeReviewHistoryRow,
} from "../reportWorkflow.js";
import { httpError, periodBounds } from "../scheduleDomain.js";
import { formatDateOnly, toDateOnly, todayDateOnly } from "../../utils/scheduleDates.js";

const repo = seProgressReportRepository;

function normalizeReportType(value) {
  const type = String(value || "").toUpperCase();
  if (!["WEEKLY", "MONTHLY"].includes(type)) {
    throw httpError(400, "reportType must be WEEKLY or MONTHLY.");
  }
  return type;
}

function parsePercent(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
    throw httpError(400, "Progress percentage must be between 0 and 100.");
  }
  return Math.round(numeric);
}

function cleanText(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
}

function cleanUrls(value) {
  if (!Array.isArray(value)) return [];
  return value.map((url) => String(url).trim()).filter(Boolean);
}

function periodRange(type, reference) {
  const ref = toDateOnly(reference || todayDateOnly());
  if (!ref) throw httpError(400, "Reporting period date is invalid.");
  return periodBounds(type, ref);
}

async function attachHistory(reports) {
  const ids = reports.map((report) => report.id);
  const rows = await reportHistoryRepository.findByReports("PERIOD_REPORT", ids);
  const byReport = new Map();
  for (const row of rows) {
    const list = byReport.get(row.reportId) || [];
    list.push(serializeReviewHistoryRow(row));
    byReport.set(row.reportId, list);
  }
  return reports.map((report) =>
    serializeProgressReportRecord(report, byReport.get(report.id) || null)
  );
}

async function loadApprovedSummary(engineerId, projectId, type, start, end) {
  const logs = await seScheduleRepository.findMyLogs(engineerId, {
    projectId,
    from: start,
    to: end,
    status: "APPROVED",
  });
  return buildPeriodSummary(logs);
}

function buildSummaryData(generated, progressPercent) {
  return {
    generatedSummary: generated.generatedSummary,
    entries: generated.entries,
    logCount: generated.logCount,
    activityCount: generated.activityCount,
    progressPercent,
  };
}

async function notifyManager(project, report, resubmitted = false) {
  const managerId = project?.projectManagerId || project?.projectManager?.id;
  if (!managerId) return;
  const label = report.reportType === "MONTHLY" ? "monthly" : "weekly";
  await seNotificationRepository
    .createNotification({
      recipientUserId: managerId,
      recipientRole: "PROJECT_MANAGER",
      title: resubmitted
        ? `${report.reportType === "MONTHLY" ? "Monthly" : "Weekly"} Site Report resubmitted`
        : `New ${report.reportType === "MONTHLY" ? "Monthly" : "Weekly"} Site Report`,
      message: `${project.projectName}: ${report.workCompleted ? `${report.reportTitle} — ` : ""}${label} report awaiting review.`,
      type: "INFO",
      category: "PROGRESS_REPORTS",
      link: `/project-manager/site-reports?tab=${report.reportType}&reportId=${report.id}`,
      isRead: false,
    })
    .catch((err) => console.warn("Failed to create PM notification for report:", err.message));
}

async function recordHistory(reportId, action, actorId) {
  return reportHistoryRepository.create({
    reportType: "PERIOD_REPORT",
    reportId,
    action,
    actorId,
  });
}

export const seProgressReportService = {
  async getReports(engineerId, query = {}) {
    const reportType = query.reportType || query.periodType;
    const normalizedType =
      reportType && String(reportType).toUpperCase() !== "ALL"
        ? normalizeReportType(reportType)
        : undefined;
    const statuses = progressReportStatusValues(query.reviewStatus || query.status);
    const from = query.from ? toDateOnly(query.from) : null;
    const to = query.to ? toDateOnly(query.to) : null;
    if (query.from && !from) throw httpError(400, "from is not a valid date.");
    if (query.to && !to) throw httpError(400, "to is not a valid date.");

    const pageNum = Math.max(1, parseInt(query.page, 10) || 1);
    const limitNum = Math.max(1, Math.min(200, parseInt(query.limit, 10) || 100));

    const result = await repo.findReports(engineerId, {
      projectId: query.projectId,
      reportType: normalizedType,
      statuses,
      from,
      to,
      page: 1,
      limit: 200,
    });

    let reports = result.allReports || result.reports || [];
    if (query.activityId && query.activityId !== "ALL") {
      const targetActivityId = String(query.activityId);
      reports = reports.filter((report) => {
        const summary = report.summaryData && typeof report.summaryData === "object" ? report.summaryData : {};
        const entries = Array.isArray(summary.entries) ? summary.entries : [];
        return entries.some((entry) => entry.activityId === targetActivityId);
      });
    }

    const total = reports.length;
    const pageItems = reports.slice((pageNum - 1) * limitNum, pageNum * limitNum);
    const serialized = await attachHistory(pageItems);

    return {
      reports: serialized,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  async getReportById(reportId, engineerId) {
    const report = await repo.findById(reportId, engineerId);
    if (!report) throw httpError(404, "Progress report not found or you are not authorized to view it.");
    const [serialized] = await attachHistory([report]);
    return serialized;
  },

  async getPreview(engineerId, query = {}) {
    const type = normalizeReportType(query.reportType || query.periodType);
    const projectId = query.projectId;
    if (!projectId) throw httpError(400, "Project is required.");
    await seProjectService.getProjectDetails(projectId, engineerId);

    const bounds = periodRange(type, query.periodStart || query.date);
    const generated = await loadApprovedSummary(
      engineerId,
      projectId,
      type,
      bounds.periodStart,
      bounds.periodEnd
    );
    const duplicate = await repo.findDuplicate({
      siteEngineerId: engineerId,
      projectId,
      reportType: type,
      periodStart: bounds.periodStart,
    });

    return {
      projectId,
      reportType: type,
      periodStart: formatDateOnly(bounds.periodStart),
      periodEnd: formatDateOnly(bounds.periodEnd),
      existingReportId: duplicate?.id || null,
      existingReportStatus: duplicate
        ? normalizeProgressReportStatus(duplicate.reviewStatus)
        : null,
      ...generated,
      summaryData: buildSummaryData(generated, generated.progressPercent),
    };
  },

  async createReport(engineerId, data = {}) {
    const type = normalizeReportType(data.reportType || data.periodType);
    const projectId = data.projectId;
    if (!projectId) throw httpError(400, "Project is required.");

    const project = await seProjectService.getProjectDetails(projectId, engineerId);
    const bounds = periodRange(type, data.periodStart || data.date);
    const existing = await repo.findDuplicate({
      siteEngineerId: engineerId,
      projectId,
      reportType: type,
      periodStart: bounds.periodStart,
    });
    if (existing) {
      const status = normalizeProgressReportStatus(existing.reviewStatus);
      throw httpError(
        409,
        `You already have a ${type.toLowerCase()} report for this period (${status.toLowerCase()}). Edit that report instead.`
      );
    }

    const generated = await loadApprovedSummary(
      engineerId,
      projectId,
      type,
      bounds.periodStart,
      bounds.periodEnd
    );
    const saveAsDraft =
      data.saveAsDraft === true || String(data.status || "").toUpperCase() === "DRAFT";

    let summary = data.workCompleted !== undefined ? String(data.workCompleted).trim() : generated.generatedSummary;
    if (!summary && !saveAsDraft) summary = generated.generatedSummary;
    if (!summary && !saveAsDraft) {
      throw httpError(400, "Summary of work completed is required.");
    }

    const progressPercent = parsePercent(data.reportedProgress, generated.progressPercent);
    const periodLabel = `${type === "WEEKLY" ? "Weekly" : "Monthly"} Site Report`;
    const reportTitle =
      cleanText(data.reportTitle) ||
      `${periodLabel} — ${formatDateOnly(bounds.periodStart)} to ${formatDateOnly(bounds.periodEnd)}`;

    const created = await repo.create({
      projectId,
      siteEngineerId: engineerId,
      reportType: type,
      periodStart: bounds.periodStart,
      periodEnd: bounds.periodEnd,
      reportTitle,
      workCompleted: summary || "",
      reportedProgress: String(progressPercent),
      issuesOrDelays: cleanText(data.issuesOrDelays ?? data.challenges),
      recommendations: cleanText(data.nextPeriodPlans ?? data.recommendations),
      attachmentUrls: cleanUrls(data.attachmentUrls),
      photosAttached: Array.isArray(data.attachmentUrls) ? cleanUrls(data.attachmentUrls).length : 0,
      summaryData: buildSummaryData(generated, progressPercent),
      reviewStatus: saveAsDraft ? "DRAFT" : "SUBMITTED",
      submittedAt: saveAsDraft ? null : new Date(),
    });

    if (!saveAsDraft) {
      await recordHistory(created.id, "SUBMITTED", engineerId);
      await notifyManager(project, created, false);
    }

    const [serialized] = await attachHistory([created]);
    return serialized;
  },

  async updateReport(engineerId, reportId, data = {}) {
    const report = await repo.findById(reportId, engineerId);
    if (!report) throw httpError(404, "Progress report not found.");
    const currentStatus = normalizeProgressReportStatus(report.reviewStatus);
    if (!["DRAFT", "RETURNED"].includes(currentStatus)) {
      throw httpError(409, "Only draft or returned reports can be edited.");
    }

    const nextType = data.reportType
      ? normalizeReportType(data.reportType)
      : normalizeReportType(report.reportType);
    if (currentStatus === "RETURNED" && nextType !== report.reportType) {
      throw httpError(409, "Reporting period type cannot be changed after a report is returned.");
    }

    const saveAsDraft =
      data.saveAsDraft === true || String(data.status || "").toUpperCase() === "DRAFT";
    const nextStatus = saveAsDraft
      ? currentStatus === "DRAFT"
        ? "DRAFT"
        : "RETURNED"
      : "SUBMITTED";

    let nextProjectId = report.projectId;
    if (data.projectId && data.projectId !== report.projectId) {
      if (currentStatus === "RETURNED") {
        throw httpError(409, "Project cannot be changed after a report is returned.");
      }
      nextProjectId = data.projectId;
    }
    const project =
      nextProjectId !== report.projectId
        ? await seProjectService.getProjectDetails(nextProjectId, engineerId)
        : await seProjectService.getProjectDetails(report.projectId, engineerId);

    const currentStart = toDateOnly(report.periodStart);
    const providedRef = data.periodStart || data.date;
    let bounds = {
      periodStart: currentStart,
      periodEnd: toDateOnly(report.periodEnd),
    };
    let periodChanged = nextProjectId !== report.projectId || nextType !== report.reportType;
    if (providedRef) {
      const nextBounds = periodRange(nextType, providedRef);
      if (!currentStart || nextBounds.periodStart.getTime() !== currentStart.getTime()) {
        if (currentStatus === "RETURNED") {
          throw httpError(409, "Reporting period cannot be changed after a report is returned.");
        }
        periodChanged = true;
        bounds = nextBounds;
      }
    }

    if (periodChanged) {
      const duplicate = await repo.findDuplicate({
        siteEngineerId: engineerId,
        projectId: nextProjectId,
        reportType: nextType,
        periodStart: bounds.periodStart,
        excludeId: reportId,
      });
      if (duplicate) {
        throw httpError(409, "A report already exists for that project, type and reporting period.");
      }
    }

    let generated = null;
    if (periodChanged) {
      generated = await loadApprovedSummary(
        engineerId,
        nextProjectId,
        nextType,
        bounds.periodStart,
        bounds.periodEnd
      );
    }

    const existingSerialized = serializeProgressReportRecord(report);
    let workCompleted;
    if (data.workCompleted !== undefined) {
      workCompleted = String(data.workCompleted).trim();
    } else if (periodChanged && generated) {
      workCompleted = generated.generatedSummary;
    } else {
      workCompleted = String(report.workCompleted || "").trim();
    }
    if (!workCompleted && !saveAsDraft) {
      workCompleted = generated?.generatedSummary || "";
    }
    if (!workCompleted && !saveAsDraft) {
      throw httpError(400, "Summary of work completed is required.");
    }

    const fallbackProgress = generated
      ? generated.progressPercent
      : existingSerialized.progressPercent;
    const progressPercent = parsePercent(data.reportedProgress, fallbackProgress);
    const existingSummary =
      report.summaryData && typeof report.summaryData === "object" ? report.summaryData : {};
    const summaryData = generated
      ? buildSummaryData(generated, progressPercent)
      : { ...existingSummary, progressPercent };

    const updateData = {
      projectId: nextProjectId,
      reportType: nextType,
      periodStart: bounds.periodStart,
      periodEnd: bounds.periodEnd,
      workCompleted,
      reportedProgress: String(progressPercent),
      ...(data.issuesOrDelays !== undefined || data.challenges !== undefined
        ? { issuesOrDelays: cleanText(data.issuesOrDelays ?? data.challenges) }
        : {}),
      ...(data.nextPeriodPlans !== undefined || data.recommendations !== undefined
        ? { recommendations: cleanText(data.nextPeriodPlans ?? data.recommendations) }
        : {}),
      ...(data.attachmentUrls !== undefined
        ? {
            attachmentUrls: cleanUrls(data.attachmentUrls),
            photosAttached: cleanUrls(data.attachmentUrls).length,
          }
        : {}),
      summaryData,
      reviewStatus: nextStatus,
      ...(nextStatus === "SUBMITTED"
        ? {
            submittedAt: new Date(),
            reviewerNotes: null,
            reviewedById: null,
            reviewedAt: null,
          }
        : {}),
    };
    if (data.reportTitle !== undefined && cleanText(data.reportTitle)) {
      updateData.reportTitle = cleanText(data.reportTitle);
    }

    const updated = await repo.update(reportId, updateData);

    if (nextStatus === "SUBMITTED") {
      const action = currentStatus === "RETURNED" ? "RESUBMITTED" : "SUBMITTED";
      await recordHistory(reportId, action, engineerId);
      await notifyManager(project, updated, currentStatus === "RETURNED");
    }

    const [serialized] = await attachHistory([updated]);
    return serialized;
  },

  async submitReport(engineerId, reportId, data = {}) {
    const report = await repo.findById(reportId, engineerId);
    if (!report) throw httpError(404, "Progress report not found.");
    const currentStatus = normalizeProgressReportStatus(report.reviewStatus);
    if (!["DRAFT", "RETURNED"].includes(currentStatus)) {
      throw httpError(409, "Only draft or returned reports can be submitted.");
    }
    const summary = data.workCompleted !== undefined
      ? String(data.workCompleted).trim()
      : String(report.workCompleted || "").trim();
    if (!summary) throw httpError(400, "Summary of work completed is required.");
    const progressPercent = parsePercent(
      data.reportedProgress,
      serializeProgressReportRecord(report).progressPercent
    );

    const project = await seProjectService.getProjectDetails(report.projectId, engineerId);
    const existingSummary =
      report.summaryData && typeof report.summaryData === "object" ? report.summaryData : {};
    const updated = await repo.update(reportId, {
      workCompleted: summary,
      reportedProgress: String(progressPercent),
      summaryData: { ...existingSummary, progressPercent },
      reviewStatus: "SUBMITTED",
      submittedAt: new Date(),
      reviewerNotes: null,
      reviewedById: null,
      reviewedAt: null,
    });
    const action = currentStatus === "RETURNED" ? "RESUBMITTED" : "SUBMITTED";
    await recordHistory(reportId, action, engineerId);
    await notifyManager(project, updated, currentStatus === "RETURNED");

    const [serialized] = await attachHistory([updated]);
    return serialized;
  },

  async deleteReport(engineerId, reportId) {
    const report = await repo.findById(reportId, engineerId);
    if (!report) throw httpError(404, "Progress report not found.");
    const currentStatus = normalizeProgressReportStatus(report.reviewStatus);
    if (currentStatus !== "DRAFT") {
      throw httpError(409, "Only draft reports can be deleted.");
    }
    await reportHistoryRepository.deleteByReport("PERIOD_REPORT", reportId);
    await repo.delete(reportId);
    return { id: reportId };
  },

  /** Legacy alias retained for older internal callers. */
  async submitReportLegacy(engineerId, data) {
    return this.createReport(engineerId, data);
  },
};
