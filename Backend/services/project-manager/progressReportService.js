import prisma from "../../config/prisma.js";
import { pmProgressReportRepository } from "../../repositories/project-manager/index.js";
import { reportHistoryRepository } from "../../repositories/reportHistoryRepository.js";
import { notificationService } from "../notificationService.js";
import {
  normalizeProgressReportStatus,
  progressReportStatusValues,
  serializeProgressReportRecord,
  serializeReviewHistoryRow,
} from "../reportWorkflow.js";
import { httpError } from "../scheduleDomain.js";
import { toDateOnly } from "../../utils/scheduleDates.js";

function normalizeDecision(value) {
  const raw = String(value || "").toUpperCase();
  if (raw === "APPROVED" || raw === "REVIEWED") return "APPROVED";
  if (raw === "RETURNED" || raw === "FLAGGED") return "RETURNED";
  return null;
}

async function attachReportHistory(reports) {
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

export const pmProgressReportService = {
  /**
   * Retrieve non-draft weekly/monthly reports for projects owned by this PM.
   */
  async getReports(managerId, filters = {}) {
    if (!managerId) throw httpError(401, "Project Manager ID is required.");

    const reportType =
      filters.reportType && String(filters.reportType).toUpperCase() !== "ALL"
        ? String(filters.reportType).toUpperCase()
        : undefined;
    if (reportType && !["WEEKLY", "MONTHLY"].includes(reportType)) {
      throw httpError(400, "reportType must be WEEKLY or MONTHLY.");
    }
    const statuses = progressReportStatusValues(filters.reviewStatus || filters.status);
    const from = filters.from ? toDateOnly(filters.from) : null;
    const to = filters.to ? toDateOnly(filters.to) : null;
    if (filters.from && !from) throw httpError(400, "from is not a valid date.");
    if (filters.to && !to) throw httpError(400, "to is not a valid date.");

    const pageNum = Math.max(1, parseInt(filters.page, 10) || 1);
    const limitNum = Math.max(1, Math.min(200, parseInt(filters.limit, 10) || 100));

    const result = await pmProgressReportRepository.findReports(managerId, {
      projectId: filters.projectId,
      engineerId: filters.engineerId,
      reportType,
      statuses,
      from,
      to,
      page: 1,
      limit: 200,
    });

    let reports = result.allReports || result.reports || [];
    if (filters.activityId && filters.activityId !== "ALL") {
      const targetActivityId = String(filters.activityId);
      reports = reports.filter((report) => {
        const summary =
          report.summaryData && typeof report.summaryData === "object" ? report.summaryData : {};
        const entries = Array.isArray(summary.entries) ? summary.entries : [];
        return entries.some((entry) => entry.activityId === targetActivityId);
      });
    }

    const total = reports.length;
    const pageItems = reports.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return {
      reports: await attachReportHistory(pageItems),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  async reviewReport(reportId, managerId, payload = {}) {
    if (!managerId) throw httpError(401, "Project Manager ID is required.");

    const decision = normalizeDecision(payload.decision || payload.status || payload.reviewStatus);
    if (!decision) throw httpError(400, "decision must be APPROVED or RETURNED.");
    const rawNotes =
      payload.reviewerNotes ?? payload.reviewNotes ?? payload.correctionReason ?? payload.reason;
    const notes = rawNotes !== undefined && rawNotes !== null ? String(rawNotes).trim() : "";
    if (decision === "RETURNED" && !notes) {
      throw httpError(400, "A correction reason is required when returning a report.");
    }

    const report = await pmProgressReportRepository.findById(reportId, managerId);
    if (!report) {
      throw httpError(403, "Progress report not found or does not belong to your assigned project.");
    }
    if (String(report.reviewStatus) === "DRAFT") {
      throw httpError(404, "Progress report not found or not submitted for review.");
    }
    const currentStatus = normalizeProgressReportStatus(report.reviewStatus);
    if (currentStatus !== "SUBMITTED") {
      throw httpError(
        409,
        currentStatus === "APPROVED"
          ? "This report has already been approved."
          : "Only submitted reports can be reviewed."
      );
    }

    let updated;
    await prisma.$transaction(async (tx) => {
      updated = await pmProgressReportRepository.updateReview(
        reportId,
        managerId,
        { status: decision, reviewerNotes: notes || null },
        tx
      );
      await reportHistoryRepository.create(
        {
          reportType: "PERIOD_REPORT",
          reportId,
          action: decision,
          notes: notes || null,
          actorId: managerId,
        },
        tx
      );
      // Weekly / monthly report approval never changes activity progress.
    });

    await notificationService
      .createNotification({
        recipientUserId: report.siteEngineerId,
        title: decision === "APPROVED" ? "Site report approved" : "Site report returned",
        message:
          decision === "APPROVED"
            ? `${report.reportTitle} was approved by your Project Manager.`
            : `${report.reportTitle} was returned. ${notes}`.trim(),
        type: decision === "APPROVED" ? "SUCCESS" : "WARNING",
        category: "PROGRESS_REPORTS",
        link: `/site-engineer/site-diary?tab=${report.reportType || "WEEKLY"}`,
      })
      .catch((err) => console.warn("Failed to notify engineer for report review:", err.message));

    const [serialized] = await attachReportHistory([updated]);
    return serialized;
  },
};
