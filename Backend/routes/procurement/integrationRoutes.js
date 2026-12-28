import express from "express";
import prisma from "../../config/prisma.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER));

/**
 * 1. Read PM-approved material requests with specifications & quantities
 * GET /api/procurement/integration/approved-requests
 */
router.get("/approved-requests", async (req, res, next) => {
  try {
    const { projectId, procurementStatus, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));

    const where = {
      status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING", "FULFILLED"] },
      project: { archivedAt: null },
    };
    if (projectId) where.projectId = projectId;
    if (procurementStatus) where.procurementStatus = procurementStatus;

    const [requests, total] = await Promise.all([
      prisma.materialRequest.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: { reviewedAt: "desc" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
          items: true,
        },
      }),
      prisma.materialRequest.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        requests,
        pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 1b. Read PM-approved MATERIAL & EQUIPMENT items from unified resource requests
 * GET /api/procurement/integration/approved-resource-requests
 */
router.get("/approved-resource-requests", async (req, res, next) => {
  try {
    const { type, projectId } = req.query;
    const rows = await prisma.$queryRaw`
      SELECT
        i.id AS "itemId",
        rr.id AS "requestId",
        rr."requestNumber",
        rr."projectId",
        rr."activityId",
        rr.reason,
        rr.status AS "requestStatus",
        rr."reviewNotes",
        rr."reviewedAt",
        rr."createdAt",
        i.type,
        i."resourceId",
        i."resourceName",
        i.unit,
        i."requestedQuantity",
        i."approvedQuantity",
        i.status AS "itemStatus",
        p."projectName",
        p."projectCode",
        a.title AS "activityTitle",
        req_user."fullName" AS "requestedByName",
        rev_user."fullName" AS "reviewedByName"
      FROM resource_request_items i
      JOIN resource_requests rr ON rr.id = i."resourceRequestId"
      JOIN projects p ON p.id = rr."projectId"
      LEFT JOIN activities a ON a.id = rr."activityId"
      LEFT JOIN users req_user ON req_user.id = rr."requestedById"
      LEFT JOIN users rev_user ON rev_user.id = rr."reviewedById"
      WHERE i.type IN ('MATERIAL', 'EQUIPMENT')
        AND i.status IN ('APPROVED', 'PARTIALLY_APPROVED')
        AND COALESCE(i."approvedQuantity", 0) > 0
        AND p."archivedAt" IS NULL
      ORDER BY rr."reviewedAt" DESC NULLS LAST, rr."createdAt" DESC
      LIMIT 100
    `;

    const filtered = rows
      .filter((r) => (!type || type === "ALL" || r.type === type) && (!projectId || r.projectId === projectId))
      .map((r) => ({
        ...r,
        requestedQuantity: Number(r.requestedQuantity || 0),
        approvedQuantity: Number(r.approvedQuantity || 0),
      }));

    res.json({ success: true, data: filtered });
  } catch (err) {
    next(err);
  }
});

/**
 * 2. Update procurement status, PO reference, supplier, ordered qty, and expected delivery
 * PATCH /api/procurement/integration/requests/:requestId/status
 */
router.patch("/requests/:requestId/status", async (req, res, next) => {
  try {
    const { requestId } = req.params;
    const {
      procurementStatus,
      purchaseOrderRef,
      supplierName,
      orderedQuantity,
      expectedDeliveryDate,
      createExpectedDelivery,
      materialId,
      materialName,
      unit,
    } = req.body;

    const request = await prisma.materialRequest.findUnique({
      where: { id: requestId },
      include: { project: { select: { id: true, projectName: true, siteEngineerId: true } }, items: true },
    });

    if (!request) {
      return res.status(404).json({ success: false, message: "Material request not found." });
    }

    if (!["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING", "FULFILLED"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: "Only PM-approved material requests can be updated by Procurement.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.materialRequest.update({
        where: { id: requestId },
        data: {
          procurementStatus: procurementStatus || request.procurementStatus,
          purchaseOrderRef: purchaseOrderRef !== undefined ? purchaseOrderRef : request.purchaseOrderRef,
          supplierName: supplierName !== undefined ? supplierName : request.supplierName,
          orderedQuantity: orderedQuantity !== undefined ? Number(orderedQuantity) : request.orderedQuantity,
          expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : request.expectedDeliveryDate,
          status:
            procurementStatus === "FULFILLED"
              ? "FULFILLED"
              : procurementStatus === "ORDERED" || procurementStatus === "IN_TRANSIT"
                ? "PROCESSING"
                : request.status,
        },
        include: { items: true },
      });

      let deliveryRecord = null;
      if (createExpectedDelivery && materialId) {
        const delNum = `DEL-${Date.now().toString().slice(-6)}`;
        deliveryRecord = await tx.materialDelivery.create({
          data: {
            deliveryNumber: delNum,
            materialId,
            projectId: request.projectId,
            supplierName: supplierName || request.supplierName || "Procurement Supplier",
            materialName: materialName || request.items?.[0]?.itemName || request.requestedMaterials,
            unit: unit || request.items?.[0]?.unit || "PCS",
            orderedQuantity: Number(orderedQuantity || request.items?.[0]?.approvedQuantity || request.items?.[0]?.quantity || 0),
            purchaseOrderId: purchaseOrderRef || request.purchaseOrderRef || null,
            materialRequestId: request.id,
            expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : new Date(Date.now() + 7 * 86400000),
            deliveryStatus: "ORDERED",
          },
        });
      }

      return { updated, deliveryRecord };
    });

    res.json({
      success: true,
      message: "Procurement status updated successfully",
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
