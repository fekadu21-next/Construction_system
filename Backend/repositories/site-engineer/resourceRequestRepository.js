import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";

const db = (tx) => tx || prisma;

export const seResourceRequestRepository = {
  async findWorkforceOptions() {
    return prisma.$queryRaw`
      SELECT trade AS "trade",
             COUNT(*)::int AS "availableCount"
      FROM employees
      WHERE status = 'ACTIVE'
        AND trade IS NOT NULL
        AND trade <> ''
      GROUP BY trade
      ORDER BY trade ASC
    `;
  },

  async findTrade(trade) {
    const rows = await prisma.$queryRaw`
      SELECT trade AS "trade", COUNT(*)::int AS "availableCount"
      FROM employees
      WHERE status = 'ACTIVE' AND LOWER(trade) = LOWER(${trade})
      GROUP BY trade
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findEquipmentOptions() {
    return prisma.$queryRaw`
      SELECT id, code, name, model, category, status,
             "projectName", "rentalRateDailyETB"
      FROM equipment
      WHERE status IN ('AVAILABLE', 'STANDBY', 'ON_SITE')
      ORDER BY name ASC
    `;
  },

  async findEquipment(equipmentId) {
    const rows = await prisma.$queryRaw`
      SELECT id, code, name, model, category, status, "projectName"
      FROM equipment
      WHERE id = ${equipmentId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findPendingDuplicate(activityId, type, resourceId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT rr.id, rr."requestNumber"
      FROM resource_requests rr
      JOIN resource_request_items i ON i."resourceRequestId" = rr.id
      WHERE rr."activityId" = ${activityId}
        AND rr.status = 'PENDING'
        AND i.status = 'PENDING'
        AND i.type = ${type}
        AND LOWER(COALESCE(i."resourceId", '')) = LOWER(${resourceId || ''})
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async insertRequest({ projectId, activityId, requestedById, reason, items }) {
    const requestId = randomUUID();
    const year = new Date().getFullYear();
    const requestNumber = `RR-${year}-${String(Date.now()).slice(-5)}${Math.floor(10 + Math.random() * 89)}`;

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${activityId}))`;

      for (const item of items) {
        const duplicate = await this.findPendingDuplicate(activityId, item.type, item.resourceId, tx);
        if (duplicate) {
          const error = new Error(
            `A pending request for ${item.resourceName} already exists (${duplicate.requestNumber})`
          );
          error.statusCode = 409;
          throw error;
        }
      }

      await tx.$executeRaw`
        INSERT INTO resource_requests (
          id, "requestNumber", "projectId", "activityId", "requestedById",
          reason, status, "createdAt", "updatedAt"
        ) VALUES (
          ${requestId}, ${requestNumber}, ${projectId}, ${activityId}, ${requestedById},
          ${reason}, 'PENDING', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;

      for (const item of items) {
        await tx.$executeRaw`
          INSERT INTO resource_request_items (
            id, "resourceRequestId", type, "resourceId", "resourceName", unit,
            "requestedQuantity", "approvedQuantity", status, "createdAt"
          ) VALUES (
            ${randomUUID()}, ${requestId}, ${item.type}, ${item.resourceId || null},
            ${item.resourceName}, ${item.unit}, ${item.quantity}, NULL, 'PENDING', CURRENT_TIMESTAMP
          )
        `;
      }
    });

    return requestId;
  },

  async listActivityRequests(activityId) {
    const requests = await prisma.$queryRaw`
      SELECT rr.id, rr."requestNumber", rr."projectId", rr."activityId",
             rr.reason, rr.status, rr."reviewNotes", rr."reviewedAt", rr."createdAt",
             u."fullName" AS "requestedByName",
             p."projectName", a.title AS "activityTitle"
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

    const byRequest = new Map();
    for (const item of items) {
      if (!byRequest.has(item.resourceRequestId)) byRequest.set(item.resourceRequestId, []);
      byRequest.get(item.resourceRequestId).push(item);
    }

    return requests.map((request) => ({ ...request, items: byRequest.get(request.id) || [] }));
  },

  async listAllForEngineer(engineerId, { status, projectId } = {}) {
    const statusClause = status && status !== "ALL" ? Prisma.sql`AND rr.status = ${status}` : Prisma.empty;
    const projectClause = projectId ? Prisma.sql`AND rr."projectId" = ${projectId}` : Prisma.empty;

    const requests = await prisma.$queryRaw`
      SELECT rr.id, rr."requestNumber", rr."projectId", rr."activityId",
             rr.reason, rr.status, rr."reviewNotes", rr."reviewedAt", rr."createdAt",
             u."fullName" AS "requestedByName",
             p."projectName", p."projectCode", a.title AS "activityTitle"
      FROM resource_requests rr
      LEFT JOIN users u ON u.id = rr."requestedById"
      LEFT JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN activities a ON a.id = rr."activityId"
      WHERE rr."requestedById" = ${engineerId}
        AND p."archivedAt" IS NULL
        ${statusClause}
        ${projectClause}
      ORDER BY rr."createdAt" DESC
      LIMIT 100
    `;
    if (!requests.length) return [];

    const requestIds = requests.map((r) => r.id);
    const items = await prisma.$queryRaw`
      SELECT id, "resourceRequestId", type, "resourceId", "resourceName",
             unit, "requestedQuantity", "approvedQuantity", status
      FROM resource_request_items
      WHERE "resourceRequestId" IN (${Prisma.join(requestIds)})
      ORDER BY "createdAt" ASC
    `;

    const byRequest = new Map();
    for (const item of items) {
      if (!byRequest.has(item.resourceRequestId)) byRequest.set(item.resourceRequestId, []);
      byRequest.get(item.resourceRequestId).push(item);
    }

    return requests.map((request) => ({ ...request, items: byRequest.get(request.id) || [] }));
  },

  async findRequest(requestId) {
    const rows = await prisma.$queryRaw`
      SELECT rr.id, rr."requestNumber", rr."projectId", rr."activityId",
             rr."requestedById", rr.reason, rr.status, rr."createdAt"
      FROM resource_requests rr
      WHERE rr.id = ${requestId}
      LIMIT 1
    `;
    if (!rows[0]) return null;
    const items = await prisma.$queryRaw`
      SELECT id, type, "resourceId", "resourceName", unit,
             "requestedQuantity", "approvedQuantity", status
      FROM resource_request_items
      WHERE "resourceRequestId" = ${requestId}
      ORDER BY "createdAt" ASC
    `;
    return { ...rows[0], items };
  },
};
