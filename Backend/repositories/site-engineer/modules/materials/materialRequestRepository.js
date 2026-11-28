import prisma from "../../../../config/prisma.js";
import { materialRequestInclude as INCLUDE } from "../../../shared/materialRequestIncludes.js";
import { MR_STATUS } from "../../../../services/shared/materialRequests/constants.js";
import { appendHistory, buildHistoryEntry } from "../../../../services/shared/materialRequests/helpers.js";
import { conflict, notFound } from "../../../../services/shared/httpError.js";

const toItemRows = (items, materialRequestId) =>
  items.map((it) => ({
    ...(materialRequestId ? { materialRequestId } : {}),
    itemName: it.itemName,
    quantity: it.quantity,
    unit: it.unit,
    category: it.category || null,
    materialId: it.materialId || null,
    estimatedUnitCost: it.estimatedUnitCost || null,
  }));

export const seMaterialRequestRepository = {
  async findRequests(engineerId, { projectId, status, urgency, skip, take }) {
    const where = { requestedById: engineerId, project: { archivedAt: null } };
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (status && status !== "ALL") where.status = status;
    if (urgency && urgency !== "ALL") where.urgency = urgency;

    const [requests, total] = await Promise.all([
      prisma.materialRequest.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: INCLUDE.seList,
      }),
      prisma.materialRequest.count({ where }),
    ]);

    return { requests, total };
  },

  findById(requestId, engineerId) {
    return prisma.materialRequest.findFirst({
      where: { id: requestId, ...(engineerId ? { requestedById: engineerId } : {}) },
      include: INCLUDE.seDetail,
    });
  },

  create(data, items = []) {
    return prisma.$transaction(async (tx) => {
      const request = await tx.materialRequest.create({
        data: { ...data, items: { create: toItemRows(items) } },
        include: INCLUDE.result,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: data.requestedById,
          action: data.status === MR_STATUS.DRAFT ? "MATERIAL_REQUEST_DRAFTED" : "MATERIAL_REQUEST_SUBMITTED",
          entityType: "MaterialRequest",
          entityId: request.id,
          details: {
            requestNumber: request.requestNumber,
            projectId: request.projectId,
            itemCount: items.length,
            status: request.status,
          },
        },
      });

      return request;
    });
  },

  /**
   * The status guard stops an SE edit from overwriting a PM decision made a moment earlier.
   */
  update({ requestId, engineerId, allowedFrom, data, items = [] }) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.materialRequest.updateMany({
        where: { id: requestId, requestedById: engineerId, status: { in: allowedFrom } },
        data,
      });
      if (claimed.count === 0) {
        throw conflict("This request can no longer be edited because its status has changed.");
      }

      if (items.length > 0) {
        await tx.materialRequestItem.deleteMany({ where: { materialRequestId: requestId } });
        await tx.materialRequestItem.createMany({ data: toItemRows(items, requestId) });
      }

      const updated = await tx.materialRequest.findUnique({ where: { id: requestId }, include: INCLUDE.result });

      await tx.auditLog.create({
        data: {
          actorUserId: engineerId,
          action: "MATERIAL_REQUEST_UPDATED",
          entityType: "MaterialRequest",
          entityId: requestId,
          details: { requestNumber: updated.requestNumber, status: updated.status },
        },
      });

      return updated;
    });
  },

  cancel({ requestId, engineerId, allowedFrom, reason }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.materialRequest.findFirst({
        where: { id: requestId, requestedById: engineerId },
        select: { approvalHistory: true },
      });
      if (!existing) throw notFound("Material request not found.");

      const claimed = await tx.materialRequest.updateMany({
        where: { id: requestId, requestedById: engineerId, status: { in: allowedFrom } },
        data: {
          status: MR_STATUS.CANCELLED,
          approvalHistory: appendHistory(
            existing.approvalHistory,
            buildHistoryEntry({ action: "CANCELLED", actorName: "Site Engineer", actorId: engineerId, notes: reason })
          ),
        },
      });
      if (claimed.count === 0) {
        throw conflict("This request can no longer be cancelled because its status has changed.");
      }

      const cancelled = await tx.materialRequest.findUnique({ where: { id: requestId }, include: INCLUDE.result });

      await tx.auditLog.create({
        data: {
          actorUserId: engineerId,
          action: "MATERIAL_REQUEST_CANCELLED",
          entityType: "MaterialRequest",
          entityId: requestId,
          details: { requestNumber: cancelled.requestNumber, reason },
        },
      });

      return cancelled;
    });
  },
};