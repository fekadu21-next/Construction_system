import prisma from "../config/prisma.js";

const actorSelect = { select: { id: true, fullName: true } };

export const reportHistoryRepository = {
  async create({ reportType, reportId, action, notes = null, actorId = null }, tx) {
    const db = tx || prisma;
    return db.reportReviewHistory.create({
      data: {
        reportType,
        reportId,
        action,
        notes: notes || null,
        actorId: actorId || null,
      },
      include: { actor: actorSelect },
    });
  },

  async findByReport(reportType, reportId) {
    return prisma.reportReviewHistory.findMany({
      where: { reportType, reportId },
      orderBy: { createdAt: "asc" },
      include: { actor: actorSelect },
    });
  },

  async findByReports(reportType, reportIds = []) {
    if (!reportIds.length) return [];
    return prisma.reportReviewHistory.findMany({
      where: { reportType, reportId: { in: reportIds } },
      orderBy: { createdAt: "asc" },
      include: { actor: actorSelect },
    });
  },

  async deleteByReport(reportType, reportId, tx) {
    const db = tx || prisma;
    return db.reportReviewHistory.deleteMany({ where: { reportType, reportId } });
  },
};
