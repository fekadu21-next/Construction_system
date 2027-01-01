import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";

const db = (tx) => tx || prisma;

const attachItems = (requests, items) => {
  const byRequest = new Map();
  for (const item of items) {
    if (!byRequest.has(item.materialRequestId)) byRequest.set(item.materialRequestId, []);
    byRequest.get(item.materialRequestId).push(item);
  }
  return requests.map((request) => ({ ...request, items: byRequest.get(request.id) || [] }));
};

export const pmMaterialManagementRepository = {
  async findManagedProject(managerId, projectId) {
    return prisma.project.findFirst({
      where: { id: projectId, projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, currency: true, budget: true },
    });
  },

  async findManagedProjects(managerId) {
    return prisma.project.findMany({
      where: { projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, status: true, currency: true, budget: true },
      orderBy: { projectName: "asc" },
    });
  },

  async findMaterial(materialId) {
    const rows = await prisma.$queryRaw`
      SELECT id, code, name, unit
      FROM materials
      WHERE id = ${materialId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findMaterialByNameUnit(name, unit, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, code, name, unit
      FROM materials
      WHERE LOWER(name) = LOWER(${name})
        AND LOWER(unit) = LOWER(${unit})
      ORDER BY "isActive" DESC, "createdAt" ASC
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async createMaterial({ name, unit, createdById }, tx) {
    const category = await db(tx).materialCategory.upsert({
      where: { name: "General Site Materials" },
      update: {},
      create: {
        name: "General Site Materials",
        description: "Materials entered by project managers in project plans.",
      },
    });

    const rows = await db(tx).$queryRaw`
      INSERT INTO materials (
        id, code, name, "categoryId", unit, "reorderLevel", "currentStock",
        "isActive", "createdById", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}, ${`MAT-${randomUUID().slice(0, 8).toUpperCase()}`}, ${name}, ${category.id},
        ${unit}, 0, 0, true, ${createdById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      RETURNING id, code, name, unit
    `;
    return rows[0];
  },

  async findPlanItems(projectId) {
    return prisma.$queryRaw`
      SELECT r.id,
             r."materialId",
             r.name,
             r.unit,
             r."plannedQuantity",
             r."estimatedUnitRate",
             r."estimatedTotalCost",
             r.notes,
             r.status,
             r.version,
             r."createdAt",
             m.code AS "materialCode",
             m.name AS "catalogueName",
             COALESCE(a.allocated, 0) AS "allocatedQuantity",
             COALESCE(a.approved, 0) AS "approvedAdditionalQuantity"
      FROM resource_plan_items r
      LEFT JOIN materials m ON m.id = r."materialId"
      LEFT JOIN (
        SELECT "materialId",
               SUM("plannedQuantity") AS allocated,
               SUM("approvedAdditionalQuantity") AS approved
        FROM activity_material_allocations
        WHERE "projectId" = ${projectId}
        GROUP BY "materialId"
      ) a ON a."materialId" = r."materialId"
      WHERE r."projectId" = ${projectId}
        AND r.category = 'MATERIAL'
        AND r."archivedAt" IS NULL
      ORDER BY r."createdAt" ASC
    `;
  },

  async findPlanItem(planItemId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", "materialId", name, unit, "plannedQuantity", notes, status,
             "estimatedUnitRate", "estimatedTotalCost"
      FROM resource_plan_items
      WHERE id = ${planItemId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findActivePlanItemByMaterial(projectId, materialId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", "materialId", name, unit, "plannedQuantity"
      FROM resource_plan_items
      WHERE "projectId" = ${projectId}
        AND "materialId" = ${materialId}
        AND category = 'MATERIAL'
        AND "archivedAt" IS NULL
      ORDER BY "createdAt" ASC
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async insertPlanItem({ projectId, materialId, name, unit, plannedQuantity, notes, createdById, estimatedUnitRate, estimatedTotalCost }, tx) {
    const id = randomUUID();
    const unitRate = estimatedUnitRate === undefined || estimatedUnitRate === null ? 0 : estimatedUnitRate;
    const totalCost = estimatedTotalCost === undefined || estimatedTotalCost === null ? 0 : estimatedTotalCost;
    await db(tx).$executeRaw`
      INSERT INTO resource_plan_items (
        id, "projectId", category, name, unit, "plannedQuantity",
        "estimatedUnitRate", "estimatedTotalCost", notes, status, version,
        "createdById", "createdAt", "updatedAt", "materialId"
      ) VALUES (
        ${id}, ${projectId}, 'MATERIAL', ${name}, ${unit}, ${plannedQuantity},
        ${unitRate}, ${totalCost}, ${notes || null}, 'ACTIVE', 1,
        ${createdById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ${materialId}
      )
    `;
    return this.findPlanItem(id, tx);
  },

  async updatePlanItem(id, { plannedQuantity, materialId, name, unit, notes, estimatedUnitRate, estimatedTotalCost, revisionEntry }, tx) {
    const revisionJson = revisionEntry ? JSON.stringify([revisionEntry]) : null;
    await db(tx).$executeRaw`
      UPDATE resource_plan_items SET
        "plannedQuantity" = COALESCE(${plannedQuantity === undefined ? null : plannedQuantity}::numeric, "plannedQuantity"),
        "materialId" = COALESCE(${materialId || null}::text, "materialId"),
        name = COALESCE(${name || null}::text, name),
        unit = COALESCE(${unit || null}::text, unit),
        notes = COALESCE(${notes === undefined ? null : notes}::text, notes),
        "estimatedUnitRate" = COALESCE(${estimatedUnitRate === undefined ? null : estimatedUnitRate}::numeric, "estimatedUnitRate"),
        "estimatedTotalCost" = COALESCE(${estimatedTotalCost === undefined ? null : estimatedTotalCost}::numeric, "estimatedTotalCost"),
        version = version + ${revisionEntry ? 1 : 0},
        "revisionHistory" = CASE
          WHEN ${revisionJson}::text IS NULL THEN "revisionHistory"
          ELSE COALESCE("revisionHistory", '[]'::jsonb) || ${revisionJson}::jsonb
        END,
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${id}
    `;
    return this.findPlanItem(id, tx);
  },

  async archivePlanItem(id, tx) {
    await db(tx).$executeRaw`
      UPDATE resource_plan_items
      SET status = 'ARCHIVED', "archivedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${id}
    `;
  },

  async findAllocations(projectId) {
    return prisma.$queryRaw`
      SELECT a.id,
             a."projectId",
             a."activityId",
             a."materialId",
             a."plannedQuantity",
             a."approvedAdditionalQuantity",
             a."createdAt",
             a."updatedAt",
             COALESCE(m.name, 'Material') AS "materialName",
             COALESCE(m.code, '') AS "materialCode",
             COALESCE(m.unit, '') AS unit,
             act.title AS "activityTitle",
             COALESCE(u.used, 0) AS "usedQuantity"
      FROM activity_material_allocations a
      LEFT JOIN materials m ON m.id = a."materialId"
      LEFT JOIN activities act ON act.id = a."activityId"
      LEFT JOIN (
        SELECT "activityId",
               "materialId",
               GREATEST(0, SUM(quantity) + SUM("wastedQuantity") - SUM("returnedQuantity")) AS used
        FROM material_consumptions
        WHERE "projectId" = ${projectId}
        GROUP BY "activityId", "materialId"
      ) u ON u."activityId" = a."activityId" AND u."materialId" = a."materialId"
      WHERE a."projectId" = ${projectId}
      ORDER BY act.title ASC, m.name ASC
    `;
  },

  async findAllocationByActivityMaterial(activityId, materialId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", "activityId", "materialId", "plannedQuantity", "approvedAdditionalQuantity"
      FROM activity_material_allocations
      WHERE "activityId" = ${activityId} AND "materialId" = ${materialId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findAllocationById(allocationId) {
    const rows = await prisma.$queryRaw`
      SELECT a.*, COALESCE(m.name, 'Material') AS "materialName", COALESCE(m.unit, '') AS unit
      FROM activity_material_allocations a
      LEFT JOIN materials m ON m.id = a."materialId"
      WHERE a.id = ${allocationId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async allocationsForActivity(activityId) {
    return prisma.$queryRaw`
      SELECT a.id,
             a."projectId",
             a."activityId",
             a."materialId",
             a."plannedQuantity",
             a."approvedAdditionalQuantity",
             COALESCE(m.name, 'Material') AS "materialName",
             COALESCE(m.code, '') AS "materialCode",
             COALESCE(m.unit, '') AS unit
      FROM activity_material_allocations a
      LEFT JOIN materials m ON m.id = a."materialId"
      WHERE a."activityId" = ${activityId}
      ORDER BY m.name ASC
    `;
  },

  async sumAllocatedForMaterial(projectId, materialId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT COALESCE(SUM("plannedQuantity"), 0) AS allocated,
             COALESCE(SUM("approvedAdditionalQuantity"), 0) AS approved
      FROM activity_material_allocations
      WHERE "projectId" = ${projectId} AND "materialId" = ${materialId}
    `;
    return rows[0] || { allocated: 0, approved: 0 };
  },

  async upsertAllocation({ projectId, activityId, materialId, plannedQuantity = 0, approvedAdditionalQuantity = 0, createdById }, tx) {
    await db(tx).$executeRaw`
      INSERT INTO activity_material_allocations (
        id, "projectId", "activityId", "materialId",
        "plannedQuantity", "approvedAdditionalQuantity",
        "createdById", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}, ${projectId}, ${activityId}, ${materialId},
        ${plannedQuantity}, ${approvedAdditionalQuantity},
        ${createdById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT ("activityId", "materialId") DO UPDATE SET
        "plannedQuantity" = activity_material_allocations."plannedQuantity" + EXCLUDED."plannedQuantity",
        "approvedAdditionalQuantity" = activity_material_allocations."approvedAdditionalQuantity" + EXCLUDED."approvedAdditionalQuantity",
        "updatedAt" = CURRENT_TIMESTAMP
    `;
  },

  async updateAllocationQuantity(allocationId, plannedQuantity, tx) {
    await db(tx).$executeRaw`
      UPDATE activity_material_allocations
      SET "plannedQuantity" = ${plannedQuantity},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${allocationId}
    `;
  },

  async deleteAllocation(allocationId, tx) {
    await db(tx).$executeRaw`DELETE FROM activity_material_allocations WHERE id = ${allocationId}`;
  },

  async deleteAllocationsForActivity(activityId, tx) {
    await db(tx).$executeRaw`DELETE FROM activity_material_allocations WHERE "activityId" = ${activityId}`;
  },

  async countActivityMaterialConsumption(activityId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT COUNT(*)::int AS count
      FROM material_consumptions
      WHERE "activityId" = ${activityId}
    `;
    return rows[0]?.count || 0;
  },

  async countActivityConsumption(activityId, materialId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT COUNT(*)::int AS count
      FROM material_consumptions
      WHERE "activityId" = ${activityId} AND "materialId" = ${materialId}
    `;
    return rows[0]?.count || 0;
  },

  async findActivity(activityId) {
    const rows = await prisma.$queryRaw`
      SELECT id, "projectId", title, status
      FROM activities
      WHERE id = ${activityId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findRequest(requestId, tx) {
    const requests = await db(tx).$queryRaw`
      SELECT r.id,
             r."requestNumber",
             r."projectId",
             r."activityId",
             r.status,
             r.urgency,
             r.justification,
             r."reviewNotes",
             r."rejectionReason",
             r."createdAt",
             r."approvalHistory",
             u."fullName" AS "requestedByName",
             act.title AS "activityTitle",
             p."projectName" AS "projectName",
             p."projectCode" AS "projectCode"
      FROM material_requests r
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN activities act ON act.id = r."activityId"
      LEFT JOIN projects p ON p.id = r."projectId"
      WHERE r.id = ${requestId}
      LIMIT 1
    `;
    if (!requests[0]) return null;
    const items = await db(tx).$queryRaw`
      SELECT id, "materialRequestId", "itemName", quantity, unit, "estimatedUnitCost", "approvedQuantity", "materialId"
      FROM material_request_items
      WHERE "materialRequestId" = ${requestId}
      ORDER BY "createdAt" ASC
    `;
    return { ...requests[0], items };
  },

  async findActivityRequests(activityId) {
    const requests = await prisma.$queryRaw`
      SELECT r.id,
             r."requestNumber",
             r."projectId",
             r."activityId",
             r.status,
             r.urgency,
             r.justification,
             r."reviewNotes",
             r."rejectionReason",
             r."createdAt",
             u."fullName" AS "requestedByName"
      FROM material_requests r
      LEFT JOIN users u ON u.id = r."requestedById"
      WHERE r."activityId" = ${activityId}
      ORDER BY r."createdAt" DESC
    `;
    if (!requests.length) return [];
    const items = await prisma.$queryRaw`
      SELECT i.id, i."materialRequestId", i."itemName", i.quantity, i.unit, i."approvedQuantity", i."materialId"
      FROM material_request_items i
      JOIN material_requests r ON r.id = i."materialRequestId"
      WHERE r."activityId" = ${activityId}
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async findPendingProjectRequests(projectId) {
    const requests = await prisma.$queryRaw`
      SELECT r.id,
             r."requestNumber",
             r."projectId",
             r."activityId",
             r.status,
             r.urgency,
             r.justification,
             r."createdAt",
             u."fullName" AS "requestedByName",
             act.title AS "activityTitle",
             p."projectName" AS "projectName",
             p."projectCode" AS "projectCode"
      FROM material_requests r
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN activities act ON act.id = r."activityId"
      LEFT JOIN projects p ON p.id = r."projectId"
      WHERE r."projectId" = ${projectId}
        AND r.status IN ('PENDING', 'PARTIALLY_APPROVED', 'CHANGES_REQUESTED')
      ORDER BY r."createdAt" DESC
    `;
    if (!requests.length) return [];
    const items = await prisma.$queryRaw`
      SELECT i.id, i."materialRequestId", i."itemName", i.quantity, i.unit, i."approvedQuantity", i."materialId"
      FROM material_request_items i
      JOIN material_requests r ON r.id = i."materialRequestId"
      WHERE r."projectId" = ${projectId}
        AND r.status IN ('PENDING', 'PARTIALLY_APPROVED', 'CHANGES_REQUESTED')
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async findProjectRequests(projectId) {
    const requests = await prisma.$queryRaw`
      SELECT r.id,
             r."requestNumber",
             r."projectId",
             r."activityId",
             r.status,
             r.urgency,
             r.justification,
             r."requiredDate",
             r."createdAt",
             u."fullName" AS "requestedByName",
             act.title AS "activityTitle",
             p."projectName" AS "projectName",
             p."projectCode" AS "projectCode"
      FROM material_requests r
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN activities act ON act.id = r."activityId"
      LEFT JOIN projects p ON p.id = r."projectId"
      WHERE r."projectId" = ${projectId}
      ORDER BY r."createdAt" DESC
    `;
    if (!requests.length) return [];
    const items = await prisma.$queryRaw`
      SELECT i.id, i."materialRequestId", i."itemName", i.quantity, i.unit, i."approvedQuantity", i."materialId", i."estimatedUnitCost"
      FROM material_request_items i
      JOIN material_requests r ON r.id = i."materialRequestId"
      WHERE r."projectId" = ${projectId}
      ORDER BY i."createdAt" ASC
    `;
    return attachItems(requests, items);
  },

  async updateRequestItemMaterial(itemId, materialId, tx) {
    await db(tx).$executeRaw`
      UPDATE material_request_items
      SET "materialId" = ${materialId}::text
      WHERE id = ${itemId}
    `;
  },

  async updateRequestItemApproved(itemId, approvedQuantity, tx) {
    await db(tx).$executeRaw`
      UPDATE material_request_items
      SET "approvedQuantity" = ${approvedQuantity}::numeric
      WHERE id = ${itemId}
    `;
  },

  async decideRequest({ requestId, decision, managerId, reviewNotes, rejectionReason, historyEntry }, tx) {
    const historyJson = JSON.stringify([historyEntry]);
    await db(tx).$executeRaw`
      UPDATE material_requests SET
        status = ${decision}::"MaterialRequestStatus",
        "reviewedById" = ${managerId},
        "reviewedAt" = CURRENT_TIMESTAMP,
        "reviewNotes" = ${reviewNotes || null},
        "rejectionReason" = ${rejectionReason || null},
        "procurementStatus" = CASE WHEN ${decision} = 'APPROVED' THEN 'NOT_ORDERED' ELSE "procurementStatus" END,
        "approvalHistory" = COALESCE("approvalHistory", '[]'::jsonb) || ${historyJson}::jsonb,
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${requestId}
    `;
  },

  async createAuditLog({ actorUserId, action, entityId, details }, tx) {
    await db(tx).auditLog.create({
      data: {
        actorUserId,
        action,
        entityType: "MaterialRequest",
        entityId,
        details,
      },
    });
  },
};
