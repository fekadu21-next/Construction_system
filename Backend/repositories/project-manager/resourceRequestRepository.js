import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma.js";

const db = (tx) => tx || prisma;

const attachItems = (requests, items) => {
  const byRequest = new Map();
  for (const item of items) {
    if (!byRequest.has(item.resourceRequestId)) byRequest.set(item.resourceRequestId, []);
    byRequest.get(item.resourceRequestId).push(item);
  }
  return requests.map((request) => ({ ...request, items: byRequest.get(request.id) || [] }));
};

const REQUEST_SELECT = `
  rr.id, rr."requestNumber", rr."projectId", rr."activityId", rr."requestedById",
  rr.reason, rr.status, rr."reviewNotes", rr."reviewedAt", rr."createdAt",
  u."fullName" AS "requestedByName",
  p."projectName", p."projectManagerId",
  a.title AS "activityTitle"
`;

export const pmResourceRequestRepository = {
  async listForActivity(activityId) {
    const requests = await prisma.$queryRaw`
      SELECT ${Prisma.raw(REQUEST_SELECT)}
      FROM resource_requests rr
      LEFT JOIN users u ON u.id = rr."requestedById"
      LEFT JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN activities a ON a.id = rr."activityId"
      WHERE rr."activityId" = ${activityId}
      ORDER BY rr."createdAt" DESC
    `;
    if (!requests.length) return [];

    const items = await prisma.$queryRaw`
      SELECT i.id, i."resourceRequestId", i.type, i."resourceId", i."resourceName",
             i.unit, i."requestedQuantity", i."approvedQuantity", i.status
      FROM resource_request_items i
      JOIN resource_requests rr ON rr.id = i."resourceRequestId"
      WHERE rr."activityId" = ${activityId}
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async listAllForManager(managerId, { status, projectId } = {}) {
    const statusClause = status && status !== "ALL" ? Prisma.sql`AND rr.status = ${status}` : Prisma.empty;
    const projectClause = projectId ? Prisma.sql`AND rr."projectId" = ${projectId}` : Prisma.empty;

    const requests = await prisma.$queryRaw`
      SELECT ${Prisma.raw(REQUEST_SELECT)}
      FROM resource_requests rr
      JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN users u ON u.id = rr."requestedById"
      LEFT JOIN activities a ON a.id = rr."activityId"
      WHERE p."projectManagerId" = ${managerId}
        AND p."archivedAt" IS NULL
        ${statusClause}
        ${projectClause}
      ORDER BY CASE WHEN rr.status = 'PENDING' THEN 0 ELSE 1 END, rr."createdAt" DESC
      LIMIT 100
    `;
    if (!requests.length) return [];

    const requestIds = requests.map((r) => r.id);
    const items = await prisma.$queryRaw`
      SELECT i.id, i."resourceRequestId", i.type, i."resourceId", i."resourceName",
             i.unit, i."requestedQuantity", i."approvedQuantity", i.status
      FROM resource_request_items i
      WHERE i."resourceRequestId" IN (${Prisma.join(requestIds)})
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async listPendingForManager(managerId, limit = 25) {
    const requests = await prisma.$queryRaw`
      SELECT ${Prisma.raw(REQUEST_SELECT)}
      FROM resource_requests rr
      JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN users u ON u.id = rr."requestedById"
      LEFT JOIN activities a ON a.id = rr."activityId"
      WHERE rr.status = 'PENDING' AND p."projectManagerId" = ${managerId}
      ORDER BY rr."createdAt" DESC
      LIMIT ${Number(limit)}
    `;
    if (!requests.length) return [];

    const items = await prisma.$queryRaw`
      SELECT i.id, i."resourceRequestId", i.type, i."resourceId", i."resourceName",
             i.unit, i."requestedQuantity", i."approvedQuantity", i.status
      FROM resource_request_items i
      JOIN resource_requests rr ON rr.id = i."resourceRequestId"
      JOIN projects p ON p.id = rr."projectId"
      WHERE rr.status = 'PENDING' AND p."projectManagerId" = ${managerId}
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async listAllForManager(managerId, { status, projectId } = {}) {
    const statusClause = status && status !== "ALL" ? Prisma.sql`AND rr.status = ${status}` : Prisma.empty;
    const projectClause = projectId ? Prisma.sql`AND rr."projectId" = ${projectId}` : Prisma.empty;

    const requests = await prisma.$queryRaw`
      SELECT ${Prisma.raw(REQUEST_SELECT)}
      FROM resource_requests rr
      JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN users u ON u.id = rr."requestedById"
      LEFT JOIN activities a ON a.id = rr."activityId"
      WHERE p."projectManagerId" = ${managerId}
        AND p."archivedAt" IS NULL
        ${statusClause}
        ${projectClause}
      ORDER BY CASE WHEN rr.status = 'PENDING' THEN 0 ELSE 1 END, rr."createdAt" DESC
      LIMIT 100
    `;
    if (!requests.length) return [];

    const requestIds = requests.map((r) => r.id);
    const items = await prisma.$queryRaw`
      SELECT i.id, i."resourceRequestId", i.type, i."resourceId", i."resourceName",
             i.unit, i."requestedQuantity", i."approvedQuantity", i.status
      FROM resource_request_items i
      WHERE i."resourceRequestId" IN (${Prisma.join(requestIds)})
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async findRequest(requestId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT ${Prisma.raw(REQUEST_SELECT)}
      FROM resource_requests rr
      LEFT JOIN users u ON u.id = rr."requestedById"
      LEFT JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN activities a ON a.id = rr."activityId"
      WHERE rr.id = ${requestId}
      LIMIT 1
    `;
    if (!rows[0]) return null;

    const items = await db(tx).$queryRaw`
      SELECT id, "resourceRequestId", type, "resourceId", "resourceName",
             unit, "requestedQuantity", "approvedQuantity", status
      FROM resource_request_items
      WHERE "resourceRequestId" = ${requestId}
      ORDER BY "createdAt" ASC
    `;
    return { ...rows[0], items };
  },

  async lockRequest(requestId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, status, "requestNumber", "projectId", "activityId", "requestedById"
      FROM resource_requests
      WHERE id = ${requestId}
      FOR UPDATE
    `;
    return rows[0] || null;
  },

  async updateItem({ itemId, approvedQuantity, status }, tx) {
    await db(tx).$executeRaw`
      UPDATE resource_request_items
      SET "approvedQuantity" = ${approvedQuantity}, status = ${status}
      WHERE id = ${itemId}
    `;
  },

  async updateRequest({ requestId, status, managerId, reviewNotes, tx }) {
    await db(tx).$executeRaw`
      UPDATE resource_requests
      SET status = ${status},
          "reviewedById" = ${managerId},
          "reviewedAt" = CURRENT_TIMESTAMP,
          "reviewNotes" = ${reviewNotes || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${requestId}
    `;
  },

  async createAuditLog({ managerId, action, request, details }, tx) {
    await db(tx).auditLog.create({
      data: {
        actorUserId: managerId,
        action,
        entityType: "ResourceRequest",
        entityId: request.id,
        details: {
          requestNumber: request.requestNumber,
          projectId: request.projectId,
          activityId: request.activityId,
          ...details,
        },
      },
    });
  },

  async insertMaterialRequest({ request, materialItems, managerId, reviewNotes }, tx) {
    const id = randomUUID();
    const year = new Date().getFullYear();
    const requestNumber = `MR-${year}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
    const isPartial = materialItems.some((item) => item.approvedQuantity < item.requestedQuantity);
    const status = isPartial ? "PARTIALLY_APPROVED" : "APPROVED";
    const summary = materialItems
      .map((item) => `${item.approvedQuantity} ${item.unit} ${item.resourceName}`)
      .join(", ");
    const approvalEntry = JSON.stringify([
      {
        decision: status,
        notes: reviewNotes || null,
        source: request.requestNumber,
        items: materialItems.map((item) => ({
          itemName: item.resourceName,
          requested: item.requestedQuantity,
          approved: item.approvedQuantity,
        })),
        at: new Date().toISOString(),
        by: managerId,
      },
    ]);

    await db(tx).$executeRaw`
      INSERT INTO material_requests (
        id, "requestNumber", "projectId", "requestedById", "requestedMaterials",
        "totalEstimatedCost", urgency, status, justification, "deliveryLocation",
        "activityId", "createdAt", "updatedAt", "reviewedById", "reviewedAt",
        "reviewNotes", category, "procurementStatus", "approvalHistory"
      ) VALUES (
        ${id}, ${requestNumber}, ${request.projectId}, ${request.requestedById},
        ${summary}, ${null}, 'NORMAL'::"RequestUrgency", ${status}::"MaterialRequestStatus",
        ${`Resource request ${request.requestNumber}: ${request.reason}`}, ${null},
        ${request.activityId}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ${managerId},
        CURRENT_TIMESTAMP, ${reviewNotes || null}, 'MATERIAL', 'NOT_ORDERED',
        ${approvalEntry}::jsonb
      )
    `;

    for (const item of materialItems) {
      await db(tx).$executeRaw`
        INSERT INTO material_request_items (
          id, "materialRequestId", "itemName", quantity, unit,
          "approvedQuantity", "materialId", category, "createdAt"
        ) VALUES (
          ${randomUUID()}, ${id}, ${item.resourceName}, ${item.requestedQuantity},
          ${item.unit}, ${item.approvedQuantity}, ${item.resourceId}, 'MATERIAL',
          CURRENT_TIMESTAMP
        )
      `;
    }

    return { id, requestNumber, status };
  },
};
