import prisma from "../../config/prisma.js";

function formatRequestRecord(req) {
  return {
    id: req.id,
    requestNumber: req.requestNumber,
    projectId: req.projectId,
    projectName: req.project?.projectName || "Construction Project",
    projectCode: req.project?.projectCode || "",
    projectLocation: req.project?.location || "",
    requestedById: req.requestedById,
    requestedByName: req.requestedBy?.fullName || "Project Manager",
    requestedByEmail: req.requestedBy?.email || "",
    numberOfEngineers: req.numberOfEngineers,
    requiredSkills: req.requiredSkills,
    reason: req.reason,
    status: req.status,
    reviewedById: req.reviewedById,
    reviewedByName: req.reviewedBy?.fullName || null,
    reviewedAt: req.reviewedAt ? req.reviewedAt.toISOString() : null,
    reviewNotes: req.reviewNotes || "",
    assignedEngineerIds: Array.isArray(req.assignedEngineerIds) ? req.assignedEngineerIds : [],
    createdAt: req.createdAt ? req.createdAt.toISOString() : null,
    updatedAt: req.updatedAt ? req.updatedAt.toISOString() : null,
  };
}

export const pmSiteEngineerRequestRepository = {
  async generateRequestNumber() {
    const year = new Date().getFullYear();
    const prefix = `SER-${year}-`;
    const latest = await prisma.siteEngineerRequest.findFirst({
      where: { requestNumber: { startsWith: prefix } },
      orderBy: { createdAt: "desc" },
      select: { requestNumber: true },
    });

    if (!latest?.requestNumber) {
      return `${prefix}001`;
    }
    const match = latest.requestNumber.match(/(\d+)$/);
    const nextNum = match ? parseInt(match[1], 10) + 1 : 1;
    return `${prefix}${String(nextNum).padStart(3, "0")}`;
  },

  async findByManager(managerId, { projectId = "", status = "ALL", search = "", page = 1, limit = 50 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const baseWhere = {
      requestedById: managerId,
      project: { archivedAt: null },
    };

    if (projectId && projectId.trim()) {
      baseWhere.projectId = projectId.trim();
    }

    const where = { ...baseWhere };
    if (status && status !== "ALL") {
      where.status = status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { requestNumber: { contains: q, mode: "insensitive" } },
        { requiredSkills: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
        { project: { projectName: { contains: q, mode: "insensitive" } } },
        { project: { projectCode: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [rows, total, groupedCounts] = await Promise.all([
      prisma.siteEngineerRequest.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: "desc" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      }),
      prisma.siteEngineerRequest.count({ where }),
      prisma.siteEngineerRequest.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { id: true },
      }),
    ]);

    const counts = { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const item of groupedCounts) {
      if (item.status && counts[item.status] !== undefined) {
        counts[item.status] = item._count.id;
        counts.ALL += item._count.id;
      }
    }

    return {
      requests: rows.map(formatRequestRecord),
      total,
      counts,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  async createRequest({ projectId, requestedById, numberOfEngineers, requiredSkills, reason }) {
    const requestNumber = await this.generateRequestNumber();

    return prisma.$transaction(async (tx) => {
      const created = await tx.siteEngineerRequest.create({
        data: {
          requestNumber,
          projectId,
          requestedById,
          numberOfEngineers,
          requiredSkills,
          reason,
          status: "PENDING",
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: requestedById,
          action: "SITE_ENGINEER_REQUEST_CREATED",
          entityType: "SiteEngineerRequest",
          entityId: created.id,
          details: {
            requestNumber: created.requestNumber,
            projectId,
            projectCode: created.project?.projectCode,
            numberOfEngineers,
            requiredSkills,
          },
        },
      });

      return formatRequestRecord(created);
    });
  },
};
