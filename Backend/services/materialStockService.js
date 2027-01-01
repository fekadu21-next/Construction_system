import prisma from "../config/prisma.js";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toIso = (value) => (value ? new Date(value).toISOString() : null);

/**
 * Read-only per-project stock ledger.
 * Available = receipts + returns + adjustments - used - damaged/wasted.
 * Only confirmed receipts (stock_movements rows written by the Site Engineer
 * on delivery confirmation) are counted, so purchase orders never inflate stock.
 */
export const materialStockService = {
  async listCatalogue() {
    return prisma.$queryRaw`
      SELECT m.id, m.code, m.name, m.unit, m."currentStock", c.name AS "categoryName"
      FROM materials m
      LEFT JOIN material_categories c ON c.id = m."categoryId"
      WHERE m."isActive" = true
      ORDER BY m.name ASC
    `;
  },

  async getProjectMaterialUnitPrices(projectId) {
    if (!projectId) return new Map();

    const [poPrices, planPrices, cataloguePrices] = await Promise.all([
      prisma.$queryRaw`
        SELECT DISTINCT ON (mri."materialId")
               mri."materialId",
               COALESCE(NULLIF(poi."unitRateETB", 0), NULLIF(mri."estimatedUnitCost", 0))::float AS "unitPrice"
        FROM purchase_order_lines poi
        JOIN purchase_orders po ON po.id = poi."purchaseOrderId"
        JOIN material_request_items mri ON mri.id = poi."materialRequestItemId"
        WHERE po."projectId" = ${projectId}
          AND po.status <> 'CANCELLED'
          AND mri."materialId" IS NOT NULL
          AND COALESCE(NULLIF(poi."unitRateETB", 0), NULLIF(mri."estimatedUnitCost", 0), 0) > 0
        ORDER BY mri."materialId", po."createdAt" DESC
      `.catch(() => []),
      prisma.$queryRaw`
        SELECT "materialId", "estimatedUnitRate"
        FROM resource_plan_items
        WHERE "projectId" = ${projectId}
          AND category = 'MATERIAL'
          AND "archivedAt" IS NULL
          AND "materialId" IS NOT NULL
          AND COALESCE("estimatedUnitRate", 0) > 0
      `.catch(() => []),
      prisma.$queryRaw`
        SELECT id AS "materialId", "unitPrice"
        FROM materials
        WHERE "isActive" = true AND COALESCE("unitPrice", 0) > 0
      `.catch(() => []),
    ]);

    const priceMap = new Map();
    for (const row of cataloguePrices) {
      if (row.materialId) priceMap.set(row.materialId, round2(row.unitPrice));
    }
    for (const row of planPrices) {
      if (row.materialId) priceMap.set(row.materialId, round2(row.estimatedUnitRate));
    }
    for (const row of poPrices) {
      if (row.materialId) priceMap.set(row.materialId, round2(row.unitPrice));
    }
    return priceMap;
  },

  async getProjectStock(projectId) {
    if (!projectId) return [];

    const [receipts, consumptions, adjustments, priceMap] = await Promise.all([
      prisma.$queryRaw`
        SELECT sm."materialId",
               COALESCE(m.name, 'Material') AS "materialName",
               COALESCE(m.code, '') AS "materialCode",
               COALESCE(m.unit, '') AS unit,
               COALESCE(m."reorderLevel", 0) AS "reorderLevel",
               SUM(sm.quantity) AS quantity
        FROM stock_movements sm
        LEFT JOIN materials m ON m.id = sm."materialId"
        WHERE sm."projectId" = ${projectId} AND sm."movementType" = 'RECEIPT'
        GROUP BY sm."materialId", m.name, m.code, m.unit, m."reorderLevel"
      `,
      prisma.$queryRaw`
        SELECT mc."materialId",
               MAX(mc."materialName") AS "materialName",
               MAX(mc.unit) AS unit,
               SUM(mc.quantity) AS used,
               SUM(mc."wastedQuantity") AS wasted,
               SUM(mc."returnedQuantity") AS returned
        FROM material_consumptions mc
        WHERE mc."projectId" = ${projectId}
        GROUP BY mc."materialId"
      `,
      prisma.$queryRaw`
        SELECT msa."materialId",
               COALESCE(MAX(m.name), 'Material') AS "materialName",
               COALESCE(MAX(m.code), '') AS "materialCode",
               COALESCE(MAX(m.unit), MAX(msa.unit), '') AS unit,
               SUM(msa.quantity) AS quantity
        FROM material_stock_adjustments msa
        LEFT JOIN materials m ON m.id = msa."materialId"
        WHERE msa."projectId" = ${projectId}
        GROUP BY msa."materialId"
      `,
      this.getProjectMaterialUnitPrices(projectId),
    ]);

    const rows = new Map();
    const ensure = (materialId) => {
      if (!rows.has(materialId)) {
        rows.set(materialId, {
          materialId,
          materialName: "Material",
          materialCode: "",
          unit: "",
          reorderLevel: 0,
          received: 0,
          used: 0,
          wasted: 0,
          returned: 0,
          adjustments: 0,
          available: 0,
        });
      }
      return rows.get(materialId);
    };

    for (const row of receipts) {
      const entry = ensure(row.materialId);
      entry.materialName = row.materialName || entry.materialName;
      entry.materialCode = row.materialCode || entry.materialCode;
      entry.unit = row.unit || entry.unit;
      entry.reorderLevel = round2(row.reorderLevel);
      entry.received = round2(row.quantity);
    }

    for (const row of consumptions) {
      const entry = ensure(row.materialId);
      entry.materialName = row.materialName || entry.materialName;
      entry.unit = row.unit || entry.unit;
      entry.used = round2(row.used);
      entry.wasted = round2(row.wasted);
      entry.returned = round2(row.returned);
    }

    for (const row of adjustments) {
      const entry = ensure(row.materialId);
      entry.materialName = row.materialName || entry.materialName;
      entry.materialCode = row.materialCode || entry.materialCode;
      entry.unit = entry.unit || row.unit;
      entry.adjustments = round2(row.quantity);
    }

    return [...rows.values()]
      .map((entry) => {
        const unitPrice = priceMap.get(entry.materialId) || 0;
        const netUsed = Math.max(0, round2(entry.used + entry.wasted - entry.returned));
        const available = round2(entry.received + entry.returned + entry.adjustments - entry.used - entry.wasted);
        const lowThreshold = entry.reorderLevel > 0 ? entry.reorderLevel : round2(entry.received * 0.15);
        const stockStatus =
          available <= 0 ? "Out of stock" : available <= lowThreshold ? "Low stock" : "Available";
        return {
          ...entry,
          unitPrice,
          receivedCost: round2(entry.received * unitPrice),
          usageCost: round2(netUsed * unitPrice),
          available,
          stockStatus,
        };
      })
      .sort((a, b) => a.materialName.localeCompare(b.materialName));
  },

  async getProjectHistory(projectId, { limit = 100 } = {}) {
    if (!projectId) return [];

    const take = Math.max(1, Math.min(200, parseInt(limit, 10) || 100));

    const [receipts, consumptions, adjustments, priceMap] = await Promise.all([
      prisma.$queryRaw`
        SELECT sm.id,
               'RECEIPT' AS type,
               sm."materialId",
               COALESCE(m.name, 'Material') AS "materialName",
               COALESCE(m.code, '') AS "materialCode",
               COALESCE(m.unit, '') AS unit,
               sm.quantity AS quantity,
               sm.reference AS source,
               sm.notes AS note,
               sm."createdAt",
               COALESCE(u."fullName", 'Site Engineer') AS "recordedBy",
               NULL AS "activityTitle",
               NULL AS purpose
        FROM stock_movements sm
        LEFT JOIN materials m ON m.id = sm."materialId"
        LEFT JOIN users u ON u.id = sm."createdById"
        WHERE sm."projectId" = ${projectId} AND sm."movementType" = 'RECEIPT'
        ORDER BY sm."createdAt" DESC
        LIMIT ${take}
      `,
      prisma.$queryRaw`
        SELECT mc.id,
               mc."materialId",
               COALESCE(m.name, mc."materialName") AS "materialName",
               COALESCE(m.code, '') AS "materialCode",
               mc.unit,
               mc.quantity AS "usedQuantity",
               mc."wastedQuantity",
               mc."returnedQuantity",
               mc."consumptionDate",
               mc."createdAt",
               COALESCE(mc."recordedByName", u."fullName", 'Site Engineer') AS "recordedBy",
               mc."activityId",
               a.title AS "activityTitle",
               mc.purpose,
               mc.notes AS note
        FROM material_consumptions mc
        LEFT JOIN materials m ON m.id = mc."materialId"
        LEFT JOIN users u ON u.id = mc."recordedById"
        LEFT JOIN activities a ON a.id = mc."activityId"
        WHERE mc."projectId" = ${projectId}
        ORDER BY mc."createdAt" DESC
        LIMIT ${take}
      `,
      prisma.$queryRaw`
        SELECT msa.id,
               msa."materialId",
               COALESCE(m.name, 'Material') AS "materialName",
               COALESCE(m.code, '') AS "materialCode",
               msa.unit,
               msa.quantity AS quantity,
               msa.reason AS note,
               msa."adjustmentDate",
               msa."createdAt",
               COALESCE(msa."adjustedByName", u."fullName", 'System') AS "recordedBy"
        FROM material_stock_adjustments msa
        LEFT JOIN materials m ON m.id = msa."materialId"
        LEFT JOIN users u ON u.id = msa."adjustedById"
        WHERE msa."projectId" = ${projectId}
        ORDER BY msa."createdAt" DESC
        LIMIT ${take}
      `,
      this.getProjectMaterialUnitPrices(projectId),
    ]);

    const history = [];

    for (const row of receipts) {
      const unitPrice = priceMap.get(row.materialId) || 0;
      const q = round2(row.quantity);
      history.push({
        id: row.id,
        type: "RECEIPT",
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        quantity: q,
        unitPrice,
        cost: round2(q * unitPrice),
        activityTitle: null,
        source: row.source || "Delivery confirmation",
        recordedBy: row.recordedBy,
        note: row.note || null,
        date: toIso(row.createdAt),
      });
    }

    for (const row of consumptions) {
      const used = round2(row.usedQuantity);
      const wasted = round2(row.wastedQuantity);
      const returned = round2(row.returnedQuantity);
      const unitPrice = priceMap.get(row.materialId) || 0;
      const base = {
        id: row.id,
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        unitPrice,
        activityId: row.activityId || null,
        activityTitle: row.activityTitle || null,
        source: row.purpose || "Site usage",
        recordedBy: row.recordedBy,
        note: row.note || null,
        date: toIso(row.createdAt),
      };

      if (used !== 0) history.push({ ...base, id: `${row.id}-usage`, type: "USAGE", quantity: used, cost: round2(used * unitPrice) });
      if (wasted !== 0) history.push({ ...base, id: `${row.id}-waste`, type: "WASTAGE", quantity: wasted, cost: round2(wasted * unitPrice) });
      if (returned !== 0) history.push({ ...base, id: `${row.id}-return`, type: "RETURN", quantity: returned, cost: round2(-returned * unitPrice) });
    }

    for (const row of adjustments) {
      history.push({
        id: row.id,
        type: "ADJUSTMENT",
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        quantity: round2(row.quantity),
        activityTitle: null,
        source: row.note || "Authorized adjustment",
        recordedBy: row.recordedBy,
        note: null,
        date: toIso(row.createdAt),
      });
    }

    return history
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, take);
  },

  async getActivityUsageTotals(activityId) {
    if (!activityId) return {};
    const rows = await prisma.$queryRaw`
      SELECT "materialId",
             SUM(quantity) AS used,
             SUM("wastedQuantity") AS wasted,
             SUM("returnedQuantity") AS returned
      FROM material_consumptions
      WHERE "activityId" = ${activityId}
      GROUP BY "materialId"
    `;

    return rows.reduce((acc, row) => {
      acc[row.materialId] = {
        used: round2(row.used),
        wasted: round2(row.wasted),
        returned: round2(row.returned),
      };
      return acc;
    }, {});
  },
};

export default materialStockService;
