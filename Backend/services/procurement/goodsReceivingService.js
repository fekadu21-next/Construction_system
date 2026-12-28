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
const asArray = (value) => (Array.isArray(value) ? value : []);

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
    console.warn("Goods receiving notification failed:", error.message);
  }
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
  material: { select: { id: true, code: true, name: true, unit: true, currentStock: true } },
};

function partiesForMaterial(row, materialRequest = row.materialRequest) {
  return {
    requestedById: materialRequest?.requestedById,
    projectManagerId: row.project?.projectManagerId,
    projectId: row.project?.id || row.projectId || null,
    location: row.project?.location || null,
    seLink: "/site-engineer/material-tracking",
    pmLink: "/project-manager/materials",
  };
}

async function attachPurchaseOrders(rows) {
  const orderNumbers = [...new Set(rows.map((r) => r.purchaseOrderId).filter(Boolean))];
  if (!orderNumbers.length) return new Map();
  const orders = await prisma.purchaseOrder.findMany({
    where: { orderNumber: { in: orderNumbers } },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      kind: true,
      totalETB: true,
      materialRequestId: true,
      materialRequest: {
        select: {
          id: true,
          requestNumber: true,
          requestedById: true,
          procurementStatus: true,
          status: true,
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      },
      equipmentRequest: {
        select: {
          id: true,
          requestNumber: true,
          requestedById: true,
          status: true,
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });
  return new Map(orders.map((o) => [o.orderNumber, o]));
}

async function attachMaterialRequests(rows) {
  const ids = [...new Set(rows.map((r) => r.materialRequestId).filter(Boolean))];
  if (!ids.length) return new Map();
  const requests = await prisma.materialRequest.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      requestNumber: true,
      requestedById: true,
      procurementStatus: true,
      status: true,
      requestedBy: { select: { id: true, fullName: true, email: true } },
      reviewedBy: { select: { id: true, fullName: true, email: true } },
    },
  });
  return new Map(requests.map((r) => [r.id, r]));
}

function enrichDelivery(row, poByNumber, reqById = new Map()) {
  const accepted = toNumber(row.acceptedQuantity);
  const damaged = toNumber(row.damagedQuantity);
  const missing = toNumber(row.missingQuantity);
  const confirmed = round2(accepted + damaged + missing);
  const ordered = toNumber(row.orderedQuantity);
  const po = row.purchaseOrderId ? poByNumber.get(row.purchaseOrderId) || null : null;
  const isOpen = !["DELIVERED", "CANCELLED"].includes(row.deliveryStatus);
  const isOverdue = Boolean(isOpen && row.expectedDeliveryDate && new Date(row.expectedDeliveryDate) < new Date());
  return {
    ...row,
    orderedQuantity: ordered,
    receivedQuantity: toNumber(row.receivedQuantity),
    acceptedQuantity: accepted,
    rejectedQuantity: toNumber(row.rejectedQuantity),
    damagedQuantity: damaged,
    missingQuantity: missing,
    confirmedQuantity: confirmed,
    remainingQuantity: round2(Math.max(0, ordered - confirmed)),
    hasDiscrepancy: damaged > 0 || missing > 0 || toNumber(row.rejectedQuantity) > 0,
    isOverdue,
    material: row.material
      ? { ...row.material, currentStock: toNumber(row.material.currentStock) }
      : null,
    materialRequest: (row.materialRequestId ? reqById.get(row.materialRequestId) : null) || po?.materialRequest || null,
    purchaseOrder: po ? { ...po, totalETB: toNumber(po.totalETB) } : null,
  };
}

const ARRIVAL_STATUSES = ["ORDERED", "PENDING", "SCHEDULED"];
const REAL_DELIVERY_SCOPE = {
  OR: [{ purchaseOrderId: { not: null } }, { materialRequestId: { not: null } }],
};

export const goodsReceivingService = {
  async listMaterialDeliveries({ queue = "all", status, projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
    const queueKey = String(queue || "all").toLowerCase();
    const andConditions = [REAL_DELIVERY_SCOPE];
    const where = { project: { archivedAt: null } };

    if (queueKey === "delivered") {
      where.deliveryStatus = { in: ["DELIVERED", "PARTIAL", "PARTIALLY_RECEIVED"] };
      where.receivedQuantity = { gt: 0 };
    } else if (queueKey === "awaiting-arrival") where.deliveryStatus = { in: ARRIVAL_STATUSES };
    else if (queueKey === "in-transit") where.deliveryStatus = "IN_TRANSIT";
    else if (queueKey === "overdue") {
      where.deliveryStatus = { in: [...ARRIVAL_STATUSES, "IN_TRANSIT", "PARTIAL", "PARTIALLY_RECEIVED"] };
      where.expectedDeliveryDate = { lt: new Date() };
    } else if (queueKey === "partial") where.deliveryStatus = { in: ["PARTIAL", "PARTIALLY_RECEIVED"] };
    else if (queueKey === "completed") where.deliveryStatus = "DELIVERED";
    else if (queueKey === "discrepancies") {
      andConditions.push({
        OR: [{ damagedQuantity: { gt: 0 } }, { missingQuantity: { gt: 0 } }, { rejectedQuantity: { gt: 0 } }],
      });
    }

    if (status && status !== "ALL") where.deliveryStatus = status;
    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      andConditions.push({
        OR: [
          { deliveryNumber: { contains: term, mode: "insensitive" } },
          { materialName: { contains: term, mode: "insensitive" } },
          { supplierName: { contains: term, mode: "insensitive" } },
          { purchaseOrderId: { contains: term, mode: "insensitive" } },
          { project: { projectName: { contains: term, mode: "insensitive" } } },
          { project: { projectCode: { contains: term, mode: "insensitive" } } },
        ],
      });
    }
    where.AND = andConditions;

    const statsProjectFilter = projectId && projectId !== "ALL" ? { projectId } : {};
    const baseWhere = { ...statsProjectFilter, project: { archivedAt: null }, ...REAL_DELIVERY_SCOPE };
    const countBy = (extra) => prisma.materialDelivery.count({ where: { ...baseWhere, ...extra } });

    const [rows, total, awaitingArrival, inTransit, overdue, partial, completed, discrepancies, projects] = await Promise.all([
      prisma.materialDelivery.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ expectedDeliveryDate: "asc" }, { createdAt: "desc" }],
        include: MATERIAL_INCLUDE,
      }),
      prisma.materialDelivery.count({ where }),
      countBy({ deliveryStatus: { in: ARRIVAL_STATUSES } }),
      countBy({ deliveryStatus: "IN_TRANSIT" }),
      countBy({
        deliveryStatus: { in: [...ARRIVAL_STATUSES, "IN_TRANSIT", "PARTIAL", "PARTIALLY_RECEIVED"] },
        expectedDeliveryDate: { lt: new Date() },
      }),
      countBy({ deliveryStatus: { in: ["PARTIAL", "PARTIALLY_RECEIVED"] }, receivedQuantity: { gt: 0 } }),
      countBy({ deliveryStatus: "DELIVERED", receivedQuantity: { gt: 0 } }),
      prisma.materialDelivery.count({
        where: {
          ...statsProjectFilter,
          project: { archivedAt: null },
          AND: [
            REAL_DELIVERY_SCOPE,
            { OR: [{ damagedQuantity: { gt: 0 } }, { missingQuantity: { gt: 0 } }, { rejectedQuantity: { gt: 0 } }] },
          ],
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null, materialDeliveries: { some: REAL_DELIVERY_SCOPE } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const [poByNumber, reqById] = await Promise.all([attachPurchaseOrders(rows), attachMaterialRequests(rows)]);
    return {
      deliveries: rows.map((row) => enrichDelivery(row, poByNumber, reqById)),
      projects,
      stats: { awaitingArrival, inTransit, overdue, partial, completed, discrepancies, total },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async getMaterialDelivery(id) {
    const row = await prisma.materialDelivery.findUnique({ where: { id }, include: MATERIAL_INCLUDE });
    if (!row) fail(404, "Delivery not found");
    const [poByNumber, reqById] = await Promise.all([attachPurchaseOrders([row]), attachMaterialRequests([row])]);
    return enrichDelivery(row, poByNumber, reqById);
  },

  async markInTransit(id, officerId, payload = {}) {
    const carrier = text(payload.carrier, 120);
    const trackingNumber = text(payload.trackingNumber, 80);
    const notes = text(payload.notes, 500);
    if (!carrier && !trackingNumber) fail(400, "Enter the carrier or tracking number for this shipment");

    const current = await prisma.materialDelivery.findUnique({
      where: { id },
      include: MATERIAL_INCLUDE,
    });
    if (!current) fail(404, "Delivery not found");
    const reqById = await attachMaterialRequests([current]);
    const partyRequest = current.materialRequestId ? reqById.get(current.materialRequestId) || null : null;
    if (![...ARRIVAL_STATUSES, "IN_TRANSIT"].includes(current.deliveryStatus)) {
      fail(400, `Delivery is ${current.deliveryStatus.toLowerCase().replace(/_/g, " ")} and cannot be marked in transit`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.materialDelivery.update({
        where: { id },
        data: {
          deliveryStatus: "IN_TRANSIT",
          carrier: carrier || current.carrier,
          trackingNumber: trackingNumber || current.trackingNumber,
          notes: [current.notes, notes ? `In transit: ${notes}` : null].filter(Boolean).join(" | ") || null,
        },
      });
      await writeAudit(tx, officerId, "DELIVERY_IN_TRANSIT", "MaterialDelivery", id, {
        deliveryNumber: current.deliveryNumber,
        carrier: carrier || current.carrier,
        trackingNumber: trackingNumber || current.trackingNumber,
      });
      return row;
    });

    await notifyParties(partiesForMaterial(current, partyRequest), {
      title: `Shipment in transit: ${current.deliveryNumber}`,
      message: `${current.materialName} (${current.orderedQuantity} ${current.unit}) for ${current.project?.projectName || "your project"} is on its way${carrier ? ` via ${carrier}` : ""}${trackingNumber ? ` (tracking ${trackingNumber})` : ""}. Expected ${current.expectedDeliveryDate ? new Date(current.expectedDeliveryDate).toLocaleDateString() : "soon"}. PO: ${current.purchaseOrderId || "—"}.`,
      type: "INFO",
      category: "MATERIAL_REQUESTS",
    });

    return this.getMaterialDelivery(updated.id);
  },

  async inspectDelivery(id, officerId, payload = {}) {
    const received = toNumber(payload.receivedQuantity);
    const damaged = toNumber(payload.damagedQuantity);
    const missing = toNumber(payload.missingQuantity);
    const condition = text(payload.receivedCondition, 60) || "Good";
    const waybillRef = text(payload.waybillRef, 80);
    const binLocation = text(payload.binLocation, 120);
    const discrepancyReason = text(payload.discrepancyReason, 300);
    const notes = text(payload.notes, 500);

    if (received <= 0) fail(400, "Received quantity for this delivery batch must be greater than zero");
    if (damaged < 0 || missing < 0) fail(400, "Damaged and missing quantities cannot be negative");
    if (damaged + missing > received) fail(400, "Damaged plus missing quantity cannot exceed the received quantity");

    const officer = await prisma.user.findUnique({ where: { id: officerId }, select: { fullName: true } });
    const usable = round2(received - damaged - missing);

    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.materialDelivery.findUnique({
        where: { id },
        include: {
          project: { select: { projectName: true, projectManagerId: true } },
        },
      });
      if (!locked) fail(404, "Delivery not found");
      const materialRequest = locked.materialRequestId
        ? await tx.materialRequest.findUnique({
            where: { id: locked.materialRequestId },
            select: { id: true, requestNumber: true, requestedById: true, status: true },
          })
        : null;

      const ordered = toNumber(locked.orderedQuantity);
      const prevAccepted = toNumber(locked.acceptedQuantity);
      const prevDamaged = toNumber(locked.damagedQuantity);
      const prevMissing = toNumber(locked.missingQuantity);
      const prevConfirmed = round2(prevAccepted + prevDamaged + prevMissing);
      const remaining = round2(Math.max(0, ordered - prevConfirmed));

      if (remaining <= 0) {
        fail(400, "This delivery has already been fully confirmed at the gate. The Site Engineer confirmation matches the ordered quantity.");
      }
      if (received > remaining) {
        fail(400, `Received quantity cannot exceed the remaining ordered quantity (${remaining} ${locked.unit})`);
      }

      const newAccepted = round2(prevAccepted + usable);
      const newDamaged = round2(prevDamaged + damaged);
      const newMissing = round2(prevMissing + missing);
      const newConfirmed = round2(newAccepted + newDamaged + newMissing);
      const fullyConfirmed = newConfirmed >= ordered - 0.001;
      const hasDiscrepancy = damaged + missing > 0;

      // Post accepted quantity to warehouse stock (covers both GRN-first and PO-receive-first paths without double counting)
      let stockPosted = 0;
      if (newAccepted > 0) {
        const posted = await tx.stockMovement.findMany({
          where: {
            materialId: locked.materialId,
            projectId: locked.projectId,
            movementType: "RECEIPT",
            reference: locked.deliveryNumber,
          },
          select: { quantity: true },
        });
        const alreadyPosted = round2(posted.reduce((sum, m) => sum + toNumber(m.quantity), 0));
        stockPosted = round2(Math.max(0, newAccepted - alreadyPosted));
        if (stockPosted > 0) {
          const material = await tx.material.findUnique({ where: { id: locked.materialId } });
          if (material) {
            await tx.material.update({
              where: { id: material.id },
              data: { currentStock: round2(toNumber(material.currentStock) + stockPosted) },
            });
          }
          await tx.stockMovement.create({
            data: {
              materialId: locked.materialId,
              projectId: locked.projectId,
              movementType: "RECEIPT",
              quantity: stockPosted,
              reference: locked.deliveryNumber,
              notes: `GRN receipt by Procurement${waybillRef ? ` (waybill ${waybillRef})` : ""} for delivery ${locked.deliveryNumber}${binLocation ? ` — bin: ${binLocation}` : ""}`,
              createdById: officerId,
            },
          });
        }
      }

      const updated = await tx.materialDelivery.update({
        where: { id },
        data: {
          receivedQuantity: newConfirmed,
          acceptedQuantity: newAccepted,
          damagedQuantity: newDamaged,
          missingQuantity: newMissing,
          rejectedQuantity: round2(toNumber(locked.rejectedQuantity) + damaged + missing),
          deliveryStatus: fullyConfirmed ? "DELIVERED" : "PARTIAL",
          inspectionStatus: "CONFIRMED",
          inspectedById: officerId,
          inspectedAt: new Date(),
          inspectionNotes: notes || (waybillRef ? `Waybill ${waybillRef}` : null),
          receivedById: officerId,
          receivedByName: officer?.fullName || null,
          receivedCondition: condition,
          actualDeliveryDate: locked.actualDeliveryDate || new Date(),
          discrepancyReason: hasDiscrepancy
            ? discrepancyReason || "Quantity discrepancy recorded at GRN inspection"
            : locked.discrepancyReason || null,
          notes: [locked.notes, waybillRef ? `Waybill ${waybillRef}` : null, binLocation ? `Bin: ${binLocation}` : null]
            .filter(Boolean)
            .join(" | ") || null,
        },
      });

      // Sync linked purchase order line + status (accepted quantities drive commitment fulfilment)
      let purchaseOrder = null;
      if (locked.purchaseOrderId) {
        purchaseOrder = await tx.purchaseOrder.findUnique({
          where: { orderNumber: locked.purchaseOrderId },
          include: { lines: { include: { purchaseOrder: { select: { id: true } } } } },
        });
        if (purchaseOrder && !["CLOSED", "CANCELLED"].includes(purchaseOrder.status)) {
          for (const line of purchaseOrder.lines) {
            if (!line.materialRequestItemId) continue;
            const item = await tx.materialRequestItem.findUnique({
              where: { id: line.materialRequestItemId },
              select: { materialId: true },
            });
            if (item?.materialId === locked.materialId) {
              await tx.purchaseOrderLine.update({
                where: { id: line.id },
                data: { receivedQuantity: newAccepted },
              });
            }
          }
          const refreshedLines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: purchaseOrder.id } });
          const poFully = refreshedLines.every((l) => toNumber(l.receivedQuantity) >= toNumber(l.quantity));
          const poAny = refreshedLines.some((l) => toNumber(l.receivedQuantity) > 0);
          await tx.purchaseOrder.update({
            where: { id: purchaseOrder.id },
            data: {
              status: poFully ? "DELIVERED" : poAny ? "PARTIALLY_DELIVERED" : "ISSUED",
              ...(poFully ? { receivedAt: purchaseOrder.receivedAt || new Date() } : {}),
              history: [
                ...asArray(purchaseOrder.history),
                {
                  decision: "GRN_RECORDED",
                  deliveryNumber: locked.deliveryNumber,
                  receivedQuantity: received,
                  usableQuantity: usable,
                  notes: notes || null,
                  at: new Date().toISOString(),
                  by: officerId,
                },
              ],
            },
          });
        }
      }

      // Sync material request progress when every linked delivery is fully confirmed
      if (locked.materialRequestId && materialRequest?.status !== "FULFILLED") {
        const siblings = await tx.materialDelivery.findMany({
          where: { materialRequestId: locked.materialRequestId },
          select: { orderedQuantity: true, acceptedQuantity: true, damagedQuantity: true, missingQuantity: true },
        });
        const requestFullyConfirmed = siblings.every(
          (s) => round2(toNumber(s.acceptedQuantity) + toNumber(s.damagedQuantity) + toNumber(s.missingQuantity)) >= toNumber(s.orderedQuantity) - 0.001
        );
        if (requestFullyConfirmed) {
          const requestRow = await tx.materialRequest.findUnique({ where: { id: locked.materialRequestId } });
          if (requestRow) {
            const history = asArray(requestRow.approvalHistory);
            if (!history.some((h) => h.decision === "PROCUREMENT_DELIVERED")) {
              await tx.materialRequest.update({
                where: { id: requestRow.id },
                data: {
                  procurementStatus: "DELIVERED",
                  approvalHistory: [
                    ...history,
                    { decision: "PROCUREMENT_DELIVERED", purchaseOrderRef: locked.purchaseOrderId || null, at: new Date().toISOString(), by: officerId },
                  ],
                },
              });
            }
          }
        }
      }

      await writeAudit(tx, officerId, "DELIVERY_GRN_RECORDED", "MaterialDelivery", id, {
        deliveryNumber: locked.deliveryNumber,
        receivedQuantity: received,
        usableQuantity: usable,
        damagedQuantity: damaged,
        missingQuantity: missing,
        stockPosted,
        waybillRef: waybillRef || null,
        fullyConfirmed,
      });

      return { updated, locked, materialRequest, usable, stockPosted, fullyConfirmed, hasDiscrepancy, newAccepted };
    });

    await notifyParties(partiesForMaterial(result.locked, result.materialRequest), {
      title: `Goods received (GRN): ${result.locked.deliveryNumber}`,
      message: `Procurement inspected ${result.locked.deliveryNumber} (${result.locked.materialName}) for ${result.locked.project?.projectName || "your project"}: ${result.usable} ${result.locked.unit} accepted into warehouse stock (total accepted ${result.newAccepted} of ${result.locked.orderedQuantity})${result.hasDiscrepancy ? ` — discrepancy: ${damaged} damaged, ${missing} missing. Please follow up with the supplier.` : ""}${result.fullyConfirmed ? ". This delivery is now complete." : "."} PO: ${result.locked.purchaseOrderId || "—"}.`,
      type: result.hasDiscrepancy ? "WARNING" : "SUCCESS",
      category: "MATERIAL_REQUESTS",
    });

    return this.getMaterialDelivery(id);
  },

  async listEquipmentReceipts({ queue = "awaiting", ownership, projectId, search, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
    const queueKey = String(queue || "awaiting").toLowerCase();

    const REAL_EQUIPMENT_SCOPE = { OR: [{ purchaseOrders: { some: {} } }, { requests: { some: {} } }] };
    const andEq = [REAL_EQUIPMENT_SCOPE];
    const where = { status: { in: ["ON_SITE", "ASSIGNED"] }, projectId: { not: null } };
    if (queueKey === "awaiting") where.initialCondition = null;
    else if (queueKey === "received") where.initialCondition = { not: null };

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

    const eqStatsFilter = projectId && projectId !== "ALL" ? { projectId } : {};
    const base = { status: { in: ["ON_SITE", "ASSIGNED"] }, projectId: { not: null }, ...REAL_EQUIPMENT_SCOPE, ...eqStatsFilter };
    const include = {
      project: {
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          projectManagerId: true,
          projectManager: { select: { id: true, fullName: true, email: true } },
        },
      },
      supplier: { select: { id: true, name: true, code: true } },
      purchaseOrders: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, orderNumber: true, kind: true, status: true, totalETB: true, periodStartDate: true, periodEndDate: true },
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
    };

    const [rows, total, awaiting, received, rentedOnSite, companyOnSite, rentedReceived, companyReceived, projects] = await Promise.all([
      prisma.equipment.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ arrivalDate: "desc" }, { createdAt: "desc" }],
        include,
      }),
      prisma.equipment.count({ where }),
      prisma.equipment.count({ where: { ...base, initialCondition: null } }),
      prisma.equipment.count({ where: { ...base, initialCondition: { not: null } } }),
      prisma.equipment.count({ where: { ...base, ownership: "RENTED" } }),
      prisma.equipment.count({ where: { ...base, ownership: "COMPANY_OWNED" } }),
      prisma.equipment.count({ where: { ...base, ownership: "RENTED", initialCondition: { not: null } } }),
      prisma.equipment.count({ where: { ...base, ownership: "COMPANY_OWNED", initialCondition: { not: null } } }),
      prisma.project.findMany({
        where: { archivedAt: null, equipments: { some: { status: { in: ["ON_SITE", "ASSIGNED"] } } } },
        select: { id: true, projectName: true, projectCode: true },
        orderBy: { projectName: "asc" },
      }),
    ]);

    const receipts = rows.map((unit) => {
      const po = unit.purchaseOrders?.[0] || null;
      const request = unit.requests?.[0] || null;
      return {
        ...unit,
        rentalRateDailyETB: toNumber(unit.rentalRateDailyETB),
        internalCostPerDayETB: toNumber(unit.internalCostPerDayETB),
        currentHourMeter: unit.currentHourMeter === null ? null : toNumber(unit.currentHourMeter),
        receiptStatus: unit.initialCondition ? "RECEIVED" : "AWAITING_CHECK",
        purchaseOrder: po ? { ...po, totalETB: toNumber(po.totalETB) } : null,
        equipmentRequest: request,
        purchaseOrders: undefined,
        requests: undefined,
      };
    });

    return {
      receipts,
      projects,
      stats: { awaiting, received, rentedOnSite, companyOnSite, rentedReceived, companyReceived, total },
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
    };
  },

  async confirmEquipmentReceipt(id, officerId, payload = {}) {
    const validConditions = ["EXCELLENT", "GOOD", "FAIR", "POOR", "NEEDS_REPAIR", "DAMAGED"];
    const condition = text(payload.condition).toUpperCase();
    if (!validConditions.includes(condition)) fail(400, "Select the arrival condition of the equipment");
    const hourMeter =
      payload.hourMeter !== undefined && payload.hourMeter !== "" && payload.hourMeter !== null
        ? toNumber(payload.hourMeter)
        : null;
    if (hourMeter !== null && hourMeter < 0) fail(400, "Starting hour meter cannot be negative");
    const operatorName = text(payload.operatorName, 120) || null;
    const serialOrPlate = text(payload.serialOrPlate, 80) || null;
    const fuelNote = text(payload.fuelLevel, 120);
    const notes = text(payload.notes, 500);

    const current = await prisma.equipment.findUnique({
      where: { id },
      include: {
        project: { select: { projectName: true, projectManagerId: true } },
        purchaseOrders: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, orderNumber: true, kind: true, status: true },
        },
        requests: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, requestNumber: true, requestedById: true },
        },
      },
    });
    if (!current) fail(404, "Equipment unit not found");
    if (!["ON_SITE", "ASSIGNED"].includes(current.status)) {
      fail(400, `Equipment is ${current.status.toLowerCase().replace(/_/g, " ")} and cannot be received at the gate`);
    }

    const edinNumber = `EDIN-${new Date().getFullYear()}-${current.code}`;
    const now = new Date();
    const isRented = current.ownership === "RENTED";

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.equipment.update({
        where: { id },
        data: {
          initialCondition: condition,
          condition,
          ...(hourMeter !== null ? { currentHourMeter: hourMeter } : {}),
          ...(operatorName ? { operatorName } : {}),
          ...(serialOrPlate ? { serialOrPlate } : {}),
          arrivalDate: current.arrivalDate || now,
          status: "ON_SITE",
          ...(isRented && !current.rentalStartDate ? { rentalStartDate: now } : {}),
          notes: [
            current.notes,
            `[${edinNumber}] Gate receipt verified ${now.toISOString()}: condition ${condition}${hourMeter !== null ? `, hour meter ${hourMeter}` : ""}${operatorName ? `, operator ${operatorName}` : ""}${fuelNote ? `, fuel: ${fuelNote}` : ""}${notes ? ` — ${notes}` : ""}`,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      });
      await writeAudit(tx, officerId, "EQUIPMENT_RECEIPT_CONFIRMED", "Equipment", id, {
        edinNumber,
        code: current.code,
        ownership: current.ownership,
        condition,
        hourMeter,
        operatorName,
        purchaseOrderNumber: current.purchaseOrders?.[0]?.orderNumber || null,
      });

      // Track the delivery on the linked equipment request so the Site Engineer
      // can confirm receipt and the Project Manager sees delivery status.
      const linkedRequestId = current.requests?.[0]?.id || null;
      if (linkedRequestId) {
        const linked = await tx.equipmentRequest.findUnique({ where: { id: linkedRequestId } });
        if (linked && !["CANCELLED", "REJECTED", "RETURNED", "IN_USE", "CONFIRMED"].includes(linked.status)) {
          const deliveredQty =
            Number(linked.approvedQuantity) > 0 ? Number(linked.approvedQuantity) : Number(linked.quantity) || 1;
          const history = Array.isArray(linked.approvalHistory) ? linked.approvalHistory : [];
          await tx.equipmentRequest.update({
            where: { id: linked.id },
            data: {
              status: "DELIVERED",
              allocatedEquipmentId: id,
              deliveredQuantity: Math.min(deliveredQty, Math.max(deliveredQty, Number(linked.deliveredQuantity) || deliveredQty)),
              deliveryDate: now,
              rentalRate:
                current.ownership === "RENTED"
                  ? current.rentalRateDailyETB ?? linked.rentalRate ?? null
                  : linked.rentalRate ?? null,
              rentalRateUnit: current.hourlyRate && current.ownership === "RENTED" ? "HOUR" : linked.rentalRateUnit || "DAY",
              rentalStartDate: linked.rentalStartDate || current.rentalStartDate || now,
              rentalEndDate: linked.rentalEndDate || current.rentalEndDate || null,
              approvalHistory: [
                ...history,
                {
                  decision: "DELIVERED",
                  equipmentId: id,
                  equipmentCode: current.code,
                  equipmentName: current.name,
                  ownership: current.ownership,
                  condition,
                  edinNumber,
                  deliveryDate: now.toISOString(),
                  at: now.toISOString(),
                  by: officerId,
                },
              ],
            },
          });
        }
      }
      return row;
    });

    await notifyParties(
      {
        requestedById: current.requests?.[0]?.requestedById,
        projectManagerId: current.project?.projectManagerId,
        projectId: current.projectId || current.project?.id || null,
        location: current.project?.location || null,
        ownership: current.ownership || null,
        checkpoint: "deliveryReceivedOrPartiallyReceived",
        seLink: "/site-engineer/equipment",
        pmLink: "/project-manager/equipment",
      },
      {
        title: `Equipment received on site: ${current.code}`,
        message: `${current.code} (${current.name}, ${isRented ? "rented" : "company-owned"}) passed gate inspection (${edinNumber}) at ${current.project?.projectName || "site"}: condition ${condition.toLowerCase()}${hourMeter !== null ? `, starting hour meter ${hourMeter}` : ""}${operatorName ? `, operator ${operatorName}` : ""}${isRented ? ". Rental clock/record starts from arrival." : "."} PO: ${current.purchaseOrders?.[0]?.orderNumber || "—"}.`,
        type: condition === "DAMAGED" || condition === "NEEDS_REPAIR" ? "WARNING" : "SUCCESS",
        category: "EQUIPMENT",
      }
    );

    return { equipment: updated, edinNumber };
  },
};
