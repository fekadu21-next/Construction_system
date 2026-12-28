import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";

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

const APPROVED_STATUSES = ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"];
const URGENT_PRIORITIES = ["CRITICAL", "EMERGENCY", "HIGH"];

// Prisma does not accept null inside `in: [...]` for nullable enums — use OR form.
const NOT_STARTED_PROCUREMENT = {
  AND: [
    { OR: [{ procurementStatus: "NOT_ORDERED" }, { procurementStatus: null }] },
    { purchaseOrders: { none: { status: { not: "CANCELLED" } } } },
  ],
};

const NO_ACTIVE_EQ_ORDER = {
  purchaseOrders: { none: { status: { not: "CANCELLED" } } },
};

const asHistory = (value) => (Array.isArray(value) ? value : []);

const issuedByItem = (history) => {
  const totals = new Map();
  for (const entry of asHistory(history)) {
    if (entry.decision !== "ISSUED_FROM_STOCK") continue;
    for (const line of entry.items || []) {
      totals.set(line.itemId, round2((totals.get(line.itemId) || 0) + toNumber(line.quantity)));
    }
  }
  return totals;
};

const allocationCount = (history) =>
  asHistory(history).filter((entry) => ["ALLOCATED", "RENTED"].includes(entry.decision)).length;

const inferEquipmentCategory = (name = "", type = "") => {
  const haystack = `${type} ${name}`.toLowerCase();
  if (/(crane|lifting|hoist|forklift)/.test(haystack)) return "LIFTING";
  if (/(truck|dump|tipper|haul|transport|trailer)/.test(haystack)) return "HAULAGE_TRANSPORT";
  if (/(compact|roller|vibrat)/.test(haystack)) return "COMPACTING";
  if (/(generator|pump|power|compressor|welder)/.test(haystack)) return "POWER_ENERGY";
  if (/(mixer|concrete|batch)/.test(haystack)) return "CONCRETE";
  if (/(excavat|dozer|loader|grader|backhoe|earthmov|bulldozer)/.test(haystack)) return "EARTHMOVING";
  return "OTHER";
};

const generateNumber = (prefix) =>
  `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

// Equipment dispatch ledger row (EquipmentAllocation) created for every
// allocate/rent fulfilment so Material Issuance can track deployed units,
// gate passes and returns for both rented and company-owned equipment.
async function createDispatchAllocation(tx, { unit, requestRow, officerId, effectiveStart, effectiveEnd, notes, gatePassRef, recipientName }) {
  const dispatchRef = generateNumber("DSP");
  const start = effectiveStart || new Date();
  let end = effectiveEnd || start;
  if (end < start) end = start;
  const allocation = await tx.equipmentAllocation.create({
    data: {
      equipmentId: unit.id,
      projectId: requestRow.projectId,
      activityId: requestRow.relatedActivityId || null,
      requestId: requestRow.id,
      dispatchRef,
      gatePassRef: text(gatePassRef, 80) || generateNumber("GP"),
      recipientName: text(recipientName, 120) || null,
      startDate: start,
      endDate: end,
      status: "ACTIVE",
      allocatedById: officerId,
      handoverCondition: unit.condition || unit.initialCondition || null,
      handoverNotes: notes || null,
    },
  });
  return { allocation, dispatchRef, gatePassRef: allocation.gatePassRef, recipientName: allocation.recipientName };
}

async function notifyParties(request, { title, message, type = "INFO", category, seLink, pmLink, ownership = null, checkpoint = null }) {
  const inferredOwnership =
    ownership ||
    (/company-owned/.test(message || "") ? "COMPANY_OWNED" : /(rented|rent)\b/.test(`${title} ${message}`) ? "RENTED" : null);
  const meta = {
    projectId: request.projectId || request.project?.id || null,
    location: request.project?.location || null,
    ownership: inferredOwnership,
    checkpoint,
  };
  try {
    const jobs = [];
    if (request.requestedById && seLink) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: request.requestedById,
          recipientRole: "SITE_ENGINEER",
          title,
          message,
          type,
          category,
          link: seLink,
          ...meta,
        })
      );
    }
    if (request.project?.projectManagerId && pmLink) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: request.project.projectManagerId,
          recipientRole: "PROJECT_MANAGER",
          title,
          message,
          type,
          category,
          link: pmLink,
          ...meta,
        })
      );
    }
    await Promise.allSettled(jobs);
  } catch (error) {
    console.warn("Procurement request notification failed:", error.message);
  }
}

async function writeAudit(tx, actorUserId, action, entityType, entityId, details) {
  await tx.auditLog.create({
    data: { actorUserId, action, entityType, entityId, details },
  });
}

const MATERIAL_INCLUDE = {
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
  purchaseOrders: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { id: true, orderNumber: true, status: true, kind: true },
  },
};

const CATALOGUE_STOPWORDS = new Set([
  "grade", "high", "tensile", "deformed", "structural", "reinforcement", "coarse", "fine", "aggregate", "blocks", "block", "type",
]);

function normalizeMaterialTokens(textValue = "") {
  const expanded = String(textValue || "")
    .toLowerCase()
    .replace(/\bopc\b/g, "portland cement")
    .replace(/\bhcb\b/g, "hollow concrete blocks")
    .replace(/\bbar\b/g, "rebar")
    .replace(/42\.5r?\b/g, "42.5");
  return expanded.split(/[^a-z0-9.]+/).filter((t) => t.length >= 2);
}

function extractSizeTokens(tokens) {
  return tokens.filter((t) => /^\d+(?:\.\d+)?(?:mm|cm|m|l|kva)$/.test(t) || t === "42.5");
}

export function matchCatalogueMaterial(itemName, materials) {
  const itemTokens = normalizeMaterialTokens(itemName);
  if (!itemTokens.length) return null;
  const itemSizes = extractSizeTokens(itemTokens);
  const itemKeywords = itemTokens.filter((t) => t.length >= 3 && !CATALOGUE_STOPWORDS.has(t));

  let best = null;
  let bestScore = 0;

  for (const mat of materials) {
    const matTokens = normalizeMaterialTokens(mat.name);
    const matSizes = extractSizeTokens(matTokens);

    // Never match across conflicting dimensions (e.g., 16mm vs 12mm).
    if (itemSizes.length && matSizes.length && !itemSizes.some((s) => matSizes.includes(s))) {
      continue;
    }

    const matSet = new Set(matTokens);
    const matches = itemKeywords.filter((k) => matSet.has(k));
    const score = matches.length;
    if (score >= 2 && score > bestScore) {
      bestScore = score;
      best = mat;
    }
  }
  return best;
}

async function enrichMaterialRequests(rows) {
  const materials = await prisma.material.findMany({
    select: { id: true, code: true, name: true, unit: true, unitPrice: true, currentStock: true },
  });
  const materialById = new Map(materials.map((material) => [material.id, material]));

  return rows.map((row) => {
    const issued = issuedByItem(row.approvalHistory);
    const enrichedItems = row.items.map((item) => {
      const approvedQuantity =
        item.approvedQuantity === null ? toNumber(item.quantity) : toNumber(item.approvedQuantity);
      const catalogueMaterial =
        (item.materialId ? materialById.get(item.materialId) : null) ||
        matchCatalogueMaterial(item.itemName, materials);
      const stock = catalogueMaterial ? toNumber(catalogueMaterial.currentStock) : null;
      const catalogueUnitPrice = catalogueMaterial ? toNumber(catalogueMaterial.unitPrice) : 0;
      const effectiveUnitPrice = catalogueUnitPrice > 0 ? catalogueUnitPrice : toNumber(item.estimatedUnitCost);
      const issuedQuantity = issued.get(item.id) || 0;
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
        catalogueUnitPrice,
        effectiveUnitPrice,
        estimatedLineTotal: round2(approvedQuantity * effectiveUnitPrice),
        stock,
        stockCode: catalogueMaterial?.code || null,
        stockName: catalogueMaterial?.name || null,
        issuedQuantity,
        remainingQuantity: round2(Math.max(0, approvedQuantity - issuedQuantity)),
        coverage,
      };
    });
    const catalogueEstimatedTotal = round2(
      enrichedItems.reduce((sum, it) => sum + toNumber(it.estimatedLineTotal), 0)
    );
    return {
      ...row,
      totalEstimatedCost:
        row.totalEstimatedCost !== null && toNumber(row.totalEstimatedCost) > 0
          ? toNumber(row.totalEstimatedCost)
          : catalogueEstimatedTotal > 0
          ? catalogueEstimatedTotal
          : null,
      items: enrichedItems,
    };
  });
}

async function findMaterialRequest(id) {
  const row = await prisma.materialRequest.findUnique({
    where: { id },
    include: MATERIAL_INCLUDE,
  });
  if (!row) fail(404, "Material request not found");
  return (await enrichMaterialRequests([row]))[0];
}

const EQUIPMENT_INCLUDE = {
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
  allocatedEquipment: {
    select: {
      id: true,
      code: true,
      name: true,
      model: true,
      ownership: true,
      status: true,
      supplierName: true,
      rentalRateDailyETB: true,
      condition: true,
    },
  },
  purchaseOrders: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { id: true, orderNumber: true, status: true, kind: true },
  },
};

async function availabilityFor(request) {
  const words = `${request.equipmentName || ""}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !["ton", "unit", "with", "for", "and", "test", "verification", "mobile", "heavy", "equipment"].includes(word));
  const nameOrModelOr = words.flatMap((word) => [
    { name: { contains: word, mode: "insensitive" } },
    { model: { contains: word, mode: "insensitive" } },
  ]);
  const or = [
    ...nameOrModelOr,
    ...(request.equipmentType ? [{ category: request.equipmentType }] : []),
  ];
  if (!or.length) {
    return { companyOwned: 0, rented: 0, totalFleetMatches: 0, companyUnits: [], rentedUnits: [] };
  }
  const unitSelect = {
    id: true,
    code: true,
    name: true,
    model: true,
    category: true,
    ownership: true,
    status: true,
    condition: true,
    serialOrPlate: true,
    supplierName: true,
    rentalRateDailyETB: true,
  };
  const [availableMatches, totalFleetMatches] = await Promise.all([
    prisma.equipment.findMany({
      where: { status: { in: ["AVAILABLE", "STANDBY"] }, OR: or },
      select: unitSelect,
      orderBy: [{ ownership: "asc" }, { code: "asc" }],
      take: 20,
    }),
    prisma.equipment.count({ where: { OR: or } }),
  ]);
  const companyUnits = availableMatches.filter((u) => u.ownership === "COMPANY_OWNED");
  const rentedUnits = availableMatches
    .filter((u) => u.ownership === "RENTED")
    .map((u) => ({
      ...u,
      rentalRateDailyETB: u.rentalRateDailyETB === null ? null : toNumber(u.rentalRateDailyETB),
    }));
  return {
    companyOwned: companyUnits.length,
    rented: rentedUnits.length,
    totalFleetMatches,
    companyUnits,
    rentedUnits,
  };
}

async function enrichEquipmentRequests(rows) {
  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      allocatedCount: allocationCount(row.approvalHistory),
      availability: ["APPROVED", "PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(row.status)
        ? await availabilityFor(row)
        : null,
    }))
  );
}

async function findEquipmentRequest(id) {
  const row = await prisma.equipmentRequest.findUnique({
    where: { id },
    include: EQUIPMENT_INCLUDE,
  });
  if (!row) fail(404, "Equipment request not found");
  return (await enrichEquipmentRequests([row]))[0];
}

export const procurementRequestService = {
  async listMaterialRequests({
    queue = "all",
    status,
    procurementStatus,
    urgency,
    projectId,
    search,
    page = 1,
    limit = 25,
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));

    const where = { project: { archivedAt: null } };
    const queueKey = String(queue || "all").toLowerCase();
    if (queueKey === "awaiting") {
      where.status = { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT"] };
      Object.assign(where, NOT_STARTED_PROCUREMENT);
    } else if (queueKey === "processing") {
      where.status = "PROCESSING";
    } else if (queueKey === "fulfilled") {
      where.status = "FULFILLED";
    } else if (queueKey === "urgent") {
      where.status = { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT"] };
      where.urgency = { in: URGENT_PRIORITIES };
      Object.assign(where, NOT_STARTED_PROCUREMENT);
    } else {
      where.status = { in: [...APPROVED_STATUSES, "FULFILLED"] };
    }

    if (status && status !== "ALL") where.status = status;
    if (procurementStatus && procurementStatus !== "ALL") where.procurementStatus = procurementStatus;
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

    const statsProjectFilter = projectId && projectId !== "ALL" ? { projectId } : {};

    const [rows, total, awaiting, processing, fulfilled, urgentAwaiting, projects] = await Promise.all([
      prisma.materialRequest.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ urgency: "desc" }, { createdAt: "desc" }],
        include: MATERIAL_INCLUDE,
      }),
      prisma.materialRequest.count({ where }),
      prisma.materialRequest.count({
        where: {
          status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT"] },
          ...NOT_STARTED_PROCUREMENT,
          ...statsProjectFilter,
          project: { archivedAt: null },
        },
      }),
      prisma.materialRequest.count({ where: { status: "PROCESSING", ...statsProjectFilter, project: { archivedAt: null } } }),
      prisma.materialRequest.count({ where: { status: "FULFILLED", ...statsProjectFilter, project: { archivedAt: null } } }),
      prisma.materialRequest.count({
        where: {
          status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT"] },
          ...NOT_STARTED_PROCUREMENT,
          urgency: { in: URGENT_PRIORITIES },
          ...statsProjectFilter,
          project: { archivedAt: null },
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null, materialRequests: { some: { status: { in: [...APPROVED_STATUSES, "FULFILLED"] } } } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    return {
      requests: await enrichMaterialRequests(rows),
      projects,
      stats: { awaiting, processing, fulfilled, urgentAwaiting, total },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async getMaterialRequest(id) {
    return findMaterialRequest(id);
  },

  async updateMaterialProcurement(id, officerId, payload = {}) {
    const procurementStatus = text(payload.procurementStatus).toUpperCase();
    const allowed = ["ORDERED", "IN_TRANSIT", "DELIVERED", "FULFILLED", "CANCELLED"];
    if (!allowed.includes(procurementStatus)) {
      fail(400, "Select a valid procurement progress (Ordered, In transit, Delivered, Fulfilled, or Cancelled)");
    }

    const current = await prisma.materialRequest.findUnique({
      where: { id },
      include: { project: { select: { projectName: true, projectManagerId: true } } },
    });
    if (!current) fail(404, "Material request not found");
    if (![...APPROVED_STATUSES, "FULFILLED"].includes(current.status)) {
      fail(400, "Only Project Manager approved material requests can be processed by Procurement");
    }
    if (current.status === "FULFILLED" && procurementStatus !== "FULFILLED") {
      fail(400, "This request is already fulfilled");
    }
    if (current.procurementStatus === "FULFILLED" && procurementStatus !== "FULFILLED") {
      fail(400, "This request is already marked fulfilled");
    }

    const purchaseOrderRef = text(payload.purchaseOrderRef, 80) || current.purchaseOrderRef;
    const supplierName = text(payload.supplierName, 120) || current.supplierName;
    const expectedDeliveryDate = payload.expectedDeliveryDate
      ? new Date(payload.expectedDeliveryDate)
      : current.expectedDeliveryDate;
    const notes = text(payload.notes, 500);

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.materialRequest.findUnique({ where: { id }, include: { items: true } });
      const itemOverrides = new Map(
        (Array.isArray(payload.items) ? payload.items : [])
          .filter((line) => line?.itemId)
          .map((line) => [line.itemId, toNumber(line.orderedQuantity)])
      );

      const history = [
        ...asHistory(row.approvalHistory),
        {
          decision: `PROCUREMENT_${procurementStatus}`,
          procurementStatus,
          purchaseOrderRef: purchaseOrderRef || null,
          supplierName: supplierName || null,
          expectedDeliveryDate: expectedDeliveryDate ? expectedDeliveryDate.toISOString() : null,
          notes: notes || null,
          at: new Date().toISOString(),
          by: officerId,
        },
      ];

      const next = await tx.materialRequest.update({
        where: { id },
        data: {
          procurementStatus,
          purchaseOrderRef: purchaseOrderRef || null,
          supplierName: supplierName || null,
          orderedQuantity:
            payload.orderedQuantity !== undefined && payload.orderedQuantity !== null && payload.orderedQuantity !== ""
              ? toNumber(payload.orderedQuantity)
              : row.orderedQuantity,
          expectedDeliveryDate,
          status:
            procurementStatus === "FULFILLED"
              ? "FULFILLED"
              : procurementStatus === "CANCELLED"
                ? "PROCESSING"
                : "PROCESSING",
          approvalHistory: history,
        },
      });

      let deliveriesCreated = 0;
      if (procurementStatus === "ORDERED") {
        const existing = await tx.materialDelivery.findMany({
          where: { materialRequestId: id },
          select: { materialId: true },
        });
        const existingMaterialIds = new Set(existing.map((d) => d.materialId));
        for (const item of row.items) {
          if (!item.materialId || existingMaterialIds.has(item.materialId)) continue;
          const approvedQty = item.approvedQuantity === null ? toNumber(item.quantity) : toNumber(item.approvedQuantity);
          const orderedQty = itemOverrides.has(item.id) ? itemOverrides.get(item.id) : approvedQty;
          if (orderedQty <= 0) continue;
          await tx.materialDelivery.create({
            data: {
              deliveryNumber: generateNumber("DEL").replace(/-\d{4}-/, `-${String(Date.now()).slice(-4)}-`),
              materialId: item.materialId,
              projectId: row.projectId,
              supplierName: supplierName || "Procurement Supplier",
              materialName: item.itemName,
              unit: item.unit,
              orderedQuantity: orderedQty,
              purchaseOrderId: purchaseOrderRef || null,
              materialRequestId: id,
              expectedDeliveryDate: expectedDeliveryDate || new Date(Date.now() + 7 * 86400000),
              deliveryStatus: "ORDERED",
              notes: notes || null,
            },
          });
          deliveriesCreated += 1;
        }
      }

      await writeAudit(tx, officerId, `MATERIAL_REQUEST_${procurementStatus}`, "MaterialRequest", id, {
        requestNumber: row.requestNumber,
        procurementStatus,
        purchaseOrderRef: purchaseOrderRef || null,
        supplierName: supplierName || null,
        deliveriesCreated,
        notes: notes || null,
      });

      return next;
    });

    const labels = {
      ORDERED: "ordered from the supplier",
      IN_TRANSIT: "in transit to site",
      DELIVERED: "delivered to site",
      FULFILLED: "fulfilled",
      CANCELLED: "cancelled by Procurement",
    };
    await notifyParties(
      { ...current, requestedById: current.requestedById },
      {
        title: `Material request ${procurementStatus.toLowerCase().replace(/_/g, " ")}: ${current.requestNumber}`,
        message: `Procurement ${labels[procurementStatus]} for ${current.requestNumber} on ${current.project?.projectName || "your project"}${
          supplierName ? ` — supplier: ${supplierName}` : ""
        }${purchaseOrderRef ? `, PO ${purchaseOrderRef}` : ""}${expectedDeliveryDate ? `, expected ${expectedDeliveryDate.toLocaleDateString()}` : ""}.${notes ? ` Note: ${notes}` : ""}`,
        type: procurementStatus === "FULFILLED" ? "SUCCESS" : procurementStatus === "CANCELLED" ? "WARNING" : "INFO",
        category: "MATERIAL_REQUESTS",
        seLink: "/site-engineer/material-tracking",
        pmLink: "/project-manager/materials",
      }
    );

    return findMaterialRequest(updated.id);
  },

  async issueFromStock(id, officerId, payload = {}) {
    const lines = Array.isArray(payload.items) ? payload.items : [];
    if (!lines.length) fail(400, "Add at least one item to issue from warehouse stock");
    const notes = text(payload.notes, 500);
    const binLocation = text(payload.binLocation, 120) || null;
    const costCode = text(payload.costCode, 80) || null;
    const gatePassRef = text(payload.gatePassRef, 80) || generateNumber("GP");
    const sivNumber = generateNumber("SIV");

    const result = await prisma.$transaction(async (tx) => {
      const row = await tx.materialRequest.findUnique({
        where: { id },
        include: {
          items: true,
          project: { select: { id: true, projectName: true, location: true, projectManagerId: true } },
          requestedBy: { select: { id: true, fullName: true } },
        },
      });
      if (!row) fail(404, "Material request not found");
      if (!APPROVED_STATUSES.includes(row.status)) {
        fail(400, "Only Project Manager approved material requests can be issued from stock");
      }
      const recipientName =
        text(payload.recipientName, 120) || row.requestedBy?.fullName || "Site recipient";

      const issuedSoFar = issuedByItem(row.approvalHistory);
      const movements = [];
      const allMaterials = await tx.material.findMany({ select: { id: true, name: true } });

      for (const line of lines) {
        const item = row.items.find((entry) => entry.id === line.itemId);
        if (!item) fail(400, "One of the items does not belong to this request");
        const resolvedMaterialId = item.materialId || matchCatalogueMaterial(item.itemName, allMaterials)?.id || null;
        if (!resolvedMaterialId) {
          fail(400, `"${item.itemName}" is not linked to the material catalogue, so it cannot be issued from warehouse stock. Create a PO instead.`);
        }
        if (!item.materialId) {
          await tx.materialRequestItem.update({
            where: { id: item.id },
            data: { materialId: resolvedMaterialId },
          });
        }
        const quantity = toNumber(line.quantity);
        if (quantity <= 0) fail(400, `Issued quantity for "${item.itemName}" must be greater than zero`);

        const approvedQty = item.approvedQuantity === null ? toNumber(item.quantity) : toNumber(item.approvedQuantity);
        const alreadyIssued = issuedSoFar.get(item.id) || 0;
        if (round2(alreadyIssued + quantity) > approvedQty) {
          fail(400, `Issuing ${quantity} ${item.unit} of "${item.itemName}" exceeds the approved ${approvedQty} ${item.unit} (already issued ${alreadyIssued})`);
        }
        const material = await tx.material.findUnique({ where: { id: resolvedMaterialId } });
        if (!material) fail(404, `Catalogue material for "${item.itemName}" was not found`);
        if (toNumber(material.currentStock) < quantity) {
          fail(400, `Insufficient warehouse stock for "${item.itemName}": ${toNumber(material.currentStock)} ${material.unit} available, ${quantity} requested to issue`);
        }

        const unitPrice = toNumber(material.unitPrice) > 0 ? toNumber(material.unitPrice) : toNumber(item.estimatedUnitCost);
        const totalCost = round2(quantity * unitPrice);

        await tx.material.update({
          where: { id: material.id },
          data: { currentStock: toNumber(material.currentStock) - quantity },
        });
        if ((item.estimatedUnitCost === null || toNumber(item.estimatedUnitCost) === 0) && unitPrice > 0) {
          await tx.materialRequestItem.update({
            where: { id: item.id },
            data: { estimatedUnitCost: unitPrice },
          });
        }
        const movement = await tx.stockMovement.create({
          data: {
            materialId: material.id,
            projectId: row.projectId,
            movementType: "ISSUANCE",
            quantity,
            unitPrice,
            totalCost,
            reference: sivNumber,
            sivNumber,
            materialRequestId: row.id,
            materialRequestItemId: item.id,
            recipientName,
            binLocation,
            gatePassRef,
            costCode,
            notes: notes || `Warehouse issue ${sivNumber} for material request ${row.requestNumber} (${row.project?.projectName || ""})`,
            createdById: officerId,
          },
        });
        movements.push({
          itemId: item.id,
          itemName: item.itemName,
          materialId: material.id,
          quantity,
          unit: item.unit,
          unitPrice,
          totalCost,
          movementId: movement.id,
          stockAfter: round2(toNumber(material.currentStock) - quantity),
        });
        issuedSoFar.set(item.id, round2((issuedSoFar.get(item.id) || 0) + quantity));
      }

      const fullyIssued = row.items.every((item) => {
        const approvedQty = item.approvedQuantity === null ? toNumber(item.quantity) : toNumber(item.approvedQuantity);
        return (issuedSoFar.get(item.id) || 0) >= approvedQty;
      });
      const totalIssuedCost = round2(movements.reduce((s, m) => s + toNumber(m.totalCost), 0));

      const history = [
        ...asHistory(row.approvalHistory),
        {
          decision: "ISSUED_FROM_STOCK",
          sivNumber,
          gatePassRef,
          recipientName,
          binLocation,
          costCode,
          totalIssuedCost,
          items: movements.map(({ itemId, itemName, quantity, unit, unitPrice, totalCost }) => ({
            itemId,
            itemName,
            quantity,
            unit,
            unitPrice,
            totalCost,
          })),
          notes: notes || null,
          at: new Date().toISOString(),
          by: officerId,
        },
      ];

      const existingEst = toNumber(row.totalEstimatedCost);
      const updated = await tx.materialRequest.update({
        where: { id },
        data: {
          procurementStatus: "ISSUED_FROM_STOCK",
          status: fullyIssued ? "FULFILLED" : "PROCESSING",
          ...(existingEst <= 0 && totalIssuedCost > 0 ? { totalEstimatedCost: totalIssuedCost } : {}),
          approvalHistory: history,
        },
      });

      await writeAudit(tx, officerId, "MATERIAL_REQUEST_ISSUED_FROM_STOCK", "MaterialRequest", id, {
        requestNumber: row.requestNumber,
        sivNumber,
        gatePassRef,
        recipientName,
        binLocation,
        costCode,
        fullyIssued,
        totalIssuedCost,
        items: movements,
        notes: notes || null,
      });

      return { updated, movements, fullyIssued, totalIssuedCost, sivNumber, gatePassRef, recipientName, binLocation, costCode, projectName: row.project?.projectName, projectId: row.project?.id || row.projectId || null, location: row.project?.location || null, projectManagerId: row.project?.projectManagerId, requestedById: row.requestedById, requestNumber: row.requestNumber };
    });

    const valueSummary = result.totalIssuedCost > 0 ? ` — Total value: ETB ${result.totalIssuedCost.toLocaleString()}` : "";
    await notifyParties(
      { requestedById: result.requestedById, projectId: result.projectId, project: { projectManagerId: result.projectManagerId, id: result.projectId, location: result.location } },
      {
        title: `Materials issued from warehouse: ${result.requestNumber}`,
        message: `Procurement issued ${result.movements.map((m) => `${m.quantity} ${m.unit} ${m.itemName}`).join(", ")} from warehouse stock for ${result.requestNumber} on ${result.projectName || "your project"} (SIV ${result.sivNumber}, gate pass ${result.gatePassRef}, received by ${result.recipientName})${valueSummary}${result.fullyIssued ? ". This request is now fulfilled." : ". Remaining items are still being processed."}${notes ? ` Note: ${notes}` : ""}`,
        type: result.fullyIssued ? "SUCCESS" : "INFO",
        category: "MATERIAL_REQUESTS",
        seLink: "/site-engineer/material-tracking",
        pmLink: "/project-manager/materials",
      }
    );

    const enriched = await findMaterialRequest(id);
    return {
      ...enriched,
      lastIssuance: {
        sivNumber: result.sivNumber,
        gatePassRef: result.gatePassRef,
        recipientName: result.recipientName,
        binLocation: result.binLocation,
        costCode: result.costCode,
        fullyIssued: result.fullyIssued,
        totalIssuedCost: result.totalIssuedCost,
        items: result.movements,
      },
    };
  },

  async listEquipmentRequests({
    queue = "all",
    status,
    ownershipPreference,
    priority,
    projectId,
    search,
    page = 1,
    limit = 25,
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));

    const where = { project: { archivedAt: null } };
    const queueKey = String(queue || "all").toLowerCase();
    if (queueKey === "awaiting") {
      where.status = { in: ["APPROVED", "PM_APPROVED", "PENDING"] };
      Object.assign(where, NO_ACTIVE_EQ_ORDER);
    } else if (queueKey === "allocated") where.status = { in: ["ALLOCATED", "PARTIALLY_ALLOCATED"] };
    else if (queueKey === "completed") where.status = "COMPLETED";
    else if (queueKey === "urgent") {
      where.status = { in: ["APPROVED", "PM_APPROVED", "PENDING"] };
      where.priority = { in: URGENT_PRIORITIES };
      Object.assign(where, NO_ACTIVE_EQ_ORDER);
    } else {
      where.status = { notIn: ["CANCELLED"] };
    }

    if (status && status !== "ALL") where.status = status;
    if (ownershipPreference && ownershipPreference !== "ALL") where.ownershipPreference = ownershipPreference;
    if (priority && priority !== "ALL") where.priority = priority;
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      where.AND = [
        {
          OR: [
            { requestNumber: { contains: term, mode: "insensitive" } },
            { equipmentName: { contains: term, mode: "insensitive" } },
            { equipmentType: { contains: term, mode: "insensitive" } },
            { project: { projectName: { contains: term, mode: "insensitive" } } },
            { project: { projectCode: { contains: term, mode: "insensitive" } } },
          ],
        },
      ];
    }

    const eqStatsProjectFilter = projectId && projectId !== "ALL" ? { projectId } : {};

    const [rows, total, awaiting, allocated, completed, urgentAwaiting, projects] = await Promise.all([
      prisma.equipmentRequest.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        include: EQUIPMENT_INCLUDE,
      }),
      prisma.equipmentRequest.count({ where }),
      prisma.equipmentRequest.count({
        where: { status: { in: ["APPROVED", "PM_APPROVED", "PENDING"] }, ...NO_ACTIVE_EQ_ORDER, ...eqStatsProjectFilter, project: { archivedAt: null } },
      }),
      prisma.equipmentRequest.count({
        where: { status: { in: ["ALLOCATED", "PARTIALLY_ALLOCATED"] }, ...eqStatsProjectFilter, project: { archivedAt: null } },
      }),
      prisma.equipmentRequest.count({ where: { status: "COMPLETED", ...eqStatsProjectFilter, project: { archivedAt: null } } }),
      prisma.equipmentRequest.count({
        where: {
          status: { in: ["APPROVED", "PM_APPROVED", "PENDING"] },
          priority: { in: URGENT_PRIORITIES },
          ...NO_ACTIVE_EQ_ORDER,
          ...eqStatsProjectFilter,
          project: { archivedAt: null },
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null, equipmentRequests: { some: { status: { not: "CANCELLED" } } } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const rentedOnSite = await prisma.equipment.count({
      where: { ownership: "RENTED", status: "ON_SITE", ...eqStatsProjectFilter },
    });

    return {
      requests: await enrichEquipmentRequests(rows),
      projects,
      stats: { awaiting, allocated, completed, urgentAwaiting, rentedOnSite, total },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async getEquipmentRequest(id) {
    return findEquipmentRequest(id);
  },

  async allocateEquipment(id, officerId, payload = {}) {
    const equipmentId = text(payload.equipmentId, 80);
    if (!equipmentId) fail(400, "Select the equipment unit to allocate");
    const notes = text(payload.notes, 500);
    const startDate = payload.startDate ? new Date(payload.startDate) : undefined;
    const endDate = payload.endDate ? new Date(payload.endDate) : undefined;

    const outcome = await prisma.$transaction(async (tx) => {
      const row = await tx.equipmentRequest.findUnique({
        where: { id },
        include: { project: { select: { projectName: true, projectManagerId: true } } },
      });
      if (!row) fail(404, "Equipment request not found");
      if (!["APPROVED", "PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(row.status)) {
        fail(400, `Equipment request is ${row.status.toLowerCase().replace(/_/g, " ")} and cannot be allocated`);
      }

      const already = asHistory(row.approvalHistory).filter(
        (entry) => ["ALLOCATED", "RENTED"].includes(entry.decision) && entry.equipmentId === equipmentId
      );
      if (already.length) fail(400, "This unit is already allocated to this request");

      const unit = await tx.equipment.findUnique({ where: { id: equipmentId } });
      if (!unit) fail(404, "Selected equipment unit was not found");
      if (!["AVAILABLE", "STANDBY"].includes(unit.status)) {
        fail(400, `"${unit.code}" is ${unit.status.toLowerCase().replace(/_/g, " ")} and cannot be allocated. Choose an available unit.`);
      }

      const effectiveStart = startDate || row.startDate;
      const effectiveEnd = endDate || row.endDate;
      if (effectiveEnd && effectiveStart && effectiveEnd < effectiveStart) fail(400, "End date cannot be before the start date");

      await tx.equipment.update({
        where: { id: unit.id },
        data: {
          projectId: row.projectId,
          projectName: row.project?.projectName || null,
          status: "ON_SITE",
          arrivalDate: new Date(),
          ...(unit.ownership === "RENTED" && effectiveStart ? { rentalStartDate: effectiveStart } : {}),
          ...(unit.ownership === "RENTED" && effectiveEnd ? { rentalEndDate: effectiveEnd } : {}),
          ...(row.relatedActivityId ? { assignedActivityId: row.relatedActivityId } : {}),
          ...(row.relatedActivityName ? { assignedActivityName: row.relatedActivityName } : {}),
        },
      });

      const dispatch = await createDispatchAllocation(tx, {
        unit,
        requestRow: row,
        officerId,
        effectiveStart,
        effectiveEnd,
        notes,
        gatePassRef: payload.gatePassRef,
        recipientName: payload.recipientName,
      });

      const history = [
        ...asHistory(row.approvalHistory),
        {
          decision: "ALLOCATED",
          equipmentId: unit.id,
          equipmentCode: unit.code,
          equipmentName: unit.name,
          ownership: unit.ownership,
          dispatchRef: dispatch.dispatchRef,
          gatePassRef: dispatch.gatePassRef,
          recipientName: dispatch.recipientName,
          notes: notes || null,
          at: new Date().toISOString(),
          by: officerId,
        },
      ];
      const allocated = allocationCount(history);
      const targetQuantity = Number(row.approvedQuantity) > 0 ? Number(row.approvedQuantity) : Number(row.quantity);
      const nextStatus = allocated >= targetQuantity ? "ALLOCATED" : "PARTIALLY_ALLOCATED";

      const updated = await tx.equipmentRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          allocatedEquipmentId: unit.id,
          startDate: effectiveStart || row.startDate,
          endDate: effectiveEnd || row.endDate,
          approvalHistory: history,
        },
      });

      await writeAudit(tx, officerId, "EQUIPMENT_REQUEST_ALLOCATED", "EquipmentRequest", id, {
        requestNumber: row.requestNumber,
        equipmentId: unit.id,
        equipmentCode: unit.code,
        ownership: unit.ownership,
        dispatchRef: dispatch.dispatchRef,
        gatePassRef: dispatch.gatePassRef,
        allocatedCount: allocated,
        quantity: row.quantity,
        notes: notes || null,
      });

      return { updated, row, unit, allocated, nextStatus, dispatchRef: dispatch.dispatchRef, gatePassRef: dispatch.gatePassRef };
    });

    await notifyParties(
      { requestedById: outcome.row.requestedById, project: outcome.row.project },
      {
        title: `Equipment ${outcome.unit.ownership === "RENTED" ? "rented unit allocated" : "allocated"}: ${outcome.row.requestNumber}`,
        message: `${outcome.unit.code} (${outcome.unit.name}, ${outcome.unit.ownership === "RENTED" ? "rented" : "company-owned"}) allocated to ${outcome.row.project?.projectName || "your project"} for ${outcome.row.requestNumber} (${outcome.allocated} of ${outcome.row.quantity} unit(s) fulfilled${outcome.dispatchRef ? `, dispatch ${outcome.dispatchRef}` : ""})${notes ? `. Note: ${notes}` : ""}`,
        type: "SUCCESS",
        category: "EQUIPMENT",
        seLink: "/site-engineer/equipment",
        pmLink: "/project-manager/equipment",
      }
    );

    return findEquipmentRequest(id);
  },

  async rentEquipment(id, officerId, payload = {}) {
    const notes = text(payload.notes, 500);
    const startDate = payload.startDate ? new Date(payload.startDate) : undefined;
    const endDate = payload.endDate ? new Date(payload.endDate) : undefined;
    const existingEquipmentId = text(payload.existingEquipmentId, 80);

    if (existingEquipmentId) {
      const unit = await prisma.equipment.findUnique({ where: { id: existingEquipmentId } });
      if (!unit) fail(404, "Selected rented unit was not found");
      if (unit.ownership !== "RENTED") fail(400, "Only rented fleet units can be used for rental fulfilment. Use Allocate for company-owned units.");
      const dailyRate = payload.dailyRateETB !== undefined && payload.dailyRateETB !== "" ? toNumber(payload.dailyRateETB) : null;
      if (dailyRate !== null && unit.id) {
        await prisma.equipment.update({
          where: { id: unit.id },
          data: {
            ...(dailyRate !== null ? { rentalRateDailyETB: dailyRate } : {}),
            ...(text(payload.supplierName, 120) ? { supplierName: text(payload.supplierName, 120) } : {}),
            ...(text(payload.agreementRef, 80) ? { agreementRef: text(payload.agreementRef, 80) } : {}),
          },
        });
      }
      return this.allocateEquipment(id, officerId, {
        equipmentId: unit.id,
        startDate: payload.startDate,
        endDate: payload.endDate,
        notes,
        gatePassRef: payload.gatePassRef,
        recipientName: payload.recipientName,
      });
    }

    const supplierName = text(payload.supplierName, 120);
    if (!supplierName) fail(400, "Enter the rental supplier name");
    const dailyRate = toNumber(payload.dailyRateETB);
    if (!(dailyRate > 0)) fail(400, "Enter the daily rental rate (ETB)");

    const outcome = await prisma.$transaction(async (tx) => {
      const row = await tx.equipmentRequest.findUnique({
        where: { id },
        include: { project: { select: { projectName: true, projectManagerId: true } } },
      });
      if (!row) fail(404, "Equipment request not found");
      if (!["APPROVED", "PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(row.status)) {
        fail(400, `Equipment request is ${row.status.toLowerCase().replace(/_/g, " ")} and cannot be rented`);
      }

      const effectiveStart = startDate || row.startDate;
      const effectiveEnd = endDate || row.endDate;
      if (effectiveEnd && effectiveStart && effectiveEnd < effectiveStart) fail(400, "End date cannot be before the start date");

      let code = generateNumber("RENT");
      while (await tx.equipment.findUnique({ where: { code }, select: { id: true } })) {
        code = generateNumber("RENT");
      }

      const unitName = text(payload.equipmentName, 120) || row.equipmentName;
      const unit = await tx.equipment.create({
        data: {
          code,
          name: unitName,
          model: text(payload.model, 120) || null,
          category: inferEquipmentCategory(unitName, row.equipmentType),
          ownership: "RENTED",
          supplierId: payload.supplierId || null,
          supplierName,
          rentalRateDailyETB: dailyRate,
          rentalStartDate: effectiveStart,
          rentalEndDate: effectiveEnd,
          agreementRef: text(payload.agreementRef, 80) || null,
          projectId: row.projectId,
          projectName: row.project?.projectName || null,
          status: "ON_SITE",
          serialOrPlate: text(payload.serialOrPlate, 80) || null,
          arrivalDate: new Date(),
          assignedActivityId: row.relatedActivityId || null,
          assignedActivityName: row.relatedActivityName || null,
          notes: `Rented for equipment request ${row.requestNumber}${notes ? ` — ${notes}` : ""}`,
          createdById: officerId,
        },
      });

      const dispatch = await createDispatchAllocation(tx, {
        unit,
        requestRow: row,
        officerId,
        effectiveStart,
        effectiveEnd,
        notes,
        gatePassRef: payload.gatePassRef,
        recipientName: payload.recipientName,
      });

      const history = [
        ...asHistory(row.approvalHistory),
        {
          decision: "RENTED",
          equipmentId: unit.id,
          equipmentCode: unit.code,
          equipmentName: unit.name,
          ownership: "RENTED",
          supplierName,
          dailyRateETB: dailyRate,
          agreementRef: text(payload.agreementRef, 80) || null,
          dispatchRef: dispatch.dispatchRef,
          gatePassRef: dispatch.gatePassRef,
          recipientName: dispatch.recipientName,
          notes: notes || null,
          at: new Date().toISOString(),
          by: officerId,
        },
      ];
      const allocated = allocationCount(history);
      const targetQuantity = Number(row.approvedQuantity) > 0 ? Number(row.approvedQuantity) : Number(row.quantity);
      const nextStatus = allocated >= targetQuantity ? "ALLOCATED" : "PARTIALLY_ALLOCATED";

      const updated = await tx.equipmentRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          allocatedEquipmentId: unit.id,
          ownershipPreference: row.ownershipPreference === "ANY" ? "RENTED" : row.ownershipPreference,
          startDate: effectiveStart || row.startDate,
          endDate: effectiveEnd || row.endDate,
          rentalRate: dailyRate,
          rentalRateUnit: "DAY",
          rentalStartDate: effectiveStart || row.startDate,
          rentalEndDate: effectiveEnd || row.endDate,
          approvalHistory: history,
        },
      });

      await writeAudit(tx, officerId, "EQUIPMENT_REQUEST_RENTED", "EquipmentRequest", id, {
        requestNumber: row.requestNumber,
        equipmentId: unit.id,
        equipmentCode: unit.code,
        supplierName,
        dailyRateETB: dailyRate,
        agreementRef: text(payload.agreementRef, 80) || null,
        dispatchRef: dispatch.dispatchRef,
        gatePassRef: dispatch.gatePassRef,
        allocatedCount: allocated,
        quantity: row.quantity,
        notes: notes || null,
      });

      return { updated, row, unit, allocated, dispatchRef: dispatch.dispatchRef, gatePassRef: dispatch.gatePassRef };
    });

    await notifyParties(
      { requestedById: outcome.row.requestedById, project: outcome.row.project },
      {
        title: `Equipment rented: ${outcome.row.requestNumber}`,
        message: `Rented unit ${outcome.unit.code} (${outcome.unit.name}) from ${supplierName} at ETB ${dailyRate.toLocaleString()}/day allocated to ${outcome.row.project?.projectName || "your project"} for ${outcome.row.requestNumber} (${outcome.allocated} of ${outcome.row.quantity} unit(s) fulfilled${outcome.dispatchRef ? `, dispatch ${outcome.dispatchRef}` : ""})${notes ? `. Note: ${notes}` : ""}`,
        type: "SUCCESS",
        category: "EQUIPMENT",
        seLink: "/site-engineer/equipment",
        pmLink: "/project-manager/equipment",
      }
    );

    return findEquipmentRequest(id);
  },

  async rejectEquipmentRequest(id, officerId, payload = {}) {
    const reason = text(payload.reason, 500);
    if (reason.length < 3) fail(400, "Enter a reason for rejecting this equipment request");

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.equipmentRequest.findUnique({
        where: { id },
        include: { project: { select: { projectName: true, projectManagerId: true } } },
      });
      if (!row) fail(404, "Equipment request not found");
      if (!["APPROVED", "PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(row.status)) {
        fail(400, `Equipment request is ${row.status.toLowerCase().replace(/_/g, " ")} and cannot be rejected now`);
      }

      const history = [
        ...asHistory(row.approvalHistory),
        { decision: "REJECTED_BY_PROCUREMENT", reason, at: new Date().toISOString(), by: officerId },
      ];
      const next = await tx.equipmentRequest.update({
        where: { id },
        data: { status: "REJECTED", reviewNotes: row.reviewNotes || `Rejected by Procurement: ${reason}`, approvalHistory: history },
      });

      await writeAudit(tx, officerId, "EQUIPMENT_REQUEST_REJECTED", "EquipmentRequest", id, {
        requestNumber: row.requestNumber,
        reason,
      });

      return { next, row };
    });

    await notifyParties(
      { requestedById: updated.row.requestedById, project: updated.row.project },
      {
        title: `Equipment request rejected: ${updated.row.requestNumber}`,
        message: `Procurement rejected ${updated.row.requestNumber} (${updated.row.equipmentName}) for ${updated.row.project?.projectName || "your project"}. Reason: ${reason}`,
        type: "WARNING",
        category: "EQUIPMENT",
        seLink: "/site-engineer/equipment",
        pmLink: "/project-manager/equipment",
      }
    );

    return findEquipmentRequest(id);
  },

  async completeEquipmentRequest(id, officerId, payload = {}) {
    const notes = text(payload.notes, 500);
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.equipmentRequest.findUnique({
        where: { id },
        include: { project: { select: { projectName: true, projectManagerId: true } } },
      });
      if (!row) fail(404, "Equipment request not found");
      if (!["ALLOCATED", "PARTIALLY_ALLOCATED"].includes(row.status)) {
        fail(400, "Only allocated equipment requests can be completed");
      }
      const history = [
        ...asHistory(row.approvalHistory),
        { decision: "COMPLETED", notes: notes || null, at: new Date().toISOString(), by: officerId },
      ];
      const next = await tx.equipmentRequest.update({
        where: { id },
        data: { status: "COMPLETED", approvalHistory: history },
      });
      await writeAudit(tx, officerId, "EQUIPMENT_REQUEST_COMPLETED", "EquipmentRequest", id, {
        requestNumber: row.requestNumber,
        notes: notes || null,
      });
      return { next, row };
    });

    await notifyParties(
      { requestedById: updated.row.requestedById, project: updated.row.project },
      {
        title: `Equipment request completed: ${updated.row.requestNumber}`,
        message: `Equipment request ${updated.row.requestNumber} (${updated.row.equipmentName}) for ${updated.row.project?.projectName || "your project"} has been completed by Procurement${notes ? `. Note: ${notes}` : ""}`,
        type: "INFO",
        category: "EQUIPMENT",
        seLink: "/site-engineer/equipment",
        pmLink: "/project-manager/equipment",
      }
    );

    return findEquipmentRequest(id);
  },
};
