import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";
import { procurementRequestService } from "./requestService.js";

const GM_APPROVAL_THRESHOLD_ETB = 500000;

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
const asArray = (value) => (Array.isArray(value) ? value : []);

const KIND_PREFIX = {
  MATERIAL_PO: "PO",
  EQUIPMENT_RENTAL: "RENT",
  EQUIPMENT_COMPANY: "MOB",
};

const generateOrderNumber = (kind) =>
  `${KIND_PREFIX[kind] || "PO"}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

const generateDeliveryNumber = () =>
  `DEL-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

const inclusiveDays = (start, end) => {
  if (!start || !end) return 1;
  const diff = Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 86400000);
  return Math.max(1, diff + 1);
};

async function writeAudit(tx, actorUserId, action, entityId, details) {
  await tx.auditLog.create({
    data: { actorUserId, action, entityType: "PurchaseOrder", entityId, details },
  });
}

async function notifyPO(parties, { title, message, type = "INFO", category, link }) {
  const meta = {
    projectId: parties?.projectId || null,
    location: parties?.location || null,
    ownership:
      parties?.ownership ||
      (/company-owned/.test(message || "") ? "COMPANY_OWNED" : /(rented|rental)/i.test(`${title} ${message}`) ? "RENTED" : null),
    checkpoint: "purchaseOrderApprovalsRejections",
  };
  try {
    const jobs = [];
    if (parties?.requestedById) {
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
    if (parties?.projectManagerId) {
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
    if (parties?.createdById && parties.notifyCreator) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: parties.createdById,
          recipientRole: "PROCUREMENT_OFFICER",
          title,
          message,
          type,
          category,
          link,
          ...meta,
        })
      );
    }
    await Promise.allSettled(jobs);
  } catch (error) {
    console.warn("Purchase order notification failed:", error.message);
  }
}

const PO_INCLUDE = {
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
  supplier: { select: { id: true, code: true, name: true } },
  materialRequest: {
    select: {
      id: true,
      requestNumber: true,
      requestedById: true,
      status: true,
      procurementStatus: true,
      requestedBy: { select: { id: true, fullName: true, email: true } },
      reviewedBy: { select: { id: true, fullName: true, email: true } },
    },
  },
  equipmentRequest: {
    select: {
      id: true,
      requestNumber: true,
      equipmentName: true,
      quantity: true,
      requestedById: true,
      status: true,
      requestedBy: { select: { id: true, fullName: true, email: true } },
      reviewedBy: { select: { id: true, fullName: true, email: true } },
    },
  },
  equipment: {
    select: {
      id: true,
      code: true,
      name: true,
      model: true,
      ownership: true,
      status: true,
      supplierName: true,
      rentalRateDailyETB: true,
    },
  },
  createdBy: { select: { id: true, fullName: true, email: true } },
  lines: { orderBy: { createdAt: "asc" } },
};

function enrichPO(row) {
  if (!row) return row;
  const lines = (row.lines || []).map((line) => ({
    ...line,
    quantity: toNumber(line.quantity),
    unitRateETB: toNumber(line.unitRateETB),
    lineTotalETB: toNumber(line.lineTotalETB),
    receivedQuantity: toNumber(line.receivedQuantity),
  }));
  const orderedQty = lines.reduce((sum, l) => sum + l.quantity, 0);
  const receivedQty = lines.reduce((sum, l) => sum + l.receivedQuantity, 0);
  return {
    ...row,
    subtotalETB: toNumber(row.subtotalETB),
    vatRatePercent: toNumber(row.vatRatePercent),
    vatAmountETB: toNumber(row.vatAmountETB),
    totalETB: toNumber(row.totalETB),
    terms: asArray(row.terms),
    history: asArray(row.history),
    lines,
    receivedPercent: orderedQty > 0 ? Math.round((receivedQty / orderedQty) * 100) : 0,
    equipment: row.equipment
      ? { ...row.equipment, rentalRateDailyETB: toNumber(row.equipment.rentalRateDailyETB) }
      : null,
  };
}

async function findPO(id) {
  const row = await prisma.purchaseOrder.findUnique({ where: { id }, include: PO_INCLUDE });
  if (!row) fail(404, "Purchase order not found");
  return enrichPO(row);
}

function partiesFor(row) {
  const isMaterial = row.kind === "MATERIAL_PO";
  return {
    requestedById: isMaterial ? row.materialRequest?.requestedById : row.equipmentRequest?.requestedById,
    projectManagerId: row.project?.projectManagerId,
    projectId: row.projectId || row.project?.id || null,
    location: row.project?.location || null,
    ownership:
      row.kind === "EQUIPMENT_RENTAL" ? "RENTED" : row.kind === "EQUIPMENT_COMPANY" ? "COMPANY_OWNED" : null,
    createdById: row.createdById,
    seLink: isMaterial ? "/site-engineer/material-tracking" : "/site-engineer/equipment",
    pmLink: isMaterial ? "/project-manager/materials" : "/project-manager/equipment",
  };
}

function computeCommercial(lines) {
  const subtotal = round2(lines.reduce((sum, l) => sum + toNumber(l.lineTotalETB), 0));
  return { subtotal, vat: 0, total: subtotal };
}

export const purchaseOrderService = {
  async listPurchaseOrders({
    section = "materials",
    queue = "all",
    status,
    kind,
    projectId,
    supplierId,
    search,
    page = 1,
    limit = 25,
  } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
    const isEquipment = String(section).toLowerCase() === "equipment";
    const queueKey = String(queue || "all").toLowerCase();

    const sectionKinds = isEquipment ? ["EQUIPMENT_RENTAL", "EQUIPMENT_COMPANY"] : ["MATERIAL_PO"];
    const where = { kind: { in: sectionKinds }, project: { archivedAt: null } };

    if (kind && sectionKinds.includes(kind)) where.kind = kind;

    if (queueKey === "awaiting") where.status = { in: ["DRAFT", "PENDING_GM_APPROVAL"] };
    else if (queueKey === "draft") where.status = "DRAFT";
    else if (queueKey === "pending-gm") where.status = "PENDING_GM_APPROVAL";
    else if (queueKey === "issued") where.status = "ISSUED";
    else if (queueKey === "partially-delivered") where.status = "PARTIALLY_DELIVERED";
    else if (queueKey === "delivered") where.status = "DELIVERED";
    else if (queueKey === "closed") where.status = { in: ["DELIVERED", "CLOSED"] };
    else if (queueKey === "cancelled") where.status = "CANCELLED";

    if (status && status !== "ALL") where.status = status;
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (supplierId && supplierId !== "ALL") where.supplierId = supplierId;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      where.AND = [
        {
          OR: [
            { orderNumber: { contains: term, mode: "insensitive" } },
            { supplierName: { contains: term, mode: "insensitive" } },
            { project: { projectName: { contains: term, mode: "insensitive" } } },
            { project: { projectCode: { contains: term, mode: "insensitive" } } },
          ],
        },
      ];
    }

    const poStatsProjectFilter = projectId && projectId !== "ALL" ? { projectId } : {};
    const statsWhere = { kind: { in: sectionKinds }, ...poStatsProjectFilter, project: { archivedAt: null } };
    const countBy = (extra) =>
      prisma.purchaseOrder.count({ where: { ...statsWhere, ...extra } });

    const [rows, total, draft, pendingGm, issued, partiallyDelivered, delivered, closed, cancelled, highValue, projects] =
      await Promise.all([
        prisma.purchaseOrder.findMany({
          where,
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
          orderBy: { createdAt: "desc" },
          include: PO_INCLUDE,
        }),
        prisma.purchaseOrder.count({ where }),
        countBy({ status: "DRAFT" }),
        countBy({ status: "PENDING_GM_APPROVAL" }),
        countBy({ status: "ISSUED" }),
        countBy({ status: "PARTIALLY_DELIVERED" }),
        countBy({ status: "DELIVERED" }),
        countBy({ status: { in: ["DELIVERED", "CLOSED"] } }),
        countBy({ status: "CANCELLED" }),
        countBy({ status: "PENDING_GM_APPROVAL" }),
        prisma.project.findMany({
          where: { archivedAt: null, purchaseOrders: { some: { kind: { in: sectionKinds } } } },
          select: { id: true, projectName: true, projectCode: true },
          orderBy: { projectName: "asc" },
        }),
      ]);

    const rentedActive = isEquipment
      ? await prisma.purchaseOrder.count({
          where: { kind: "EQUIPMENT_RENTAL", status: "ISSUED", ...poStatsProjectFilter, project: { archivedAt: null } },
        })
      : 0;
    const companyActive = isEquipment
      ? await prisma.purchaseOrder.count({
          where: { kind: "EQUIPMENT_COMPANY", status: "ISSUED", ...poStatsProjectFilter, project: { archivedAt: null } },
        })
      : 0;

    return {
      orders: rows.map(enrichPO),
      projects,
      stats: {
        draft,
        pendingGm,
        awaiting: draft + pendingGm,
        issued,
        partiallyDelivered,
        delivered,
        closed,
        cancelled,
        highValuePending: highValue,
        rentedActive,
        companyActive,
        total,
      },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async getPurchaseOrder(id) {
    return findPO(id);
  },

  async createPurchaseOrder(officerId, payload = {}) {
    const kind = text(payload.kind).toUpperCase();
    if (!["MATERIAL_PO", "EQUIPMENT_RENTAL", "EQUIPMENT_COMPANY"].includes(kind)) {
      fail(400, "Select a valid order type (material purchase order, equipment rental, or company-owned mobilization)");
    }

    let supplierId = text(payload.supplierId, 80) || null;
    let supplierName = text(payload.supplierName, 120) || null;
    if (supplierId) {
      const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
      if (!supplier) fail(404, "Selected supplier was not found");
      supplierName = supplier.name;
    }

    const notes = text(payload.notes, 500) || null;
    let projectId = text(payload.projectId, 80) || null;
    let lines = [];
    let terms = [];
    let deliveryDate = payload.deliveryDate ? new Date(payload.deliveryDate) : null;
    let periodStartDate = null;
    let periodEndDate = null;
    let materialRequestId = null;
    let equipmentRequestId = null;
    let equipmentId = null;
    const vatRatePercent = 0;

    if (kind === "MATERIAL_PO") {
      materialRequestId = text(payload.materialRequestId, 80) || null;
      let materialRequest = null;
      if (materialRequestId) {
        materialRequest = await prisma.materialRequest.findUnique({
          where: { id: materialRequestId },
          include: { items: true, project: { select: { projectName: true, projectManagerId: true } } },
        });
        if (!materialRequest) fail(404, "Linked material request was not found");
        if (!["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"].includes(materialRequest.status)) {
          fail(400, "Only Project Manager approved material requests can be turned into a purchase order");
        }
        if (projectId && projectId !== materialRequest.projectId) {
          fail(400, "The purchase order project must match the material request project");
        }
        projectId = materialRequest.projectId;
        deliveryDate = deliveryDate || materialRequest.expectedDeliveryDate || materialRequest.requiredDate || null;

        const openPO = await prisma.purchaseOrder.findFirst({
          where: { materialRequestId, status: { notIn: ["CANCELLED", "CLOSED"] } },
          select: { id: true, orderNumber: true, status: true },
        });
        if (openPO) {
          fail(400, `Material request ${materialRequest.requestNumber} already has purchase order ${openPO.orderNumber} (${openPO.status.toLowerCase().replace(/_/g, " ")}). Receive or close it first.`);
        }
      }
      if (!projectId) fail(400, "Select the destination project for this purchase order");

      const rawLines = asArray(payload.lines);
      if (!rawLines.length) fail(400, "Add at least one order line with quantity and unit rate");
      lines = rawLines.map((line) => {
        const itemName = text(line.itemName, 160);
        const quantity = toNumber(line.quantity);
        const unitRateETB = toNumber(line.unitRateETB);
        if (!itemName) fail(400, "Every order line needs an item name");
        if (quantity <= 0) fail(400, `Quantity for "${itemName}" must be greater than zero`);
        if (unitRateETB < 0) fail(400, `Unit rate for "${itemName}" cannot be negative`);
        const materialRequestItemId = text(line.materialRequestItemId, 80) || null;
        if (materialRequest && materialRequestItemId) {
          const belongs = materialRequest.items.some((item) => item.id === materialRequestItemId);
          if (!belongs) fail(400, `"${itemName}" does not belong to the linked material request`);
        }
        return {
          itemName,
          description: text(line.description, 300) || null,
          quantity,
          unit: text(line.unit, 30) || "PCS",
          unitRateETB,
          lineTotalETB: round2(quantity * unitRateETB),
          materialRequestItemId,
        };
      });
    } else {
      // Equipment kinds
      equipmentRequestId = text(payload.equipmentRequestId, 80) || null;
      if (!equipmentRequestId) fail(400, "Select the approved equipment request this order fulfils");
      const equipmentRequest = await prisma.equipmentRequest.findUnique({
        where: { id: equipmentRequestId },
        include: { project: { select: { projectName: true, projectManagerId: true } } },
      });
      if (!equipmentRequest) fail(404, "Linked equipment request was not found");
      if (!["PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(equipmentRequest.status)) {
        fail(400, `Equipment request is ${equipmentRequest.status.toLowerCase().replace(/_/g, " ")} and cannot be ordered`);
      }
      if (projectId && projectId !== equipmentRequest.projectId) {
        fail(400, "The order project must match the equipment request project");
      }
      projectId = equipmentRequest.projectId;

      periodStartDate = payload.periodStartDate ? new Date(payload.periodStartDate) : equipmentRequest.startDate;
      periodEndDate = payload.periodEndDate ? new Date(payload.periodEndDate) : equipmentRequest.endDate;
      if (periodEndDate && periodStartDate && periodEndDate < periodStartDate) {
        fail(400, "Period end cannot be before period start");
      }
      deliveryDate = deliveryDate || periodStartDate;
      const days = inclusiveDays(periodStartDate, periodEndDate);
      const units = Math.max(1, parseInt(payload.quantity, 10) || equipmentRequest.quantity || 1);
      const equipmentName = text(payload.equipmentName, 160) || equipmentRequest.equipmentName;

      if (kind === "EQUIPMENT_RENTAL") {
        const existingEquipmentId = text(payload.existingEquipmentId, 80) || null;
        let dailyRateETB = toNumber(payload.dailyRateETB);
        if (existingEquipmentId) {
          const yardUnit = await prisma.equipment.findUnique({ where: { id: existingEquipmentId } });
          if (!yardUnit) fail(404, "Selected rented unit was not found");
          if (yardUnit.ownership !== "RENTED") {
            fail(400, "Only rented fleet units can be used for a rental agreement. Use company mobilization for owned units.");
          }
          supplierName = supplierName || yardUnit.supplierName;
          supplierId = supplierId || yardUnit.supplierId || null;
          if (!(dailyRateETB > 0)) dailyRateETB = toNumber(yardUnit.rentalRateDailyETB);
          if (!(dailyRateETB > 0)) {
            fail(400, "Enter the daily rental rate — the selected yard unit has no recorded rate");
          }
        }
        if (!supplierName) fail(400, "Select a rental supplier or enter the supplier name");
        if (!(dailyRateETB > 0)) fail(400, "Enter the daily rental rate (ETB)");
        const periodRate = round2(dailyRateETB * days);
        lines = [
          {
            itemName: equipmentName,
            description: `Equipment hire — ETB ${dailyRateETB.toLocaleString()} × ${days} day(s)`,
            quantity: units,
            unit: "UNIT",
            unitRateETB: periodRate,
            lineTotalETB: round2(units * periodRate),
            materialRequestItemId: null,
          },
        ];
        const mobDemobFeeETB = toNumber(payload.mobDemobFeeETB);
        if (mobDemobFeeETB > 0) {
          lines.push({
            itemName: "Mobilization / demobilization",
            description: text(payload.mobDemobNotes, 300) || "Transport to and from site",
            quantity: 1,
            unit: "LS",
            unitRateETB: mobDemobFeeETB,
            lineTotalETB: mobDemobFeeETB,
            materialRequestItemId: null,
          });
        }
        terms = [
          {
            dailyRateETB,
            days,
            fuelRateType: text(payload.fuelRateType, 30) || "DRY_RATE",
            operatorIncluded: Boolean(payload.operatorIncluded),
            mobDemobFeeETB,
            model: text(payload.model, 120) || null,
            serialOrPlate: text(payload.serialOrPlate, 80) || null,
            existingEquipmentId: text(payload.existingEquipmentId, 80) || null,
          },
        ];
      } else {
        // EQUIPMENT_COMPANY — internal mobilization of an owned unit
        vatRatePercent = 0;
        supplierId = null;
        supplierName = null;
        equipmentId = text(payload.equipmentId, 80) || null;
        if (!equipmentId) fail(400, "Select the company-owned unit to mobilize");
        const unit = await prisma.equipment.findUnique({ where: { id: equipmentId } });
        if (!unit) fail(404, "Selected equipment unit was not found");
        if (unit.ownership !== "COMPANY_OWNED") {
          fail(400, "Company mobilization orders must use a company-owned unit. Use a rental agreement for rented units.");
        }
        if (!["AVAILABLE", "STANDBY"].includes(unit.status)) {
          fail(400, `"${unit.code}" is ${unit.status.toLowerCase().replace(/_/g, " ")} and cannot be mobilized. Choose an available unit.`);
        }
        const internalPerDay = toNumber(unit.internalCostPerDayETB);
        const periodRate = round2(internalPerDay * days);
        lines = [
          {
            itemName: `${unit.code} — ${unit.name}`,
            description: internalPerDay > 0
              ? `Internal mobilization estimate — ETB ${internalPerDay.toLocaleString()} × ${days} day(s)`
              : "Internal mobilization — no external commitment (no daily rate recorded)",
            quantity: units,
            unit: "UNIT",
            unitRateETB: periodRate,
            lineTotalETB: round2(units * periodRate),
            materialRequestItemId: null,
          },
        ];
        terms = [{ internalCostPerDayETB: internalPerDay, days, equipmentCode: unit.code }];
      }
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectManagerId: true, archivedAt: true },
    });
    if (!project) fail(404, "Destination project was not found");

    const { subtotal, vat, total } = computeCommercial(lines);
    const requiresGmApproval = total > GM_APPROVAL_THRESHOLD_ETB;

    let orderNumber = generateOrderNumber(kind);
    while (await prisma.purchaseOrder.findUnique({ where: { orderNumber }, select: { id: true } })) {
      orderNumber = generateOrderNumber(kind);
    }

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.purchaseOrder.create({
        data: {
          orderNumber,
          kind,
          status: "DRAFT",
          projectId,
          supplierId,
          supplierName,
          materialRequestId,
          equipmentRequestId,
          equipmentId,
          subtotalETB: subtotal,
          vatRatePercent,
          vatAmountETB: vat,
          totalETB: total,
          deliveryDate,
          periodStartDate,
          periodEndDate,
          notes,
          terms,
          history: [{ decision: "CREATED", notes: notes || null, at: new Date().toISOString(), by: officerId }],
          requiresGmApproval,
          createdById: officerId,
          lines: { create: lines },
        },
        include: PO_INCLUDE,
      });
      await writeAudit(tx, officerId, "PURCHASE_ORDER_CREATED", row.id, {
        orderNumber,
        kind,
        totalETB: total,
        requiresGmApproval,
        supplierName,
      });

      // Sync PO prices back to linked MaterialRequest & unpriced catalogue Materials
      if (kind === "MATERIAL_PO") {
        if (materialRequestId && total > 0) {
          const mr = await tx.materialRequest.findUnique({
            where: { id: materialRequestId },
            select: { totalEstimatedCost: true },
          });
          if (mr && toNumber(mr.totalEstimatedCost) <= 0) {
            await tx.materialRequest.update({
              where: { id: materialRequestId },
              data: { totalEstimatedCost: total },
            });
          }
        }
        const catMats = await tx.material.findMany({ select: { id: true, name: true, unitPrice: true } });
        for (const l of lines) {
          if (toNumber(l.unitRateETB) <= 0) continue;
          const lower = (l.itemName || "").trim().toLowerCase();
          const matched = catMats.find((m) => m.name.trim().toLowerCase() === lower);
          if (matched && toNumber(matched.unitPrice) <= 0) {
            await tx.material.update({
              where: { id: matched.id },
              data: { unitPrice: toNumber(l.unitRateETB) },
            });
          }
        }
      }

      return row;
    });

    const enriched = enrichPO(created);
    const kindLabel =
      kind === "MATERIAL_PO" ? "material purchase order" : kind === "EQUIPMENT_RENTAL" ? "equipment rental agreement" : "company equipment mobilization";
    await notifyPO(partiesFor(enriched), {
      title: `${kind === "EQUIPMENT_COMPANY" ? "Mobilization order" : "Purchase order"} drafted: ${orderNumber}`,
      message: `Procurement drafted ${kindLabel} ${orderNumber} for ${project.projectName} totaling ETB ${total.toLocaleString()}${requiresGmApproval ? " — above the ETB 500,000 threshold, it will need General Manager approval before issue" : ""}. Linked request: ${kind === "MATERIAL_PO" ? enriched.materialRequest?.requestNumber : enriched.equipmentRequest?.requestNumber}.`,
      type: "INFO",
      category: kind === "MATERIAL_PO" ? "MATERIAL_REQUESTS" : "EQUIPMENT",
      link: "/procurement/purchase-orders",
    });

    return enriched;
  },

  async submitPurchaseOrder(id, officerId) {
    const current = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { project: { select: { id: true, projectName: true, location: true, projectManagerId: true } } },
    });
    if (!current) fail(404, "Purchase order not found");
    if (current.status !== "DRAFT") {
      fail(400, `Purchase order is ${current.status.toLowerCase().replace(/_/g, " ")} and cannot be submitted`);
    }

    if (!current.requiresGmApproval) {
      return this.issuePurchaseOrder(id, officerId);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "PENDING_GM_APPROVAL",
          history: [
            ...asArray(current.history),
            { decision: "SUBMITTED_FOR_GM_APPROVAL", totalETB: toNumber(current.totalETB), at: new Date().toISOString(), by: officerId },
          ],
        },
      });
      await writeAudit(tx, officerId, "PURCHASE_ORDER_SUBMITTED_FOR_GM_APPROVAL", id, {
        orderNumber: current.orderNumber,
        totalETB: toNumber(current.totalETB),
      });
      return row;
    });

    try {
      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        title: `GM approval needed: ${updated.orderNumber} (ETB ${toNumber(updated.totalETB).toLocaleString()})`,
        message: `${updated.orderNumber} for ${current.project?.projectName || "a project"} totals ETB ${toNumber(updated.totalETB).toLocaleString()} (above the ETB 500,000 threshold). Review and approve or reject it in Purchase Orders.`,
        type: "WARNING",
        category: "GENERAL",
        link: "/procurement/purchase-orders",
        projectId: current.projectId || current.project?.id || null,
        location: current.project?.location || null,
        ownership:
          current.kind === "EQUIPMENT_RENTAL" ? "RENTED" : current.kind === "EQUIPMENT_COMPANY" ? "COMPANY_OWNED" : null,
        checkpoint: "purchaseOrderApprovalsRejections",
      });
    } catch (error) {
      console.warn("GM approval notification failed:", error.message);
    }
    await notifyPO(partiesFor(current), {
      title: `Purchase order submitted for GM approval: ${current.orderNumber}`,
      message: `${current.orderNumber} (ETB ${toNumber(current.totalETB).toLocaleString()}) has been submitted to the General Manager for approval before it can be issued to the supplier.`,
      type: "INFO",
      category: current.kind === "MATERIAL_PO" ? "MATERIAL_REQUESTS" : "EQUIPMENT",
      link: "/procurement/purchase-orders",
    });

    return findPO(id);
  },

  async gmDecision(id, gmUserId, { decision, notes } = {}) {
    const verdict = text(decision).toUpperCase();
    if (!["APPROVED", "REJECTED"].includes(verdict)) fail(400, "GM decision must be APPROVED or REJECTED");
    const decisionNotes = text(notes, 500);
    if (verdict === "REJECTED" && decisionNotes.length < 3) {
      fail(400, "Enter a short reason for rejecting this purchase order");
    }

    const gmUser = await prisma.user.findUnique({
      where: { id: gmUserId },
      include: { role: { select: { name: true } } },
    });
    if (!gmUser || gmUser.role?.name !== "GENERAL_MANAGER") {
      fail(403, "Only the General Manager can approve or reject high-value purchase orders");
    }

    const current = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        project: { select: { projectName: true, projectManagerId: true } },
        materialRequest: { select: { requestedById: true } },
        equipmentRequest: { select: { requestedById: true } },
      },
    });
    if (!current) fail(404, "Purchase order not found");
    if (current.status !== "PENDING_GM_APPROVAL") {
      fail(400, `Purchase order is ${current.status.toLowerCase().replace(/_/g, " ")} and is not awaiting GM approval`);
    }

    if (verdict === "REJECTED") {
      await prisma.$transaction(async (tx) => {
        await tx.purchaseOrder.update({
          where: { id },
          data: {
            status: "DRAFT",
            gmDecision: "REJECTED",
            gmDecisionNotes: decisionNotes,
            gmApprovedById: gmUserId,
            gmApprovedAt: new Date(),
            history: [
              ...asArray(current.history),
              { decision: "GM_REJECTED", notes: decisionNotes, at: new Date().toISOString(), by: gmUserId },
            ],
          },
        });
        await writeAudit(tx, gmUserId, "PURCHASE_ORDER_GM_REJECTED", id, {
          orderNumber: current.orderNumber,
          notes: decisionNotes,
        });
      });
      await notifyPO(
        { ...partiesFor(current), notifyCreator: true },
        {
          title: `Purchase order rejected by GM: ${current.orderNumber}`,
          message: `The General Manager rejected ${current.orderNumber} for ${current.project?.projectName || "your project"} (ETB ${toNumber(current.totalETB).toLocaleString()}). Reason: ${decisionNotes}. Procurement can revise and resubmit.`,
          type: "WARNING",
          category: current.kind === "MATERIAL_PO" ? "MATERIAL_REQUESTS" : "EQUIPMENT",
          link: "/procurement/purchase-orders",
        }
      );
      return findPO(id);
    }

    await prisma.$transaction(async (tx) => {
      await tx.purchaseOrder.update({
        where: { id },
        data: {
          gmDecision: "APPROVED",
          gmDecisionNotes: decisionNotes || null,
          gmApprovedById: gmUserId,
          gmApprovedAt: new Date(),
          history: [
            ...asArray(current.history),
            { decision: "GM_APPROVED", notes: decisionNotes || null, at: new Date().toISOString(), by: gmUserId },
          ],
        },
      });
      await writeAudit(tx, gmUserId, "PURCHASE_ORDER_GM_APPROVED", id, { orderNumber: current.orderNumber });
    });

    return this.issuePurchaseOrder(id, gmUserId);
  },

  async issuePurchaseOrder(id, officerId) {
    const current = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        project: { select: { projectName: true, projectManagerId: true } },
        lines: true,
      },
    });
    if (!current) fail(404, "Purchase order not found");
    if (current.status === "PENDING_GM_APPROVAL") {
      fail(400, "This purchase order is waiting for General Manager approval and cannot be issued yet");
    }
    if (current.requiresGmApproval && current.gmDecision !== "APPROVED") {
      fail(400, "Submit this purchase order for General Manager approval before issuing it");
    }
    if (current.status !== "DRAFT") {
      fail(400, `Purchase order is ${current.status.toLowerCase().replace(/_/g, " ")} and cannot be issued`);
    }

    let fulfilledEquipment = null;
    let fulfilledRequestNumber = null;

    if (current.kind === "EQUIPMENT_RENTAL" || current.kind === "EQUIPMENT_COMPANY") {
      if (!current.equipmentRequestId) fail(400, "This order is not linked to an equipment request");
      const terms = asArray(current.terms)[0] || {};
      if (current.kind === "EQUIPMENT_RENTAL") {
        fulfilledEquipment = await procurementRequestService.rentEquipment(current.equipmentRequestId, officerId, {
          supplierName: current.supplierName,
          dailyRateETB: terms.dailyRateETB,
          equipmentName: current.lines?.[0]?.itemName || undefined,
          model: terms.model || undefined,
          serialOrPlate: terms.serialOrPlate || undefined,
          agreementRef: current.orderNumber,
          existingEquipmentId: terms.existingEquipmentId || undefined,
          startDate: current.periodStartDate ? current.periodStartDate.toISOString() : undefined,
          endDate: current.periodEndDate ? current.periodEndDate.toISOString() : undefined,
          notes: `Rental agreement ${current.orderNumber} issued by Procurement`,
        });
      } else {
        if (!current.equipmentId) fail(400, "Select the company-owned unit to mobilize before issuing");
        fulfilledEquipment = await procurementRequestService.allocateEquipment(current.equipmentRequestId, officerId, {
          equipmentId: current.equipmentId,
          startDate: current.periodStartDate ? current.periodStartDate.toISOString() : undefined,
          endDate: current.periodEndDate ? current.periodEndDate.toISOString() : undefined,
          notes: `Mobilization order ${current.orderNumber} issued by Procurement`,
        });
      }
      fulfilledRequestNumber = fulfilledEquipment?.requestNumber;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "ISSUED",
          issuedById: officerId,
          issuedAt: new Date(),
          ...(fulfilledEquipment?.allocatedEquipment?.id ? { equipmentId: fulfilledEquipment.allocatedEquipment.id } : {}),
          history: [
            ...asArray(current.history),
            {
              decision: "ISSUED",
              orderNumber: current.orderNumber,
              at: new Date().toISOString(),
              by: officerId,
            },
          ],
        },
      });

      if (current.kind === "MATERIAL_PO" && current.materialRequestId) {
        const materialRequest = await tx.materialRequest.findUnique({
          where: { id: current.materialRequestId },
          include: { items: true },
        });
        if (materialRequest && materialRequest.status !== "FULFILLED") {
          await tx.materialRequest.update({
            where: { id: materialRequest.id },
            data: {
              purchaseOrderRef: current.orderNumber,
              supplierName: current.supplierName || materialRequest.supplierName,
              expectedDeliveryDate: current.deliveryDate || materialRequest.expectedDeliveryDate,
              procurementStatus: "ORDERED",
              status: "PROCESSING",
              approvalHistory: [
                ...asArray(materialRequest.approvalHistory),
                {
                  decision: "PROCUREMENT_ORDERED",
                  procurementStatus: "ORDERED",
                  purchaseOrderRef: current.orderNumber,
                  supplierName: current.supplierName || null,
                  expectedDeliveryDate: current.deliveryDate ? current.deliveryDate.toISOString() : null,
                  at: new Date().toISOString(),
                  by: officerId,
                },
              ],
            },
          });

          const existing = await tx.materialDelivery.findMany({
            where: { materialRequestId: materialRequest.id, purchaseOrderId: current.orderNumber },
            select: { materialId: true },
          });
          const existingMaterialIds = new Set(existing.map((d) => d.materialId));
          for (const line of current.lines) {
            if (!line.materialRequestItemId) continue;
            const item = materialRequest.items.find((entry) => entry.id === line.materialRequestItemId);
            if (!item?.materialId || existingMaterialIds.has(item.materialId)) continue;
            await tx.materialDelivery.create({
              data: {
                deliveryNumber: generateDeliveryNumber(),
                materialId: item.materialId,
                projectId: materialRequest.projectId,
                supplierId: current.supplierId || null,
                supplierName: current.supplierName || "Procurement Supplier",
                materialName: line.itemName,
                unit: line.unit,
                orderedQuantity: toNumber(line.quantity),
                purchaseOrderId: current.orderNumber,
                materialRequestId: materialRequest.id,
                expectedDeliveryDate: current.deliveryDate || new Date(Date.now() + 7 * 86400000),
                deliveryStatus: "ORDERED",
                notes: `Purchase order ${current.orderNumber}`,
              },
            });
          }
        }
      }

      await writeAudit(tx, officerId, "PURCHASE_ORDER_ISSUED", id, {
        orderNumber: current.orderNumber,
        kind: current.kind,
        totalETB: toNumber(current.totalETB),
        equipmentId: fulfilledEquipment?.allocatedEquipment?.id || current.equipmentId,
      });
      return row;
    });

    const fresh = await findPO(updated.id);
    const parties = partiesFor(fresh);
    const isMaterial = current.kind === "MATERIAL_PO";
    const unitText = fresh.equipment
      ? ` Unit ${fresh.equipment.code} (${fresh.equipment.name}, ${fresh.equipment.ownership === "RENTED" ? "rented" : "company-owned"}) is now allocated to the project.`
      : "";
    await notifyPO(parties, {
      title: `${current.kind === "EQUIPMENT_COMPANY" ? "Equipment mobilized" : "Purchase order issued"}: ${current.orderNumber}`,
      message: isMaterial
        ? `${current.orderNumber} issued to ${current.supplierName || "supplier"} for ${current.project?.projectName || "your project"} — ETB ${toNumber(current.totalETB).toLocaleString()}${current.deliveryDate ? `, expected ${current.deliveryDate.toLocaleDateString()}` : ""}. Linked request ${fresh.materialRequest?.requestNumber || ""}.`
        : `${current.orderNumber} issued for ${current.project?.projectName || "your project"} — ETB ${toNumber(current.totalETB).toLocaleString()}. Linked request ${fulfilledRequestNumber || fresh.equipmentRequest?.requestNumber || ""}.${unitText}`,
      type: "SUCCESS",
      category: isMaterial ? "MATERIAL_REQUESTS" : "EQUIPMENT",
      link: "/procurement/purchase-orders",
    });

    return fresh;
  },

  async receivePurchaseOrder(id, officerId, payload = {}) {
    const lines = asArray(payload.items);
    if (!lines.length) fail(400, "Enter received quantities for at least one order line");
    const notes = text(payload.notes, 500);

    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { lines: true, project: { select: { projectName: true, projectManagerId: true } } },
      });
      if (!current) fail(404, "Purchase order not found");
      if (current.kind !== "MATERIAL_PO") {
        fail(400, "Only material purchase orders track received quantities. Equipment orders are mobilized on issue.");
      }
      if (!["ISSUED", "PARTIALLY_DELIVERED"].includes(current.status)) {
        fail(400, `Purchase order is ${current.status.toLowerCase().replace(/_/g, " ")} and cannot receive goods`);
      }

      const reqItemIds = current.lines.map((l) => l.materialRequestItemId).filter(Boolean);
      const [reqItems, allMaterials, officer] = await Promise.all([
        reqItemIds.length
          ? tx.materialRequestItem.findMany({ where: { id: { in: reqItemIds } } })
          : [],
        tx.material.findMany({ select: { id: true, code: true, name: true, unit: true, currentStock: true } }),
        officerId
          ? tx.user.findUnique({ where: { id: officerId }, select: { fullName: true } })
          : null,
      ]);
      const reqItemById = new Map(reqItems.map((it) => [it.id, it]));

      const resolveOrCreateMaterial = async (line) => {
        const reqItem = line.materialRequestItemId ? reqItemById.get(line.materialRequestItemId) : null;
        if (reqItem?.materialId) {
          const byId = allMaterials.find((m) => m.id === reqItem.materialId);
          if (byId) return byId;
        }
        const lower = (line.itemName || "").trim().toLowerCase();
        const exact = allMaterials.find((m) => m.name.trim().toLowerCase() === lower);
        if (exact) return exact;
        const partial = allMaterials.find(
          (m) => lower.includes(m.name.trim().toLowerCase()) || m.name.trim().toLowerCase().includes(lower)
        );
        if (partial) return partial;

        // Auto-register unlinked PO item in Material catalogue so MaterialDelivery + stock tracking work
        let codeNum = allMaterials.length + 1;
        let code = `MAT-${String(codeNum).padStart(3, "0")}`;
        while (allMaterials.some((m) => m.code?.toUpperCase() === code)) {
          codeNum += 1;
          code = `MAT-${String(codeNum).padStart(3, "0")}`;
        }
        const createdMat = await tx.material.create({
          data: {
            code,
            name: line.itemName,
            unit: line.unit || "PCS",
            reorderLevel: 10,
            currentStock: 0,
            isActive: true,
            createdById: officerId || null,
          },
          select: { id: true, code: true, name: true, unit: true, currentStock: true },
        });
        await tx.$executeRawUnsafe(
          'UPDATE public.materials SET "unitPrice" = $1 WHERE id = $2',
          toNumber(line.unitRateETB),
          createdMat.id
        );
        allMaterials.push(createdMat);
        return createdMat;
      };

      const receivedLines = [];
      let delIdx = 0;
      for (const incoming of lines) {
        const line = current.lines.find((entry) => entry.id === incoming.lineId);
        if (!line) fail(400, "One of the lines does not belong to this purchase order");
        const qty = toNumber(incoming.receivedQuantity);
        if (qty <= 0) fail(400, `Received quantity for "${line.itemName}" must be greater than zero`);
        const already = toNumber(line.receivedQuantity);
        if (round2(already + qty) > toNumber(line.quantity)) {
          fail(400, `Receiving ${qty} more of "${line.itemName}" exceeds the ordered ${toNumber(line.quantity)} (already received ${already})`);
        }
        const newLineReceived = round2(already + qty);
        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: { receivedQuantity: newLineReceived },
        });
        receivedLines.push({ line, qty, already });

        const mat = await resolveOrCreateMaterial(line);
        await tx.material.update({
          where: { id: mat.id },
          data: { currentStock: round2(toNumber(mat.currentStock) + qty) },
        });
        mat.currentStock = round2(toNumber(mat.currentStock) + qty);

        const unitRate = toNumber(line.unitRateETB);
        const receiptMov = await tx.stockMovement.create({
          data: {
            materialId: mat.id,
            projectId: current.projectId,
            movementType: "RECEIPT",
            quantity: qty,
            reference: current.orderNumber,
            materialRequestId: current.materialRequestId || null,
            materialRequestItemId: line.materialRequestItemId || null,
            recipientName: officer?.fullName || null,
            notes: notes || `Received via ${current.orderNumber}`,
            createdById: officerId || null,
          },
        });
        await tx.$executeRawUnsafe(
          'UPDATE public.stock_movements SET "unitPrice" = $1, "totalCost" = $2 WHERE id = $3',
          unitRate,
          round2(qty * unitRate),
          receiptMov.id
        );

        let delivery = await tx.materialDelivery.findFirst({
          where: {
            purchaseOrderId: current.orderNumber,
            materialId: mat.id,
          },
        });
        if (!delivery && current.materialRequestId) {
          delivery = await tx.materialDelivery.findFirst({
            where: {
              materialRequestId: current.materialRequestId,
              materialId: mat.id,
            },
          });
        }

        const lineFullyReceived = newLineReceived >= toNumber(line.quantity);
        if (delivery) {
          const receivedTotal = round2(toNumber(delivery.receivedQuantity) + qty);
          const fullyReceived = receivedTotal >= toNumber(delivery.orderedQuantity);
          await tx.materialDelivery.update({
            where: { id: delivery.id },
            data: {
              purchaseOrderId: current.orderNumber,
              receivedQuantity: receivedTotal,
              acceptedQuantity: round2(toNumber(delivery.acceptedQuantity) + qty),
              deliveryStatus: fullyReceived ? "DELIVERED" : "PARTIALLY_RECEIVED",
              inspectionStatus: "CONFIRMED",
              inspectedById: officerId || null,
              inspectedAt: new Date(),
              receivedById: officerId || null,
              receivedByName: officer?.fullName || null,
              actualDeliveryDate: new Date(),
            },
          });
        } else {
          delIdx += 1;
          const delNumber = `DEL-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${delIdx}`;
          await tx.materialDelivery.create({
            data: {
              deliveryNumber: delNumber,
              materialId: mat.id,
              projectId: current.projectId,
              supplierId: current.supplierId || null,
              supplierName: current.supplierName || "Supplier",
              materialName: line.itemName,
              unit: line.unit || mat.unit || "PCS",
              orderedQuantity: toNumber(line.quantity),
              receivedQuantity: newLineReceived,
              acceptedQuantity: newLineReceived,
              deliveryStatus: lineFullyReceived ? "DELIVERED" : "PARTIALLY_RECEIVED",
              inspectionStatus: "CONFIRMED",
              inspectedById: officerId || null,
              inspectedAt: new Date(),
              purchaseOrderId: current.orderNumber,
              materialRequestId: current.materialRequestId || null,
              expectedDeliveryDate: current.deliveryDate || new Date(),
              actualDeliveryDate: new Date(),
              receivedById: officerId || null,
              receivedByName: officer?.fullName || null,
              notes: notes || `Received via ${current.orderNumber}`,
            },
          });
        }
      }

      const refreshedLines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: id } });
      const fullyDelivered = refreshedLines.every((l) => toNumber(l.receivedQuantity) >= toNumber(l.quantity));

      const updated = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: fullyDelivered ? "DELIVERED" : "PARTIALLY_DELIVERED",
          ...(fullyDelivered ? { receivedAt: new Date() } : {}),
          history: [
            ...asArray(current.history),
            {
              decision: fullyDelivered ? "DELIVERED" : "PARTIALLY_RECEIVED",
              items: receivedLines.map(({ line, qty }) => ({ lineId: line.id, itemName: line.itemName, quantity: qty, unit: line.unit })),
              notes: notes || null,
              at: new Date().toISOString(),
              by: officerId,
            },
          ],
        },
      });

      if (fullyDelivered && current.materialRequestId) {
        const request = await tx.materialRequest.findUnique({ where: { id: current.materialRequestId } });
        if (request && request.status !== "FULFILLED") {
          await tx.materialRequest.update({
            where: { id: request.id },
            data: {
              procurementStatus: "DELIVERED",
              approvalHistory: [
                ...asArray(request.approvalHistory),
                {
                  decision: "PROCUREMENT_DELIVERED",
                  procurementStatus: "DELIVERED",
                  purchaseOrderRef: current.orderNumber,
                  at: new Date().toISOString(),
                  by: officerId,
                },
              ],
            },
          });
        }
      }

      await writeAudit(tx, officerId, fullyDelivered ? "PURCHASE_ORDER_DELIVERED" : "PURCHASE_ORDER_PARTIALLY_RECEIVED", id, {
        orderNumber: current.orderNumber,
        items: receivedLines.map(({ line, qty }) => ({ itemName: line.itemName, quantity: qty })),
        notes: notes || null,
      });

      return { updated, fullyDelivered, projectName: current.project?.projectName };
    }, { timeout: 20000, maxWait: 10000 });

    const fresh = await findPO(id);
    await notifyPO(partiesFor(fresh), {
      title: `${result.fullyDelivered ? "Purchase order delivered" : "Partial delivery received"}: ${fresh.orderNumber}`,
      message: result.fullyDelivered
        ? `${fresh.orderNumber} for ${result.projectName || "your project"} has been fully delivered (ETB ${toNumber(fresh.totalETB).toLocaleString()}). Please confirm quantities on site.`
        : `Part of ${fresh.orderNumber} for ${result.projectName || "your project"} was received (${fresh.receivedPercent}% of quantities). The remainder is still expected.${notes ? ` Note: ${notes}` : ""}`,
      type: result.fullyDelivered ? "SUCCESS" : "INFO",
      category: "MATERIAL_REQUESTS",
      link: "/procurement/purchase-orders",
    });

    return fresh;
  },

  async closePurchaseOrder(id, officerId, payload = {}) {
    const current = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!current) fail(404, "Purchase order not found");
    if (!["DELIVERED", "ISSUED", "PARTIALLY_DELIVERED"].includes(current.status)) {
      fail(400, `Purchase order is ${current.status.toLowerCase().replace(/_/g, " ")} and cannot be closed yet`);
    }
    const notes = text(payload.notes, 500);
    await prisma.$transaction(async (tx) => {
      await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "CLOSED",
          closedById: officerId,
          closedAt: new Date(),
          history: [
            ...asArray(current.history),
            { decision: "CLOSED", notes: notes || null, at: new Date().toISOString(), by: officerId },
          ],
        },
      });
      await writeAudit(tx, officerId, "PURCHASE_ORDER_CLOSED", id, { orderNumber: current.orderNumber, notes: notes || null });
    });
    return findPO(id);
  },

  async cancelPurchaseOrder(id, officerId, payload = {}) {
    const reason = text(payload.reason, 500);
    if (reason.length < 3) fail(400, "Enter a reason for cancelling this purchase order");
    const current = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        project: { select: { projectName: true, projectManagerId: true } },
        materialRequest: { select: { requestedById: true } },
        equipmentRequest: { select: { requestedById: true } },
      },
    });
    if (!current) fail(404, "Purchase order not found");
    const cancellable =
      ["DRAFT", "PENDING_GM_APPROVAL"].includes(current.status) ||
      (current.status === "ISSUED" && current.kind === "MATERIAL_PO");
    if (!cancellable) {
      fail(400, "This purchase order can no longer be cancelled from here. Equipment already mobilized must be returned through the equipment flow.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "CANCELLED",
          history: [
            ...asArray(current.history),
            { decision: "CANCELLED", reason, at: new Date().toISOString(), by: officerId },
          ],
        },
      });
      await writeAudit(tx, officerId, "PURCHASE_ORDER_CANCELLED", id, {
        orderNumber: current.orderNumber,
        reason,
      });
    });
    await notifyPO(
      { ...partiesFor(current), notifyCreator: true },
      {
        title: `Purchase order cancelled: ${current.orderNumber}`,
        message: `${current.orderNumber} for ${current.project?.projectName || "your project"} was cancelled by Procurement. Reason: ${reason}`,
        type: "WARNING",
        category: current.kind === "MATERIAL_PO" ? "MATERIAL_REQUESTS" : "EQUIPMENT",
        link: "/procurement/purchase-orders",
      }
    );
    return findPO(id);
  },
};

export const GM_APPROVAL_THRESHOLD = GM_APPROVAL_THRESHOLD_ETB;
