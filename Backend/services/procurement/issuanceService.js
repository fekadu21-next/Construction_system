import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";
import { procurementRequestService, matchCatalogueMaterial } from "./requestService.js";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? round2(parsed) : 0;
};

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value, max = 300) => String(value || "").trim().slice(0, max);
const asHistory = (value) => (Array.isArray(value) ? value : []);
const generateNumber = (prefix) =>
  `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

const APPROVED_STATUSES = ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"];
const URGENT_PRIORITIES = ["CRITICAL", "EMERGENCY", "HIGH"];

const historyTotalsByItem = (history, decision) => {
  const totals = new Map();
  for (const entry of asHistory(history)) {
    if (entry.decision !== decision) continue;
    for (const line of entry.items || []) {
      totals.set(line.itemId, round2((totals.get(line.itemId) || 0) + toNumber(line.quantity)));
    }
  }
  return totals;
};

async function writeAudit(tx, actorUserId, action, entityType, entityId, details) {
  await tx.auditLog.create({
    data: { actorUserId, action, entityType, entityId, details },
  });
}

async function notifyParties(parties, { title, message, type = "INFO", category }) {
  const meta = {
    projectId: parties?.projectId || null,
    location: parties?.location || null,
    ownership: parties?.ownership || null,
    checkpoint: parties?.checkpoint || null,
  };
  try {
    const jobs = [];
    if (parties?.requestedById && parties.seLink) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: parties.requestedById,
          recipientRole: "SITE_ENGINEER",
          title,
          message,
          type,
          category,
          link: parties.seLink,
          ...meta,
        })
      );
    }
    if (parties?.projectManagerId && parties.pmLink) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: parties.projectManagerId,
          recipientRole: "PROJECT_MANAGER",
          title,
          message,
          type,
          category,
          link: parties.pmLink,
          ...meta,
        })
      );
    }
    await Promise.allSettled(jobs);
  } catch (error) {
    console.warn("Material issuance notification failed:", error.message);
  }
}

const MATERIAL_QUEUE_INCLUDE = {
  project: {
    select: {
      id: true,
      projectName: true,
      projectCode: true,
      location: true,
      projectManagerId: true,
      projectManager: { select: { id: true, fullName: true, email: true } },
      siteEngineer: { select: { id: true, fullName: true, email: true } },
    },
  },
  requestedBy: { select: { id: true, fullName: true, email: true } },
  reviewedBy: { select: { id: true, fullName: true, email: true } },
  items: { orderBy: { createdAt: "asc" } },
};

async function enrichMaterialQueueRows(rows) {
  const materials = await prisma.material.findMany({
    select: { id: true, code: true, name: true, unit: true, currentStock: true, reorderLevel: true },
  });
  const materialById = new Map(materials.map((material) => [material.id, material]));

  return rows.map((row) => {
    const issued = historyTotalsByItem(row.approvalHistory, "ISSUED_FROM_STOCK");
    const returned = historyTotalsByItem(row.approvalHistory, "RETURNED_TO_STORE");
    let hasIssuableLine = false;
    let hasRemainingLine = false;
    let partiallyIssued = false;

    const items = row.items.map((item) => {
      const approvedQuantity =
        item.approvedQuantity === null ? toNumber(item.quantity) : toNumber(item.approvedQuantity);
      const catalogueMaterial =
        (item.materialId ? materialById.get(item.materialId) : null) ||
        matchCatalogueMaterial(item.itemName, materials);
      const stock = catalogueMaterial ? toNumber(catalogueMaterial.currentStock) : null;
      const issuedQuantity = issued.get(item.id) || 0;
      const returnedQuantity = returned.get(item.id) || 0;
      const remainingQuantity = round2(Math.max(0, approvedQuantity - issuedQuantity));
      const returnableQuantity = round2(Math.max(0, issuedQuantity - returnedQuantity));
      const issuable = Boolean(catalogueMaterial) && remainingQuantity > 0 && (stock || 0) > 0;
      if (issuable) hasIssuableLine = true;
      if (remainingQuantity > 0) hasRemainingLine = true;
      if (issuedQuantity > 0 && remainingQuantity > 0) partiallyIssued = true;

      let coverage = "UNLINKED";
      if (catalogueMaterial) {
        if (stock >= approvedQuantity) coverage = "IN_STOCK";
        else if (stock > 0) coverage = "PARTIAL";
        else coverage = "TO_ORDER";
      }

      return {
        ...item,
        materialId: item.materialId || catalogueMaterial?.id || null,
        quantity: toNumber(item.quantity),
        approvedQuantity: item.approvedQuantity === null ? null : toNumber(item.approvedQuantity),
        estimatedUnitCost:
          item.estimatedUnitCost === null ? null : toNumber(item.estimatedUnitCost),
        stock,
        stockCode: catalogueMaterial?.code || null,
        stockName: catalogueMaterial?.name || null,
        reorderLevel: catalogueMaterial ? toNumber(catalogueMaterial.reorderLevel) : null,
        issuedQuantity,
        returnedQuantity,
        remainingQuantity,
        returnableQuantity,
        issuableQuantity: issuable ? round2(Math.min(remainingQuantity, stock)) : 0,
        coverage,
      };
    });

    const fullyIssued = items.length > 0 && !hasRemainingLine;
    return {
      ...row,
      totalEstimatedCost: row.totalEstimatedCost === null ? null : toNumber(row.totalEstimatedCost),
      items,
      fullyIssued,
      partiallyIssued,
      hasIssuableLine,
      dispatchState: fullyIssued ? "COMPLETED" : !hasIssuableLine ? "BLOCKED" : partiallyIssued ? "PARTIAL" : "READY",
    };
  });
}

const SIV_INCLUDE = {
  material: { select: { id: true, code: true, name: true, unit: true, currentStock: true } },
  project: {
    select: {
      id: true,
      projectName: true,
      projectCode: true,
      projectManagerId: true,
      projectManager: { select: { id: true, fullName: true, email: true } },
      siteEngineer: { select: { id: true, fullName: true, email: true } },
    },
  },
  materialRequest: {
    select: {
      id: true,
      requestNumber: true,
      requestedById: true,
      status: true,
      requestedBy: { select: { id: true, fullName: true, email: true } },
      reviewedBy: { select: { id: true, fullName: true, email: true } },
    },
  },
  createdBy: { select: { id: true, fullName: true } },
};

function buildSivGroup(movements) {
  // movements may arrive in any order; sort chronologically for stable output
  const ordered = [...movements].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const first = ordered[0];
  const sivNumber = first.sivNumber || first.reference || "SIV";
  const request =
    ordered.find((m) => m.materialRequest)?.materialRequest ||
    (first.reference && first.reference.startsWith("SIV-") && !first.sivNumber
      ? { id: null, requestNumber: first.reference.slice(4), requestedById: null }
      : null);
  return {
    sivNumber,
    gatePassRef: ordered.find((m) => m.gatePassRef)?.gatePassRef || null,
    recipientName: ordered.find((m) => m.recipientName)?.recipientName || null,
    binLocation: ordered.find((m) => m.binLocation)?.binLocation || null,
    costCode: ordered.find((m) => m.costCode)?.costCode || null,
    reference: first.reference || null,
    notes: first.notes || null,
    project: first.project || null,
    materialRequest: request,
    issuedBy: first.createdBy || null,
    createdAt: first.createdAt,
    updatedAt: ordered[ordered.length - 1].createdAt,
    items: ordered.map((m) => {
      const qty = toNumber(m.quantity);
      const unitPrice = toNumber(m.unitPrice) > 0 ? toNumber(m.unitPrice) : toNumber(m.material?.unitPrice);
      const totalCost = toNumber(m.totalCost) > 0 ? toNumber(m.totalCost) : round2(qty * unitPrice);
      return {
        movementId: m.id,
        materialId: m.materialId,
        materialRequestItemId: m.materialRequestItemId || null,
        code: m.material?.code || null,
        materialName: m.material?.name || "Material",
        unit: m.material?.unit || "",
        quantity: qty,
        unitPrice,
        totalCost,
        stockNow: m.material ? toNumber(m.material.currentStock) : null,
        binLocation: m.binLocation || null,
      };
    }),
    totalValueETB: round2(
      ordered.reduce((sum, m) => {
        const qty = toNumber(m.quantity);
        const unitPrice = toNumber(m.unitPrice) > 0 ? toNumber(m.unitPrice) : toNumber(m.material?.unitPrice);
        const totalCost = toNumber(m.totalCost) > 0 ? toNumber(m.totalCost) : round2(qty * unitPrice);
        return sum + totalCost;
      }, 0)
    ),
  };
}

const ACTIVE_EQUIPMENT_STATUSES = ["ON_SITE", "ASSIGNED"];

export const issuanceService = {
  // ---------------------------------------------------------------- materials
  async listMaterialQueue({ queue = "ready", status, urgency, projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
    const queueKey = String(queue || "ready").toLowerCase();

    const where = {
      status: { in: [...APPROVED_STATUSES, "FULFILLED"] },
      project: { archivedAt: null },
    };
    if (status && status !== "ALL" && queueKey === "all") where.status = status;
    if (urgency && urgency !== "ALL") where.urgency = urgency;
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      where.AND = [
        {
          OR: [
            { requestNumber: { contains: term, mode: "insensitive" } },
            { requestedMaterials: { contains: term, mode: "insensitive" } },
            { project: { projectName: { contains: term, mode: "insensitive" } } },
            { project: { projectCode: { contains: term, mode: "insensitive" } } },
          ],
        },
      ];
    }

    const [rows, projects] = await Promise.all([
      prisma.materialRequest.findMany({
        where,
        orderBy: [{ urgency: "desc" }, { createdAt: "desc" }],
        include: MATERIAL_QUEUE_INCLUDE,
      }),
      prisma.project.findMany({
        where: { archivedAt: null, materialRequests: { some: { status: { in: [...APPROVED_STATUSES, "FULFILLED"] } } } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const enriched = await enrichMaterialQueueRows(rows);
    const ready = enriched.filter((r) => r.hasIssuableLine && !r.fullyIssued);
    const partial = enriched.filter((r) => r.partiallyIssued && r.hasIssuableLine);
    const blocked = enriched.filter((r) => !r.fullyIssued && !r.hasIssuableLine);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [issuedTodayLines, returnedToday, lowStockCount, urgentReady] = await Promise.all([
      prisma.stockMovement.count({ where: { movementType: "ISSUANCE", createdAt: { gte: todayStart } } }),
      prisma.stockMovement.count({ where: { movementType: "RETURN", createdAt: { gte: todayStart } } }),
      prisma.material
        .findMany({ where: { isActive: true }, select: { currentStock: true, reorderLevel: true } })
        .then((stockRows) => stockRows.filter((m) => toNumber(m.currentStock) <= toNumber(m.reorderLevel)).length)
        .catch(() => 0),
      Promise.resolve(ready.filter((r) => URGENT_PRIORITIES.includes(r.urgency)).length),
    ]);

    let filtered = enriched;
    if (queueKey === "ready") filtered = ready;
    else if (queueKey === "partial") filtered = partial;
    else if (queueKey === "blocked") filtered = blocked;
    else if (queueKey === "completed") filtered = enriched.filter((r) => r.fullyIssued);
    else filtered = enriched.filter((r) => !r.fullyIssued);

    if (urgency && urgency !== "ALL") filtered = filtered.filter((r) => r.urgency === urgency);

    const total = filtered.length;
    return {
      requests: filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum),
      projects,
      stats: {
        ready: ready.length,
        partial: partial.length,
        blocked: blocked.length,
        urgentReady,
        issuedTodayLines,
        returnedToday,
        lowStockCount,
        total,
      },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async issueMaterial(id, officerId, payload = {}) {
    // Single source of truth: procurementRequestService.issueFromStock
    // (validates approved lines, deducts stock, writes SIV movements + history,
    // notifies Site Engineer and Project Manager). Extended payload carries
    // recipient, warehouse bin, gate pass and cost code for the SIV.
    return procurementRequestService.issueFromStock(id, officerId, payload);
  },

  async returnMaterial(id, officerId, payload = {}) {
    const lines = Array.isArray(payload.items) ? payload.items : [];
    if (!lines.length) fail(400, "Add at least one item to return to store");
    const reason = text(payload.reason, 300);
    if (reason.length < 3) fail(400, "Enter the reason for returning material to store (e.g. surplus from completed pour)");
    const condition = text(payload.condition, 60) || "Good";
    const binLocation = text(payload.binLocation, 120) || null;
    const gatePassRef = text(payload.gatePassRef, 80) || null;
    const receivedByName = text(payload.receivedByName, 120) || null;
    const notes = text(payload.notes, 500);
    const returnRef = generateNumber("SRT");

    const result = await prisma.$transaction(async (tx) => {
      const row = await tx.materialRequest.findUnique({
        where: { id },
        include: {
          items: true,
          project: { select: { id: true, projectName: true, location: true, projectManagerId: true } },
        },
      });
      if (!row) fail(404, "Material request not found");
      if (![...APPROVED_STATUSES, "FULFILLED"].includes(row.status)) {
        fail(400, "Materials can only be returned to store against an approved or fulfilled material request");
      }

      const issued = historyTotalsByItem(row.approvalHistory, "ISSUED_FROM_STOCK");
      const returned = historyTotalsByItem(row.approvalHistory, "RETURNED_TO_STORE");
      const movements = [];

      for (const line of lines) {
        const item = row.items.find((entry) => entry.id === line.itemId);
        if (!item) fail(400, "One of the items does not belong to this request");
        if (!item.materialId) {
          fail(400, `"${item.itemName}" is not linked to the material catalogue, so it cannot be returned into warehouse stock.`);
        }
        const quantity = toNumber(line.quantity);
        if (quantity <= 0) fail(400, `Return quantity for "${item.itemName}" must be greater than zero`);
        const returnable = round2((issued.get(item.id) || 0) - (returned.get(item.id) || 0));
        if (returnable <= 0) {
          fail(400, `"${item.itemName}" has no issued quantity left to return (issued ${issued.get(item.id) || 0} ${item.unit}, already returned ${returned.get(item.id) || 0})`);
        }
        if (quantity > returnable) {
          fail(400, `Returning ${quantity} ${item.unit} of "${item.itemName}" exceeds the returnable ${returnable} ${item.unit} (issued minus already returned)`);
        }

        const material = await tx.material.findUnique({ where: { id: item.materialId } });
        if (!material) fail(404, `Catalogue material for "${item.itemName}" was not found`);

        await tx.material.update({
          where: { id: material.id },
          data: { currentStock: round2(toNumber(material.currentStock) + quantity) },
        });
        const movement = await tx.stockMovement.create({
          data: {
            materialId: material.id,
            projectId: row.projectId,
            movementType: "RETURN",
            quantity,
            reference: returnRef,
            materialRequestId: row.id,
            materialRequestItemId: item.id,
            recipientName: receivedByName,
            binLocation,
            gatePassRef,
            notes:
              notes ||
              `Unused material returned to store for ${row.requestNumber} (${condition}) — ${reason}${binLocation ? ` — bin: ${binLocation}` : ""}`,
            createdById: officerId,
          },
        });
        movements.push({
          itemId: item.id,
          itemName: item.itemName,
          materialId: material.id,
          quantity,
          unit: item.unit,
          movementId: movement.id,
          stockAfter: round2(toNumber(material.currentStock) + quantity),
        });
        returned.set(item.id, round2((returned.get(item.id) || 0) + quantity));
      }

      await tx.materialRequest.update({
        where: { id },
        data: {
          approvalHistory: [
            ...asHistory(row.approvalHistory),
            {
              decision: "RETURNED_TO_STORE",
              returnRef,
              gatePassRef,
              binLocation,
              condition,
              reason,
              items: movements.map(({ itemId, itemName, quantity, unit }) => ({ itemId, itemName, quantity, unit })),
              notes: notes || null,
              at: new Date().toISOString(),
              by: officerId,
            },
          ],
        },
      });

      await writeAudit(tx, officerId, "MATERIAL_RETURNED_TO_STORE", "MaterialRequest", id, {
        requestNumber: row.requestNumber,
        returnRef,
        gatePassRef,
        binLocation,
        condition,
        reason,
        items: movements,
      });

      return {
        movements,
        condition,
        reason,
        returnRef,
        gatePassRef,
        projectName: row.project?.projectName,
        projectId: row.project?.id || row.projectId || null,
        location: row.project?.location || null,
        projectManagerId: row.project?.projectManagerId,
        requestedById: row.requestedById,
        requestNumber: row.requestNumber,
      };
    });

    await notifyParties(
      { requestedById: result.requestedById, projectManagerId: result.projectManagerId, projectId: result.projectId, location: result.location, checkpoint: "storeIssuanceReturns", seLink: "/site-engineer/material-tracking", pmLink: "/project-manager/materials" },
      {
        title: `Unused materials returned to store: ${result.requestNumber}`,
        message: `Procurement received back ${result.movements.map((m) => `${m.quantity} ${m.unit} ${m.itemName}`).join(", ")} for ${result.requestNumber} on ${result.projectName || "your project"} (return ${result.returnRef}, condition ${result.condition}). Reason: ${result.reason}. Warehouse stock has been restored.`,
        type: "INFO",
        category: "MATERIAL_REQUESTS",
      }
    );

    const fresh = await prisma.materialRequest.findUnique({ where: { id }, include: MATERIAL_QUEUE_INCLUDE });
    const [enriched] = await enrichMaterialQueueRows([fresh]);
    return {
      ...enriched,
      lastReturn: {
        returnRef: result.returnRef,
        gatePassRef: result.gatePassRef,
        condition: result.condition,
        reason: result.reason,
        items: result.movements,
      },
    };
  },

  async listSivs({ projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));

    const where = { movementType: "ISSUANCE" };
    if (projectId && projectId !== "ALL") where.projectId = projectId;

    const [movements, projects] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 1000,
        include: SIV_INCLUDE,
      }),
      prisma.project.findMany({
        where: { archivedAt: null, stockMovements: { some: { movementType: "ISSUANCE" } } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const groups = new Map();
    for (const movement of movements) {
      const key = movement.sivNumber || movement.reference || movement.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(movement);
    }
    let vouchers = [...groups.values()].map(buildSivGroup).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (search && String(search).trim()) {
      const term = String(search).trim().toLowerCase();
      vouchers = vouchers.filter((v) =>
        [
          v.sivNumber,
          v.gatePassRef,
          v.recipientName,
          v.project?.projectName,
          v.materialRequest?.requestNumber,
          ...v.items.map((i) => i.materialName),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(term)
      );
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const sivProjectFilter = projectId && projectId !== "ALL" ? { projectId } : {};
    const [issuedToday, returnedToday] = await Promise.all([
      prisma.stockMovement.findMany({
        where: { movementType: "ISSUANCE", createdAt: { gte: todayStart }, ...sivProjectFilter },
        select: { sivNumber: true, reference: true },
      }),
      prisma.stockMovement.count({ where: { movementType: "RETURN", createdAt: { gte: todayStart }, ...sivProjectFilter } }),
    ]);
    const issuedTodayVouchers = new Set(issuedToday.map((m) => m.sivNumber || m.reference)).size;

    const total = vouchers.length;
    return {
      vouchers: vouchers.slice((pageNum - 1) * limitNum, pageNum * limitNum),
      projects,
      stats: { totalVouchers: total, issuedTodayVouchers, issuedTodayLines: issuedToday.length, returnedToday },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async getSiv(sivNumber) {
    const movements = await prisma.stockMovement.findMany({
      where: {
        movementType: "ISSUANCE",
        OR: [{ sivNumber }, { reference: sivNumber }],
      },
      orderBy: { createdAt: "asc" },
      include: SIV_INCLUDE,
    });
    if (!movements.length) fail(404, "Store Issue Voucher not found");
    const voucher = buildSivGroup(movements);

    let returns = [];
    if (voucher.materialRequest?.id) {
      const returnMovements = await prisma.stockMovement.findMany({
        where: { movementType: "RETURN", materialRequestId: voucher.materialRequest.id },
        orderBy: { createdAt: "asc" },
        include: { material: { select: { id: true, code: true, name: true, unit: true } } },
      });
      returns = returnMovements.map((m) => ({
        movementId: m.id,
        returnRef: m.reference,
        materialRequestItemId: m.materialRequestItemId,
        materialName: m.material?.name || "Material",
        unit: m.material?.unit || "",
        quantity: toNumber(m.quantity),
        binLocation: m.binLocation,
        notes: m.notes,
        createdAt: m.createdAt,
      }));
    }
    return { ...voucher, returns };
  },

  async listUsage({ projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));

    const movementWhere = {};
    if (projectId && projectId !== "ALL") movementWhere.projectId = projectId;

    const [materials, issuedRows, returnedRows, consumptionRows, projects] = await Promise.all([
      prisma.material.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, unit: true, unitPrice: true, currentStock: true, reorderLevel: true },
      }),
      prisma.stockMovement.groupBy({
        by: ["materialId", "projectId"],
        where: { ...movementWhere, movementType: "ISSUANCE" },
        _sum: { quantity: true },
        _min: { createdAt: true },
      }),
      prisma.stockMovement.groupBy({
        by: ["materialId", "projectId"],
        where: { ...movementWhere, movementType: "RETURN" },
        _sum: { quantity: true },
      }),
      prisma.materialConsumption.findMany({
        where: projectId && projectId !== "ALL" ? { projectId } : {},
        select: {
          materialId: true,
          projectId: true,
          quantity: true,
          wastedQuantity: true,
          returnedQuantity: true,
          createdAt: true,
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const materialById = new Map(materials.map((m) => [m.id, m]));
    const projectById = new Map(projects.map((p) => [p.id, p]));
    const rows = new Map();
    const firstIssuedByKey = new Map();
    const ensure = (materialId, projectIdValue) => {
      const key = `${materialId}|${projectIdValue || ""}`;
      if (!rows.has(key)) {
        const material = materialById.get(materialId);
        rows.set(key, {
          materialId,
          projectId: projectIdValue || null,
          projectName: projectIdValue ? projectById.get(projectIdValue)?.projectName || "Project" : "Warehouse / unassigned",
          projectCode: projectIdValue ? projectById.get(projectIdValue)?.projectCode || "" : "",
          materialName: material?.name || "Material",
          materialCode: material?.code || "",
          unit: material?.unit || "",
          unitPrice: material ? toNumber(material.unitPrice) : 0,
          warehouseStock: material ? toNumber(material.currentStock) : null,
          reorderLevel: material ? toNumber(material.reorderLevel) : null,
          issued: 0,
          returnedToStore: 0,
          used: 0,
          wasted: 0,
          siteReturned: 0,
          firstIssuedAt: null,
        });
      }
      return rows.get(key);
    };

    for (const row of issuedRows) {
      const entry = ensure(row.materialId, row.projectId);
      entry.issued = toNumber(row._sum.quantity);
      if (row._min?.createdAt) {
        entry.firstIssuedAt = row._min.createdAt;
        firstIssuedByKey.set(`${row.materialId}|${row.projectId || ""}`, new Date(row._min.createdAt).getTime());
      }
    }
    for (const row of returnedRows) ensure(row.materialId, row.projectId).returnedToStore = toNumber(row._sum.quantity);
    for (const row of consumptionRows) {
      const key = `${row.materialId}|${row.projectId || ""}`;
      if (!rows.has(key)) continue;
      // Exclude seeded/historical consumption logged before the first real SIV issuance.
      const firstIssuedMs = firstIssuedByKey.get(key);
      if (firstIssuedMs && new Date(row.createdAt).getTime() < firstIssuedMs) continue;
      const entry = rows.get(key);
      entry.used = round2(entry.used + toNumber(row.quantity));
      entry.wasted = round2(entry.wasted + toNumber(row.wastedQuantity));
      entry.siteReturned = round2(entry.siteReturned + toNumber(row.returnedQuantity));
    }

    let usage = [...rows.values()].map((entry) => ({
      ...entry,
      issuedValueETB: round2(entry.issued * (entry.unitPrice || 0)),
      usedValueETB: round2(entry.used * (entry.unitPrice || 0)),
      atSite: round2(Math.max(0, entry.issued - entry.returnedToStore - entry.used - entry.wasted)),
      lowStock: entry.warehouseStock !== null && entry.reorderLevel !== null && entry.warehouseStock <= entry.reorderLevel,
      outOfStock: entry.warehouseStock !== null && entry.warehouseStock <= 0,
    }));

    if (search && String(search).trim()) {
      const term = String(search).trim().toLowerCase();
      usage = usage.filter((entry) =>
        `${entry.materialName} ${entry.materialCode} ${entry.projectName}`.toLowerCase().includes(term)
      );
    }
    usage.sort((a, b) => b.issued - a.issued || a.materialName.localeCompare(b.materialName));

    const lowStockMaterials = materials
      .filter((m) => toNumber(m.currentStock) <= toNumber(m.reorderLevel))
      .map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        unit: m.unit,
        currentStock: toNumber(m.currentStock),
        reorderLevel: toNumber(m.reorderLevel),
      }))
      .sort((a, b) => a.currentStock - b.currentStock)
      .slice(0, 20);

    const total = usage.length;
    return {
      usage: usage.slice((pageNum - 1) * limitNum, pageNum * limitNum),
      lowStockMaterials,
      projects,
      stats: {
        rows: total,
        lowStock: lowStockMaterials.length,
        activeProjects: new Set(usage.map((u) => u.projectId).filter(Boolean)).size,
        materialsInUse: new Set(usage.map((u) => u.materialId)).size,
      },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  // ---------------------------------------------------------------- equipment
  async listEquipmentQueue(query = {}) {
    // Reuse the procurement requests queue (PM-approved + partial) so both
    // pages share one fulfilment state machine.
    return procurementRequestService.listEquipmentRequests({
      queue: "awaiting",
      ownershipPreference: query.ownershipPreference,
      priority: query.priority,
      projectId: query.projectId,
      search: query.search,
      page: query.page,
      limit: query.limit,
    });
  },

  async dispatchEquipment(id, officerId, payload = {}) {
    const mode = text(payload.mode || payload.dispatchMode, 30).toUpperCase();
    const notes = text(payload.notes, 500);
    const shared = {
      startDate: payload.startDate,
      endDate: payload.endDate,
      notes,
      gatePassRef: payload.gatePassRef,
      recipientName: payload.recipientName,
    };

    let request;
    if (mode === "COMPANY" || mode === "COMPANY_OWNED") {
      const equipmentId = text(payload.equipmentId, 80);
      if (!equipmentId) fail(400, "Select the company-owned yard unit to dispatch");
      const unit = await prisma.equipment.findUnique({ where: { id: equipmentId }, select: { id: true, ownership: true, code: true } });
      if (!unit) fail(404, "Selected equipment unit was not found");
      if (unit.ownership !== "COMPANY_OWNED") {
        fail(400, `"${unit.code}" is a rented unit. Use the rented dispatch options for it, or choose a company-owned yard unit.`);
      }
      request = await procurementRequestService.allocateEquipment(id, officerId, { ...shared, equipmentId });
    } else if (mode === "RENTED_EXISTING" || mode === "RENTED") {
      const existingEquipmentId = text(payload.existingEquipmentId || payload.equipmentId, 80);
      if (!existingEquipmentId) fail(400, "Select the rented unit to dispatch");
      request = await procurementRequestService.rentEquipment(id, officerId, {
        ...shared,
        existingEquipmentId,
        dailyRateETB: payload.dailyRateETB,
        supplierName: payload.supplierName,
        agreementRef: payload.agreementRef,
      });
    } else if (mode === "RENTED_NEW") {
      request = await procurementRequestService.rentEquipment(id, officerId, {
        ...shared,
        supplierName: payload.supplierName,
        supplierId: payload.supplierId || undefined,
        dailyRateETB: payload.dailyRateETB,
        agreementRef: payload.agreementRef,
        equipmentName: payload.equipmentName,
        model: payload.model,
        serialOrPlate: payload.serialOrPlate,
      });
    } else {
      fail(400, "Choose how to dispatch this equipment: company yard unit, existing rented unit, or new rental");
    }

    const allocation = await prisma.equipmentAllocation.findFirst({
      where: { requestId: id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      include: {
        equipment: {
          select: { id: true, code: true, name: true, ownership: true, rentalRateDailyETB: true, internalCostPerDayETB: true, supplierName: true },
        },
      },
    });

    return {
      request,
      allocation: allocation
        ? {
            ...allocation,
            equipment: allocation.equipment
              ? {
                  ...allocation.equipment,
                  rentalRateDailyETB: toNumber(allocation.equipment.rentalRateDailyETB),
                  internalCostPerDayETB: toNumber(allocation.equipment.internalCostPerDayETB),
                }
              : null,
          }
        : null,
    };
  },

  async listActiveEquipment({ queue = "all", ownership, projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
    const queueKey = String(queue || "all").toLowerCase();

    const REAL_EQUIPMENT_SCOPE = {
      OR: [{ purchaseOrders: { some: {} } }, { requests: { some: {} } }, { allocations: { some: {} } }],
    };
    const andEq = [REAL_EQUIPMENT_SCOPE];
    const where = { status: { in: ACTIVE_EQUIPMENT_STATUSES }, projectId: { not: null } };
    if (queueKey === "awaiting-receipt") where.initialCondition = null;
    else if (queueKey === "received") where.initialCondition = { not: null };
    else if (queueKey === "expiring") {
      where.ownership = "RENTED";
      where.rentalEndDate = { lte: new Date(Date.now() + 7 * 86400000) };
    }

    if (ownership && ownership !== "ALL") where.ownership = ownership;
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      andEq.push({
        OR: [
          { code: { contains: term, mode: "insensitive" } },
          { name: { contains: term, mode: "insensitive" } },
          { serialOrPlate: { contains: term, mode: "insensitive" } },
          { supplierName: { contains: term, mode: "insensitive" } },
          { projectName: { contains: term, mode: "insensitive" } },
        ],
      });
    }
    where.AND = andEq;

    const eqStatsProjectFilter = projectId && projectId !== "ALL" ? { projectId } : {};
    const base = {
      status: { in: ACTIVE_EQUIPMENT_STATUSES },
      projectId: { not: null },
      ...REAL_EQUIPMENT_SCOPE,
      ...eqStatsProjectFilter,
    };
    const include = {
      project: {
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          projectManagerId: true,
          siteEngineerId: true,
          projectManager: { select: { id: true, fullName: true, email: true } },
          siteEngineer: { select: { id: true, fullName: true, email: true } },
        },
      },
      supplier: { select: { id: true, name: true, code: true } },
      allocations: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true, dispatchRef: true, gatePassRef: true, recipientName: true, requestId: true,
          startDate: true, endDate: true, handoverCondition: true, createdAt: true,
        },
      },
      requests: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          requestNumber: true,
          requestedById: true,
          status: true,
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      },
      purchaseOrders: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, orderNumber: true, kind: true, status: true, totalETB: true },
      },
    };

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [rows, total, activeRented, activeCompany, awaitingEdin, expiringSoon, dispatchesToday, projects] = await Promise.all([
      prisma.equipment.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ arrivalDate: "desc" }, { createdAt: "desc" }],
        include,
      }),
      prisma.equipment.count({ where }),
      prisma.equipment.count({ where: { ...base, ownership: "RENTED" } }),
      prisma.equipment.count({ where: { ...base, ownership: "COMPANY_OWNED" } }),
      prisma.equipment.count({ where: { ...base, initialCondition: null } }),
      prisma.equipment.count({
        where: { ...base, ownership: "RENTED", rentalEndDate: { lte: new Date(Date.now() + 7 * 86400000) } },
      }),
      prisma.equipmentAllocation.count({ where: { status: "ACTIVE", createdAt: { gte: todayStart } } }),
      prisma.project.findMany({
        where: { archivedAt: null, equipments: { some: { status: { in: ACTIVE_EQUIPMENT_STATUSES } } } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const now = Date.now();
    const units = rows.map((unit) => {
      const allocation = unit.allocations?.[0] || null;
      const request = unit.requests?.[0] || null;
      const po = unit.purchaseOrders?.[0] || null;
      const since = unit.arrivalDate || unit.rentalStartDate || allocation?.startDate || unit.createdAt;
      return {
        ...unit,
        rentalRateDailyETB: toNumber(unit.rentalRateDailyETB),
        internalCostPerDayETB: toNumber(unit.internalCostPerDayETB),
        currentHourMeter: unit.currentHourMeter === null ? null : toNumber(unit.currentHourMeter),
        daysOnSite: since ? Math.max(0, Math.floor((now - new Date(since).getTime()) / 86400000)) : 0,
        rentalDaysLeft:
          unit.rentalEndDate != null
            ? Math.max(0, Math.ceil((new Date(unit.rentalEndDate).getTime() - now) / 86400000))
            : null,
        receiptStatus: unit.initialCondition ? "RECEIVED" : "AWAITING_EDIN",
        allocation,
        equipmentRequest: request,
        purchaseOrder: po ? { ...po, totalETB: toNumber(po.totalETB) } : null,
        allocations: undefined,
        requests: undefined,
        purchaseOrders: undefined,
      };
    });

    return {
      units,
      projects,
      stats: { activeRented, activeCompany, awaitingEdin, expiringSoon, dispatchesToday, total },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async receiveBackEquipment(id, officerId, payload = {}) {
    const condition = text(payload.returnCondition || payload.condition, 60) || "Good";
    const notes = text(payload.notes, 500);
    const finalHourMeter =
      payload.finalHourMeter !== undefined && payload.finalHourMeter !== "" && payload.finalHourMeter !== null
        ? toNumber(payload.finalHourMeter)
        : null;
    if (finalHourMeter !== null && finalHourMeter < 0) fail(400, "Final hour meter cannot be negative");

    const current = await prisma.equipment.findUnique({
      where: { id },
      include: {
        project: { select: { projectName: true, projectManagerId: true, siteEngineerId: true } },
        allocations: { where: { status: "ACTIVE" }, orderBy: { createdAt: "desc" }, take: 1 },
        requests: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, requestNumber: true, requestedById: true } },
      },
    });
    if (!current) fail(404, "Equipment unit not found");
    if (!ACTIVE_EQUIPMENT_STATUSES.includes(current.status) || !current.projectId) {
      fail(400, `Equipment is ${current.status.toLowerCase().replace(/_/g, " ")} and is not deployed on a project`);
    }
    if (finalHourMeter !== null && current.currentHourMeter !== null && finalHourMeter < toNumber(current.currentHourMeter)) {
      fail(400, `Final hour meter (${finalHourMeter}) cannot be less than the current meter reading (${toNumber(current.currentHourMeter)})`);
    }

    const activeAllocation = current.allocations?.[0] || null;
    const linkedRequest = current.requests?.[0] || null;
    const isRented = current.ownership === "RENTED";
    const now = new Date();
    const offHireCertificateRef = isRented ? generateNumber("OFF-HIRE") : null;
    const effectiveFinalHourMeter = finalHourMeter !== null ? finalHourMeter : current.currentHourMeter;

    const result = await prisma.$transaction(async (tx) => {
      let allocation = null;
      if (activeAllocation) {
        allocation = await tx.equipmentAllocation.update({
          where: { id: activeAllocation.id },
          data: {
            status: "RETURNED",
            returnedAt: now,
            finalHourMeter: effectiveFinalHourMeter,
            returnCondition: condition,
            returnNotes: notes || null,
          },
        });
      }

      const updated = await tx.equipment.update({
        where: { id },
        data: isRented
          ? {
              status: "RETURNED",
              returnedAt: now,
              finalHourMeter: effectiveFinalHourMeter,
              offHireCertificateRef,
              returnInspectionNotes:
                notes || "Off-hire handover completed. Equipment returned to supplier.",
              rentalEndDate:
                current.rentalEndDate && new Date(current.rentalEndDate) < now ? current.rentalEndDate : now,
              projectId: null,
              projectName: null,
              assignedActivityId: null,
              assignedActivityName: null,
              notes: [
                current.notes,
                `[${offHireCertificateRef}] Off-hired from ${current.project?.projectName || "site"} on ${now.toISOString()}: condition ${condition}${effectiveFinalHourMeter !== null ? `, final hour meter ${effectiveFinalHourMeter}` : ""}${notes ? ` — ${notes}` : ""}`,
              ]
                .filter(Boolean)
                .join("\n"),
            }
          : {
              status: "AVAILABLE",
              finalHourMeter: effectiveFinalHourMeter,
              currentHourMeter: effectiveFinalHourMeter !== null ? effectiveFinalHourMeter : current.currentHourMeter,
              projectId: null,
              projectName: null,
              assignedActivityId: null,
              assignedActivityName: null,
              rentalStartDate: null,
              rentalEndDate: null,
              returnInspectionNotes: notes || null,
              notes: [
                current.notes,
                `Returned to yard from ${current.project?.projectName || "site"} on ${now.toISOString()}: condition ${condition}${effectiveFinalHourMeter !== null ? `, final hour meter ${effectiveFinalHourMeter}` : ""}${notes ? ` — ${notes}` : ""}`,
              ]
                .filter(Boolean)
                .join("\n"),
            },
      });

      if (activeAllocation?.requestId) {
        const requestRow = await tx.equipmentRequest.findUnique({ where: { id: activeAllocation.requestId } });
        if (requestRow) {
          await tx.equipmentRequest.update({
            where: { id: requestRow.id },
            data: {
              approvalHistory: [
                ...asHistory(requestRow.approvalHistory),
                {
                  decision: "RETURNED_UNIT",
                  equipmentId: current.id,
                  equipmentCode: current.code,
                  equipmentName: current.name,
                  ownership: current.ownership,
                  dispatchRef: activeAllocation.dispatchRef || null,
                  finalHourMeter: effectiveFinalHourMeter,
                  condition,
                  offHireCertificateRef,
                  notes: notes || null,
                  at: now.toISOString(),
                  by: officerId,
                },
              ],
            },
          });
        }
      }

      await writeAudit(tx, officerId, "EQUIPMENT_RECEIVED_BACK", "Equipment", id, {
        code: current.code,
        ownership: current.ownership,
        allocationId: activeAllocation?.id || null,
        dispatchRef: activeAllocation?.dispatchRef || null,
        offHireCertificateRef,
        finalHourMeter: effectiveFinalHourMeter,
        condition,
        fromProject: current.project?.projectName || current.projectName || null,
      });

      return { updated, allocation };
    });

    await notifyParties(
      {
        requestedById: linkedRequest?.requestedById || current.project?.siteEngineerId || null,
        projectManagerId: current.project?.projectManagerId,
        projectId: current.projectId || current.project?.id || null,
        location: current.project?.location || null,
        ownership: current.ownership || null,
        checkpoint: "equipmentReturns",
        seLink: "/site-engineer/equipment",
        pmLink: "/project-manager/equipment",
      },
      {
        title: `Equipment ${isRented ? "off-hired" : "returned to yard"}: ${current.code}`,
        message: isRented
          ? `${current.code} (${current.name}, rented) was received back from ${current.project?.projectName || "site"} and off-hired to the supplier (certificate ${offHireCertificateRef}, condition ${condition}${effectiveFinalHourMeter !== null ? `, final hour meter ${effectiveFinalHourMeter}` : ""}). ${linkedRequest ? `Request ${linkedRequest.requestNumber}.` : ""}`
          : `${current.code} (${current.name}, company-owned) was returned to the yard from ${current.project?.projectName || "site"} (condition ${condition}${effectiveFinalHourMeter !== null ? `, final hour meter ${effectiveFinalHourMeter}` : ""}) and is now available for redeployment. ${linkedRequest ? `Request ${linkedRequest.requestNumber}.` : ""}`,
        type: "INFO",
        category: "EQUIPMENT",
      }
    );

    return {
      equipment: result.updated,
      allocation: result.allocation,
      offHireCertificateRef,
      ownership: current.ownership,
    };
  },

  async listEquipmentHistory({ status = "RETURNED", ownership, projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));

    const where = {};
    if (status && status !== "ALL") where.status = status;
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (ownership && ownership !== "ALL") where.equipment = { ownership };

    const [rows, total, returnedCount, activeCount, projects] = await Promise.all([
      prisma.equipmentAllocation.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ createdAt: "desc" }],
        include: {
          equipment: {
            select: {
              id: true, code: true, name: true, model: true, ownership: true, status: true,
              rentalRateDailyETB: true, internalCostPerDayETB: true, supplierName: true, condition: true,
            },
          },
          project: { select: { id: true, projectName: true, projectCode: true } },
        },
      }),
      prisma.equipmentAllocation.count({ where }),
      prisma.equipmentAllocation.count({ where: { status: "RETURNED" } }),
      prisma.equipmentAllocation.count({ where: { status: "ACTIVE" } }),
      prisma.project.findMany({
        where: { archivedAt: null },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    let history = rows.map((row) => {
      const start = new Date(row.startDate).getTime();
      const end = row.returnedAt ? new Date(row.returnedAt).getTime() : new Date(row.endDate).getTime();
      return {
        ...row,
        equipment: row.equipment
          ? {
              ...row.equipment,
              rentalRateDailyETB: toNumber(row.equipment.rentalRateDailyETB),
              internalCostPerDayETB: toNumber(row.equipment.internalCostPerDayETB),
            }
          : null,
        isRented: row.equipment?.ownership === "RENTED",
        durationDays: Math.max(0, Math.ceil((end - start) / 86400000)),
      };
    });

    if (search && String(search).trim()) {
      const term = String(search).trim().toLowerCase();
      history = history.filter((row) =>
        `${row.equipment?.code} ${row.equipment?.name} ${row.project?.projectName} ${row.dispatchRef} ${row.requestId}`
          .toLowerCase()
          .includes(term)
      );
    }

    return {
      history,
      projects,
      stats: { returnedCount, activeCount, total },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },
};
