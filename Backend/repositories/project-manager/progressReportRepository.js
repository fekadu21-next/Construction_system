import prisma from "../../config/prisma.js";

const reportInclude = {
  project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
  siteEngineer: { select: { id: true, fullName: true, email: true, phone: true } },
  reviewedBy: { select: { id: true, fullName: true } },
};

export const pmProgressReportRepository = {
  /**
   * Retrieve non-draft progress reports for projects managed by the PM.
   */
  async findReports(
    managerId,
    {
      projectId,
      engineerId,
      reportType,
      statuses,
      from,
      to,
      page = 1,
      limit = 100,
    } = {}
  ) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(200, parseInt(limit, 10) || 100));
    const skip = (pageNum - 1) * limitNum;

    const conditions = [
      { project: { projectManagerId: managerId, archivedAt: null } },
      { reviewStatus: { not: "DRAFT" } },
    ];
    if (projectId && projectId !== "ALL") conditions.push({ projectId });
    if (engineerId && engineerId !== "ALL") conditions.push({ siteEngineerId: engineerId });
    if (reportType && reportType !== "ALL") conditions.push({ reportType });
    if (Array.isArray(statuses) && statuses.length) {
      const withoutDraft = statuses.filter((status) => status !== "DRAFT");
      if (!withoutDraft.length) {
        return { reports: [], allReports: [], total: 0, page: pageNum, limit: limitNum, totalPages: 1 };
      }
      conditions.push({ reviewStatus: { in: withoutDraft } });
    }
    if (from) {
      conditions.push({
        OR: [
          { periodEnd: { gte: from } },
          { AND: [{ periodEnd: null }, { createdAt: { gte: from } }] },
        ],
      });
    }
    if (to) {
      const endOfDay = new Date(to.getTime() + 24 * 60 * 60 * 1000 - 1);
      conditions.push({
        OR: [
          { periodStart: { lte: to } },
          { AND: [{ periodStart: null }, { createdAt: { lte: endOfDay } }] },
        ],
      });
    }

    const where = { AND: conditions };

    const [reports, total] = await Promise.all([
      prisma.progressReport.findMany({
        where,
        orderBy: [{ periodStart: "desc" }, { createdAt: "desc" }],
        include: reportInclude,
      }),
      prisma.progressReport.count({ where }),
    ]);

    return {
      reports: reports.slice(skip, skip + limitNum),
      allReports: reports,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  /**
   * Find report by ID ensuring the manager owns the project.
   */
  async findById(reportId, managerId) {
    return prisma.progressReport.findFirst({
      where: {
        id: reportId,
        project: managerId
          ? { projectManagerId: managerId, archivedAt: null }
          : { archivedAt: null },
      },
      include: reportInclude,
    });
  },

  async updateReview(reportId, managerId, { status, reviewerNotes = null }, tx) {
    return (tx || prisma).progressReport.update({
      where: { id: reportId },
      data: {
        reviewStatus: status,
        reviewedById: managerId,
        reviewedAt: new Date(),
        reviewerNotes: reviewerNotes || null,
      },
      include: reportInclude,
    });
  },
};
