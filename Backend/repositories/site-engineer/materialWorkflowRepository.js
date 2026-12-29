import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";

const db = (tx) => tx || prisma;
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

export const seMaterialWorkflowRepository = {
  async findAssignedActivity(engineerId, activityId) {
    const rows = await prisma.$queryRaw`
      SELECT a.id, a."projectId", a.title, a.status, a."leadAssigneeId"
      FROM activities a
      WHERE a.id = ${activityId}
        AND (
          a."leadAssigneeId" = ${engineerId}
          OR EXISTS (
            SELECT 1 FROM activity_assignees aa
            WHERE aa."activityId" = a.id
              AND aa."siteEngineerId" = ${engineerId}
              AND aa."isActive" = true
          )
        )
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findProject(projectId) {
    const rows = await prisma.$queryRaw`
      SELECT id, "projectName", "projectManagerId"
      FROM projects
      WHERE id = ${projectId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findProjectPlanItems(projectId) {
    return prisma.$queryRaw`
      SELECT r.id,
             r."materialId",
             r.name,
             r.unit,
             r."plannedQuantity",
             COALESCE(m.code, '') AS "materialCode",
             COALESCE(m.name, r.name) AS "materialName",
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
      ORDER BY r.name ASC
    `;
  },

  async findActivityAllocations(activityId) {
    return prisma.$queryRaw`
      SELECT a.id,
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

  async findActivityRequests(activityId) {
    const requests = await prisma.$queryRaw`
      SELECT r.id, r."requestNumber", r."activityId", r.status, r.urgency, r.justification,
             r."reviewNotes", r."rejectionReason", r."createdAt"
      FROM material_requests r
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
    const byRequest = new Map();
    for (const item of items) {
      if (!byRequest.has(item.materialRequestId)) byRequest.set(item.materialRequestId, []);
      byRequest.get(item.materialRequestId).push(item);
    }
    return requests.map((request) => ({ ...request, items: byRequest.get(request.id) || [] }));
  },

  async findEngineerActivityRequests(engineerId, limit = 100) {
    const requests = await prisma.$queryRaw`
      SELECT r.id, r."requestNumber", r."projectId", r."activityId", r.status, r.urgency, r.justification,
             r."reviewNotes", r."rejectionReason", r."requiredDate", r."procurementStatus",
             r."purchaseOrderRef", r."supplierName", r."orderedQuantity", r."expectedDeliveryDate",
             r."createdAt",
             p."projectName", a.title AS "activityTitle"
      FROM material_requests r
      JOIN projects p ON p.id = r."projectId"
      LEFT JOIN activities a ON a.id = r."activityId"
      WHERE r."requestedById" = ${engineerId}
        AND r."activityId" IS NOT NULL
      ORDER BY r."createdAt" DESC
      LIMIT ${Number(limit)}
    `;
    if (!requests.length) return [];
    const items = await prisma.$queryRaw`
      SELECT i.id, i."materialRequestId", i."itemName", i.quantity, i.unit, i."approvedQuantity", i."materialId"
      FROM material_request_items i
      WHERE i."materialRequestId" IN (
        SELECT r.id FROM material_requests r
        WHERE r."requestedById" = ${engineerId}
          AND r."activityId" IS NOT NULL
      )
      ORDER BY i."createdAt" ASC
    `;
    const byRequest = new Map();
    for (const item of items) {
      if (!byRequest.has(item.materialRequestId)) byRequest.set(item.materialRequestId, []);
      byRequest.get(item.materialRequestId).push(item);
    }
    return requests.map((request) => ({ ...request, items: byRequest.get(request.id) || [] }));
  },

  async findPlanMaterial(projectId, materialId) {
    const rows = await prisma.$queryRaw`
      SELECT id, "materialId", name, unit, "plannedQuantity"
      FROM resource_plan_items
      WHERE "projectId" = ${projectId}
        AND "materialId" = ${materialId}
        AND category = 'MATERIAL'
        AND "archivedAt" IS NULL
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findMaterial(materialId) {
    const rows = await prisma.$queryRaw`
      SELECT id, code, name, unit FROM materials WHERE id = ${materialId} LIMIT 1
    `;
    return rows[0] || null;
  },

  async cancelRequest(requestId, engineerId) {
    const rows = await prisma.$queryRaw`
      UPDATE material_requests
      SET status = 'CANCELLED', "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${requestId}
        AND "requestedById" = ${engineerId}
        AND status IN ('PENDING', 'CHANGES_REQUESTED')
      RETURNING id
    `;
    return rows.length > 0;
  },

  async updatePendingRequest(requestId, engineerId, { urgency, justification, requiredDate, items, requestedMaterials }) {
    const rows = await prisma.$queryRaw`
      SELECT id, "projectId", status
      FROM material_requests
      WHERE id = ${requestId} AND "requestedById" = ${engineerId}
      LIMIT 1
    `;
    const existing = rows[0];
    if (!existing) return null;
    if (!["PENDING", "CHANGES_REQUESTED"].includes(existing.status)) return "LOCKED";

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE material_requests
        SET "requestedMaterials" = ${requestedMaterials},
            urgency = ${urgency || "NORMAL"}::"RequestUrgency",
            justification = ${justification || null},
            "requiredDate" = ${requiredDate || null},
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = ${requestId}
      `;

      await tx.$executeRaw`DELETE FROM material_request_items WHERE "materialRequestId" = ${requestId}`;

      for (const item of items) {
        await tx.$executeRaw`
          INSERT INTO material_request_items (
            id, "materialRequestId", "itemName", quantity, unit,
            "estimatedUnitCost", "materialId", "createdAt"
          ) VALUES (
            ${randomUUID()}, ${requestId}, ${item.itemName}, ${item.quantity}, ${item.unit},
            ${null}, ${item.materialId || null}, CURRENT_TIMESTAMP
          )
        `;
      }
    });

    return this.findRequestById(requestId);
  },

  async insertActivityRequest({ request, items }) {
    const requestId = randomUUID();
    const requestNumber = `MR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO material_requests (
          id, "requestNumber", "projectId", "requestedById", "requestedMaterials",
          "totalEstimatedCost", urgency, status, justification, "deliveryLocation",
          "activityId", "requiredDate", "createdAt", "updatedAt"
        ) VALUES (
          ${requestId}, ${requestNumber}, ${request.projectId}, ${request.requestedById},
          ${request.requestedMaterials}, ${null}, ${request.urgency || "NORMAL"}::"RequestUrgency",
          'PENDING'::"MaterialRequestStatus", ${request.justification || null}, ${null},
          ${request.activityId}, ${request.requiredDate || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;

      for (const item of items) {
        await tx.$executeRaw`
          INSERT INTO material_request_items (
            id, "materialRequestId", "itemName", quantity, unit,
            "estimatedUnitCost", "materialId", "createdAt"
          ) VALUES (
            ${randomUUID()}, ${requestId}, ${item.itemName}, ${item.quantity}, ${item.unit},
            ${null}, ${item.materialId}, CURRENT_TIMESTAMP
          )
        `;
      }
    });

    return this.findRequestById(requestId);
  },

  async findRequestById(requestId) {
    const requests = await prisma.$queryRaw`
      SELECT r.id, r."requestNumber", r."projectId", r."activityId", r.status, r.urgency,
             r.justification, r."createdAt"
      FROM material_requests r
      WHERE r.id = ${requestId}
      LIMIT 1
    `;
    if (!requests[0]) return null;
    const items = await prisma.$queryRaw`
      SELECT id, "itemName", quantity, unit, "approvedQuantity", "materialId"
      FROM material_request_items
      WHERE "materialRequestId" = ${requestId}
    `;
    return { ...requests[0], items };
  },

  async listDeliveries(engineerId, { status } = {}) {
    const statusFilter = status && status !== "ALL" ? status : null;
    return prisma.$queryRaw`
      SELECT d.id,
             d."deliveryNumber",
             d."projectId",
             p."projectName",
             d."materialId",
             COALESCE(m.name, d."materialName") AS "materialName",
             COALESCE(m.code, '') AS "materialCode",
             d.unit,
             d."supplierName",
             d."orderedQuantity",
             d."receivedQuantity",
             COALESCE(d."damagedQuantity", 0) AS "damagedQuantity",
             COALESCE(d."missingQuantity", 0) AS "missingQuantity",
             d."acceptedQuantity",
             d."expectedDeliveryDate",
             d."actualDeliveryDate",
             d."deliveryStatus",
             d."inspectionStatus",
             d."inspectionNotes",
             d."receivedCondition",
             d."receivedByName",
             d."documents",
             d."materialRequestId",
             d."purchaseOrderId",
             po."orderNumber" AS "poNumber",
             COALESCE(poi."unitPrice", m."unitPrice", 0) AS "unitPrice",
             d."notes",
             d."discrepancyReason",
             (
               COALESCE(d."acceptedQuantity", 0)
               + COALESCE(d."damagedQuantity", 0)
               + COALESCE(d."missingQuantity", 0)
             ) AS "confirmedQuantity"
      FROM material_deliveries d
      JOIN projects p ON p.id = d."projectId"
      LEFT JOIN materials m ON m.id = d."materialId"
      LEFT JOIN purchase_orders po ON po.id = d."purchaseOrderId"
      LEFT JOIN LATERAL (
        SELECT COALESCE(NULLIF(pol."unitRateETB", 0), NULLIF(mri."estimatedUnitCost", 0))::float AS "unitPrice"
        FROM purchase_order_lines pol
        LEFT JOIN material_request_items mri ON mri.id = pol."materialRequestItemId"
        WHERE pol."purchaseOrderId" = d."purchaseOrderId"
          AND (
            (d."materialId" IS NOT NULL AND mri."materialId" = d."materialId")
            OR LOWER(TRIM(pol."itemName")) = LOWER(TRIM(COALESCE(d."materialName", m.name, '')))
          )
        ORDER BY CASE WHEN mri."materialId" = d."materialId" THEN 0 ELSE 1 END
        LIMIT 1
      ) poi ON true
      WHERE d."projectId" IN (
        SELECT p2.id FROM projects p2
        LEFT JOIN project_site_engineers pse
          ON pse."projectId" = p2.id AND pse."siteEngineerId" = ${engineerId}
        WHERE p2."siteEngineerId" = ${engineerId} OR pse."siteEngineerId" IS NOT NULL
      )
      AND (
        ${statusFilter}::text IS NULL
        OR d."deliveryStatus" = ${statusFilter}::text
        OR d."inspectionStatus" = ${statusFilter}::text
      )
      ORDER BY d."expectedDeliveryDate" DESC
    `;
  },

  async findDeliveryForEngineer(engineerId, deliveryId) {
    const rows = await prisma.$queryRaw`
      SELECT d.*
      FROM material_deliveries d
      WHERE d.id = ${deliveryId}
        AND d."projectId" IN (
          SELECT p.id FROM projects p
          LEFT JOIN project_site_engineers pse
            ON pse."projectId" = p.id AND pse."siteEngineerId" = ${engineerId}
          WHERE p."siteEngineerId" = ${engineerId} OR pse."siteEngineerId" IS NOT NULL
        )
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async recordReceipt({ delivery, engineerId, engineerName, batch }) {
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw`
        SELECT "orderedQuantity", "acceptedQuantity", "damagedQuantity", "missingQuantity"
        FROM material_deliveries
        WHERE id = ${delivery.id}
        FOR UPDATE
      `;
      const row = locked[0];
      const alreadyConfirmed = round2(
        Number(row.acceptedQuantity || 0) + Number(row.damagedQuantity || 0) + Number(row.missingQuantity || 0)
      );
      const ordered = Number(row.orderedQuantity);

      if (alreadyConfirmed + batch.received > ordered + 0.001) {
        const error = new Error(
          `Received quantity exceeds the ordered ${ordered}. Already confirmed ${alreadyConfirmed}, remaining ${Math.max(0, ordered - alreadyConfirmed)}.`
        );
        error.statusCode = 400;
        throw error;
      }

      const cumulativeReceived = alreadyConfirmed + batch.received;
      const fullyReceived = cumulativeReceived >= ordered - 0.001;

      if (batch.usable > 0) {
        await tx.$executeRaw`
          INSERT INTO stock_movements (
            id, "materialId", "movementType", quantity, "projectId",
            reference, notes, "createdById", "createdAt"
          ) VALUES (
            ${randomUUID()}, ${delivery.materialId}, 'RECEIPT'::"MovementType", ${batch.usable},
            ${delivery.projectId}, ${delivery.deliveryNumber},
            ${`Receipt confirmed by ${engineerName || "Site Engineer"}`}, ${engineerId}, CURRENT_TIMESTAMP
          )
        `;
      }

      const actualDeliveryDate = batch.receivedDate ? new Date(batch.receivedDate) : new Date();
      const validDeliveryDate = Number.isNaN(actualDeliveryDate.getTime()) ? new Date() : actualDeliveryDate;
      const attachments = batch.attachmentUrl ? [batch.attachmentUrl] : [];

      await tx.$executeRaw`
        UPDATE material_deliveries SET
          "receivedQuantity" = ${cumulativeReceived},
          "damagedQuantity" = COALESCE("damagedQuantity", 0) + ${batch.damaged},
          "missingQuantity" = COALESCE("missingQuantity", 0) + ${batch.missing},
          "acceptedQuantity" = COALESCE("acceptedQuantity", 0) + ${batch.usable},
          "rejectedQuantity" = COALESCE("rejectedQuantity", 0) + ${batch.damaged + batch.missing},
          "actualDeliveryDate" = ${validDeliveryDate},
          "deliveryStatus" = ${fullyReceived ? "DELIVERED" : "PARTIAL"},
          "inspectionStatus" = 'CONFIRMED',
          "inspectedAt" = CURRENT_TIMESTAMP,
          "inspectedById" = ${engineerId},
          "inspectionNotes" = ${batch.notes || null},
          "receivedById" = ${engineerId},
          "receivedByName" = ${engineerName || null},
          "receivedCondition" = ${batch.receivedCondition || "Good"},
          "documents" = CASE
            WHEN ${attachments.length > 0} THEN COALESCE("documents", '[]'::jsonb) || ${JSON.stringify(attachments)}::jsonb
            ELSE "documents"
          END,
          "discrepancyReason" = ${batch.damaged + batch.missing > 0 ? batch.discrepancyReason || "Quantity discrepancy recorded at receipt" : delivery.discrepancyReason || null},
          "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = ${delivery.id}
      `;

      if (delivery.materialRequestId) {
        const mrRows = await tx.$queryRaw`
          SELECT "activityId" FROM material_requests WHERE id = ${delivery.materialRequestId} LIMIT 1
        `;
        await tx.$executeRaw`
          UPDATE material_requests
          SET "procurementStatus" = ${fullyReceived ? "CONFIRMED" : "PARTIALLY_DELIVERED"},
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE id = ${delivery.materialRequestId}
        `;
        const activityId = mrRows[0]?.activityId;
        if (activityId) {
          await tx.$executeRaw`
            INSERT INTO activity_events (
              id, "activityId", "actorId", "eventType", message, metadata, "createdAt"
            ) VALUES (
              ${randomUUID()},
              ${activityId},
              ${engineerId},
              'MATERIAL_RECEIPT_CONFIRMED',
              ${`Confirmed receipt for ${delivery.deliveryNumber}: ${batch.usable} usable, ${batch.damaged} damaged, ${batch.missing} missing.`},
              ${JSON.stringify({ deliveryId: delivery.id, deliveryNumber: delivery.deliveryNumber, batch })}::jsonb,
              CURRENT_TIMESTAMP
            )
          `;
        }
      }
    });
  },

  async recordConsumption({ projectId, activityId, engineerId, engineerName, lines, totalUsageCost = 0 }) {
    await prisma.$transaction(async (tx) => {
      for (const line of lines) {
        await tx.$executeRaw`
          INSERT INTO material_consumptions (
            id, "materialId", "projectId", "materialName", quantity, unit,
            "consumptionDate", "recordedById", "recordedByName", "activityId",
            purpose, "isConfirmed", notes, "returnedQuantity", "wastedQuantity",
            "createdAt", "updatedAt"
          ) VALUES (
            ${randomUUID()}, ${line.materialId}, ${projectId}, ${line.materialName}, ${line.quantity}, ${line.unit},
            CURRENT_TIMESTAMP, ${engineerId}, ${engineerName || null}, ${activityId},
            ${line.purpose || null}, true, ${line.notes || null}, ${line.returnedQuantity}, ${line.wastedQuantity},
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          )
        `;
      }

      if (activityId && lines.length > 0) {
        const summaryText = lines
          .map((l) => `${l.quantity} ${l.unit} ${l.materialName}`)
          .join(", ");
        await tx.$executeRaw`
          INSERT INTO activity_events (
            id, "activityId", "actorId", "eventType", message, metadata, "createdAt"
          ) VALUES (
            ${randomUUID()},
            ${activityId},
            ${engineerId},
            'MATERIAL_USAGE_RECORDED',
            ${`Recorded material usage: ${summaryText}${totalUsageCost > 0 ? ` (Cost: ETB ${totalUsageCost.toLocaleString()})` : ""}`},
            ${JSON.stringify({ lines, totalUsageCost })}::jsonb,
            CURRENT_TIMESTAMP
          )
        `;
      }
    });
  },
};
