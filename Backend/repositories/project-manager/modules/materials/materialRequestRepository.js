import prisma from "../../../../config/prisma.js";
import { materialRequestInclude as INCLUDE } from "../../../shared/materialRequestIncludes.js";
import { STATUS_GROUPS, PROCUREMENT_ROLES } from "../../../../services/shared/materialRequests/constants.js";
import { appendHistory } from "../../../../services/shared/materialRequests/helpers.js";
import { conflict, notFound } from "../../../../services/shared/httpError.js";

function buildListWhere(projectIds, { projectId, status, siteEngineerId, search, startDate, endDate }) {
  const where = {
    projectId: projectId && projectId !== "ALL" ? projectId : { in: projectIds },
  };

  if (status && status !== "ALL") {
    const group = status === "PROCESSING" || status === "APPROVED" ? STATUS_GROUPS[status] : null;
    where.status = group ? { in: group } : status;
  }

  if (siteEngineerId && siteEngineerId !== "ALL") where.requestedById = siteEngineerId;

  const q = search?.trim();
  if (q) {
    where.OR = [
      { requestNumber: { contains: q, mode: "insensitive" } },
      { requestedMaterials: { contains: q, mode: "insensitive" } },
      { requestedBy: { fullName: { contains: q, mode: "insensitive" } } },
      { project: { projectName: { contains: q, mode: "insensitive" } } },
      { items: { some: { itemName: { contains: q, mode: "insensitive" } } } },
    ];
  }

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  return where;
}

export const pmMaterialRequestRepository = {
  /**
   * Raw data for the PM material-request dashboard.
   * KPIs use a DB group-by instead of loading every request into memory.
   */
  async listForManager({ projectWhere, filters = {}, skip, take }) {
    const projects = await prisma.project.findMany({
      where: projectWhere,
      select: { id: true, projectName: true, projectCode: true },
      orderBy: { projectName: "asc" },
    });

    const projectIds = projects.map((p) => p.id);
    if (projectIds.length === 0) {
      return { projects, requests: [], total: 0, statusCounts: [], recent: [], textRows: [], engineerRows: [] };
    }

    const scope = { projectId: { in: projectIds } };
    const where = buildListWhere(projectIds, filters);

    const [requests, total, statusCounts, recent, textRows, engineerRows] = await Promise.all([
      prisma.materialRequest.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: INCLUDE.pmList,
      }),
      prisma.materialRequest.count({ where }),
      prisma.materialRequest.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
      prisma.materialRequest.findMany({
        where: scope,
        take: 10,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          requestNumber: true,
          status: true,
          createdAt: true,
          reviewedAt: true,
          reviewNotes: true,
          requestedBy: { select: { id: true, fullName: true } },
          reviewedBy: { select: { id: true, fullName: true } },
          items: { select: { quantity: true, approvedQuantity: true } },
        },
      }),
      prisma.materialRequest.findMany({
        where: scope,
        select: { requestedMaterials: true, items: { select: { itemName: true } } },
      }),
      prisma.materialRequest.findMany({
        where: scope,
        distinct: ["requestedById"],
        select: { requestedBy: { select: { id: true, fullName: true } } },
      }),
    ]);

    return { projects, requests, total, statusCounts, recent, textRows, engineerRows };
  },

  findById(requestId) {
    return prisma.materialRequest.findUnique({ where: { id: requestId }, include: INCLUDE.pmDetail });
  },

  findUserSummary(userId) {
    return prisma.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true } });
  },

  findProcurementRecipients() {
    return prisma.user.findMany({
      where: { isActive: true, role: { name: { in: PROCUREMENT_ROLES } } },
      select: { id: true, role: { select: { name: true } } },
    });
  },

  /**
   * Atomically records a PM decision.
   * The status guard in `updateMany` means two simultaneous decisions (or a decision
   * racing an SE edit) can never both succeed, so duplicate procurement hand-offs are impossible.
   * Notifications are NOT sent here; the service sends them after commit.
   */
  async recordDecision({ requestId, reviewerId, decision, allowedFrom, finalStatus, notes, quantities, historyEntries }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.materialRequest.findUnique({
        where: { id: requestId },
        select: { approvalHistory: true },
      });
      if (!existing) throw notFound("Material request not found.");

      const claimed = await tx.materialRequest.updateMany({
        where: { id: requestId, status: { in: allowedFrom } },
        data: {
          status: finalStatus,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          reviewNotes: notes || null,
          rejectionReason: decision === "REJECTED" ? notes : null,
          approvalHistory: appendHistory(existing.approvalHistory, ...historyEntries),
        },
      });
      if (claimed.count === 0) {
        throw conflict("This material request was already processed and can no longer be modified.");
      }

      for (const q of quantities) {
        await tx.materialRequestItem.update({
          where: { id: q.id },
          data: { approvedQuantity: q.approvedQuantity },
        });
      }

      const updated = await tx.materialRequest.findUnique({
        where: { id: requestId },
        include: INCLUDE.result,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: reviewerId,
          action: `MATERIAL_REQUEST_${decision}`,
          entityType: "MaterialRequest",
          entityId: requestId,
          details: {
            requestNumber: updated.requestNumber,
            projectId: updated.projectId,
            decision,
            reviewNotes: notes,
            finalStatus,
          },
        },
      });

      return updated;
    });
  },
};