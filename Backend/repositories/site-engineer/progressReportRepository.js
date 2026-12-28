import prisma from "../../config/prisma.js";

const reportInclude = {
  project: {
    select: {
      id: true,
      projectName: true,
      projectCode: true,
      projectManager: { select: { id: true, fullName: true } },
    },
  },
  siteEngineer: { select: { id: true, fullName: true, email: true } },
  reviewedBy: { select: { id: true, fullName: true } },
};

export const seProgressReportRepository = {
  /**
   * Find paginated progress reports submitted by the Site Engineer.
   */
  async findReports(
    engineerId,
    { projectId, reportType, statuses, from, to, page = 1, limit = 100 } = {}
  ) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(200, parseInt(limit, 10) || 100));
    const skip = (pageNum - 1) * limitNum;

    const conditions = [
      { siteEngineerId: engineerId },
      { project: { archivedAt: null } },
    ];
    if (projectId && projectId !== "ALL") conditions.push({ projectId });
    if (reportType && reportType !== "ALL") conditions.push({ reportType });
    if (Array.isArray(statuses) && statuses.length) {
      conditions.push({ reviewStatus: { in: statuses } });
    }
    if (from || to) {
      if (from) conditions.push({ periodEnd: { gte: from } });
      if (to) conditions.push({ periodStart: { lte: to } });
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
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      allReports: reports,
    };
  },

  /**
   * Find single progress report owned by the engineer.
   */
  async findById(reportId, engineerId) {
    return prisma.progressReport.findFirst({
      where: {
        id: reportId,
        ...(engineerId ? { siteEngineerId: engineerId } : {}),
      },
      include: reportInclude,
    });
  },

  async findDuplicate({ siteEngineerId, projectId, reportType, periodStart, excludeId }) {
    return prisma.progressReport.findFirst({
      where: {
        siteEngineerId,
        projectId,
        reportType,
        periodStart,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true, reviewStatus: true },
    });
  },

  async create(data) {
    return prisma.progressReport.create({
      data,
      include: reportInclude,
    });
  },

  async update(reportId, data) {
    return prisma.progressReport.update({
      where: { id: reportId },
      data,
      include: reportInclude,
    });
  },

  async delete(reportId) {
    return prisma.progressReport.delete({ where: { id: reportId } });
  },
};
