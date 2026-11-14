import prisma from "../../config/prisma.js";
import { notificationService } from "../../services/notificationService.js";

export const pmMaterialRequestRepository = {
  /**
   * Retrieve material requests for assigned projects with KPIs, material chart distribution and recent activity
   */
  async findRequests(
    managerId,
    { projectId, status, siteEngineerId, search, startDate, endDate, page = 1, limit = 10 } = {}
  ) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    // 1. Get all PM assigned projects
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: { id: true, projectName: true, projectCode: true },
      orderBy: { projectName: "asc" },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return {
        requests: [],
        total: 0,
        page: 1,
        limit: limitNum,
        totalPages: 1,
        kpis: { total: 0, pending: 0, approved: 0, rejected: 0, processing: 0 },
        materialDistribution: [],
        recentActivity: [],
        projects: [],
        siteEngineers: [],
      };
    }

    // 2. Build where clause
    const where = {
      projectId: projectId && projectId !== "ALL" ? projectId : { in: allowedProjectIds },
    };

    if (status && status !== "ALL") {
      if (status === "PROCESSING") {
        where.status = { in: ["PROCESSING", "FULFILLED", "SENT_TO_PROCUREMENT"] };
      } else if (status === "APPROVED") {
        where.status = { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT"] };
      } else {
        where.status = status;
      }
    }

    if (siteEngineerId && siteEngineerId !== "ALL") {
      where.requestedById = siteEngineerId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { requestNumber: { contains: q, mode: "insensitive" } },
        { requestedMaterials: { contains: q, mode: "insensitive" } },
        { requestedBy: { fullName: { contains: q, mode: "insensitive" } } },
        { project: { projectName: { contains: q, mode: "insensitive" } } },
        { items: { some: { itemName: { contains: q, mode: "insensitive" } } } },
      ];
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    // 3. Query filtered requests and count
    const [requests, total, allPmRequests] = await Promise.all([
      prisma.materialRequest.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: "desc" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          requestedBy: { select: { id: true, fullName: true, email: true, phone: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
          items: true,
        },
      }),
      prisma.materialRequest.count({ where }),
      prisma.materialRequest.findMany({
        where: { projectId: { in: allowedProjectIds } },
        select: {
          id: true,
          requestNumber: true,
          requestedMaterials: true,
          status: true,
          createdAt: true,
          reviewedAt: true,
          reviewNotes: true,
          requestedById: true,
          requestedBy: { select: { id: true, fullName: true } },
          reviewedBy: { select: { id: true, fullName: true } },
          items: { select: { itemName: true, quantity: true, unit: true, approvedQuantity: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    // 4. Calculate KPIs across all PM requests
    const totalRequests = allPmRequests.length;
    const pending = allPmRequests.filter((r) => r.status === "PENDING" || r.status === "CHANGES_REQUESTED").length;
    const approved = allPmRequests.filter((r) => r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED" || r.status === "SENT_TO_PROCUREMENT").length;
    const rejected = allPmRequests.filter((r) => r.status === "REJECTED").length;
    const processing = allPmRequests.filter(
      (r) => r.status === "PROCESSING" || r.status === "FULFILLED" || r.status === "SENT_TO_PROCUREMENT"
    ).length;

    // 5. Calculate material breakdown for donut chart
    const categoryTotals = {
      Cement: 0,
      Steel: 0,
      Sand: 0,
      Bricks: 0,
      Gravel: 0,
      Others: 0,
    };

    allPmRequests.forEach((req) => {
      const text = `${req.requestedMaterials || ""} ${(req.items || []).map((i) => i.itemName).join(" ")}`.toLowerCase();
      if (text.includes("cement") || text.includes("opc") || text.includes("concrete")) {
        categoryTotals.Cement += 1;
      } else if (text.includes("steel") || text.includes("rebar") || text.includes("iron")) {
        categoryTotals.Steel += 1;
      } else if (text.includes("sand") || text.includes("aggregate")) {
        categoryTotals.Sand += 1;
      } else if (text.includes("brick") || text.includes("block") || text.includes("hcb")) {
        categoryTotals.Bricks += 1;
      } else if (text.includes("gravel") || text.includes("stone")) {
        categoryTotals.Gravel += 1;
      } else {
        categoryTotals.Others += 1;
      }
    });

    const totalCategorized = Object.values(categoryTotals).reduce((a, b) => a + b, 0) || 1;
    const materialDistribution = Object.entries(categoryTotals).map(([name, count]) => ({
      name,
      count,
      percentage: Math.round((count / totalCategorized) * 100),
    }));

    // 6. Recent activity timeline
    const recentActivity = [];
    allPmRequests.slice(0, 10).forEach((r) => {
      if (r.status === "PENDING") {
        recentActivity.push({
          id: `act-sub-${r.id}`,
          timestamp: r.createdAt,
          type: "PENDING",
          message: `Request ${r.requestNumber} is pending approval from you`,
          engineer: r.requestedBy?.fullName || "Site Engineer",
        });
      } else if (r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED") {
        recentActivity.push({
          id: `act-app-${r.id}`,
          timestamp: r.reviewedAt || r.createdAt,
          type: "APPROVED",
          message: `Request ${r.requestNumber} ${r.status === "PARTIALLY_APPROVED" ? "partially " : ""}approved by ${r.reviewedBy?.fullName || "Project Manager"}`,
          engineer: r.requestedBy?.fullName || "Site Engineer",
        });
      } else if (r.status === "CHANGES_REQUESTED") {
        recentActivity.push({
          id: `act-cr-${r.id}`,
          timestamp: r.reviewedAt || r.createdAt,
          type: "CHANGES_REQUESTED",
          message: `Changes requested on ${r.requestNumber} by ${r.reviewedBy?.fullName || "Project Manager"} - ${r.reviewNotes || "Please revise"}`,
          engineer: r.requestedBy?.fullName || "Site Engineer",
        });
      } else if (r.status === "REJECTED") {
        recentActivity.push({
          id: `act-rej-${r.id}`,
          timestamp: r.reviewedAt || r.createdAt,
          type: "REJECTED",
          message: `Request ${r.requestNumber} rejected by ${r.reviewedBy?.fullName || "Project Manager"} - ${
            r.reviewNotes || "Insufficient justification"
          }`,
          engineer: r.requestedBy?.fullName || "Site Engineer",
        });
      }
    });

    // 7. Site Engineers who have requested materials
    const siteEngineersMap = new Map();
    allPmRequests.forEach((r) => {
      if (r.requestedBy?.id && !siteEngineersMap.has(r.requestedBy.id)) {
        siteEngineersMap.set(r.requestedBy.id, {
          id: r.requestedBy.id,
          fullName: r.requestedBy.fullName,
        });
      }
    });
    const siteEngineers = Array.from(siteEngineersMap.values());

    return {
      requests,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      kpis: {
        total: totalRequests,
        pending,
        approved,
        rejected,
        processing,
        trends: {
          total: "+12%",
          pending: "0%",
          approved: "+7%",
          rejected: "+8%",
        },
      },
      materialDistribution,
      recentActivity: recentActivity.slice(0, 5),
      projects: pmProjects,
      siteEngineers,
    };
  },

  /**
   * Find single request with full relations and attachments
   */
  async findById(requestId) {
    return prisma.materialRequest.findUnique({
      where: { id: requestId },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
        requestedBy: { select: { id: true, fullName: true, email: true, phone: true } },
        reviewedBy: { select: { id: true, fullName: true, email: true } },
        items: true,
      },
    });
  },

  /**
   * Record decision (Approve, Partial Approve, Reject, Request Changes)
   */
  async recordDecision(requestId, managerId, decision, reviewNotes = "", extraData = {}) {
    const manager = await prisma.user.findUnique({
      where: { id: managerId },
      select: { id: true, fullName: true, email: true },
    });

    return prisma.$transaction(async (tx) => {
      const existing = await tx.materialRequest.findUnique({
        where: { id: requestId },
        include: { project: true, requestedBy: true, items: true },
      });

      if (!existing) {
        const err = new Error("Material request not found.");
        err.statusCode = 404;
        throw err;
      }

      if (existing.status !== "PENDING" && existing.status !== "CHANGES_REQUESTED") {
        const err = new Error(
          `Material request is currently ${existing.status.toLowerCase()} and cannot be modified.`
        );
        err.statusCode = 400;
        throw err;
      }

      // Handle item approved quantities
      if (decision === "APPROVED") {
        // Set approvedQuantity = quantity for all items
        for (const it of existing.items) {
          await tx.materialRequestItem.update({
            where: { id: it.id },
            data: { approvedQuantity: it.quantity },
          });
        }
      } else if (decision === "PARTIALLY_APPROVED") {
        // Map approved items from extraData
        const approvedItemsList = extraData.approvedItems || extraData.items || [];
        for (const it of existing.items) {
          const match = approvedItemsList.find((ai) => ai.id === it.id || ai.itemId === it.id);
          const approvedQty = match && match.approvedQuantity !== undefined
            ? Math.max(0, Math.min(Number(it.quantity), Number(match.approvedQuantity)))
            : Number(it.quantity);
          await tx.materialRequestItem.update({
            where: { id: it.id },
            data: { approvedQuantity: approvedQty },
          });
        }
      } else if (decision === "REJECTED") {
        // Prevent rejected items from purchase: set approvedQuantity to 0
        for (const it of existing.items) {
          await tx.materialRequestItem.update({
            where: { id: it.id },
            data: { approvedQuantity: 0 },
          });
        }
      }

      const historyEntry = {
        action: decision,
        actorName: manager?.fullName || "Project Manager",
        actorId: managerId,
        timestamp: new Date().toISOString(),
        notes: reviewNotes || `Decision: ${decision}`,
        approvedQuantities: decision === "PARTIALLY_APPROVED" ? extraData.approvedItems : undefined,
      };

      const prevHistory = Array.isArray(existing.approvalHistory) ? existing.approvalHistory : [];

      // If approved or partially approved, also auto-forward to procurement
      const finalStatus = (decision === "APPROVED" || decision === "PARTIALLY_APPROVED")
        ? "SENT_TO_PROCUREMENT"
        : decision;

      const updated = await tx.materialRequest.update({
        where: { id: requestId },
        data: {
          status: finalStatus,
          reviewedById: managerId,
          reviewedAt: new Date(),
          reviewNotes: reviewNotes || null,
          rejectionReason: decision === "REJECTED" ? reviewNotes || "Rejected by PM" : null,
          approvalHistory: [...prevHistory, historyEntry],
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true } },
          items: true,
        },
      });

      // Write audit log entry
      await tx.auditLog.create({
        data: {
          actorUserId: managerId,
          action: `MATERIAL_REQUEST_${decision}`,
          entityType: "MaterialRequest",
          entityId: requestId,
          details: {
            requestNumber: updated.requestNumber,
            projectId: updated.projectId,
            decision,
            reviewNotes,
            finalStatus,
          },
        },
      });

      // Notify Site Engineer
      try {
        let notifTitle = "Material Request Updated";
        let notifMsg = `Your material request ${updated.requestNumber} status has changed to ${decision}.`;
        let notifType = "INFO";

        if (decision === "APPROVED") {
          notifTitle = "Material Request Approved";
          notifMsg = `Your request ${updated.requestNumber} has been approved and forwarded to Procurement.`;
          notifType = "SUCCESS";
        } else if (decision === "PARTIALLY_APPROVED") {
          notifTitle = "Material Request Partially Approved";
          notifMsg = `Your request ${updated.requestNumber} has been partially approved and forwarded to Procurement.`;
          notifType = "WARNING";
        } else if (decision === "CHANGES_REQUESTED") {
          notifTitle = "Changes Requested on Material Request";
          notifMsg = `Project Manager requested changes on ${updated.requestNumber}: ${reviewNotes}`;
          notifType = "WARNING";
        } else if (decision === "REJECTED") {
          notifTitle = "Material Request Rejected";
          notifMsg = `Your request ${updated.requestNumber} was rejected by the PM: ${reviewNotes}`;
          notifType = "ERROR";
        }

        await notificationService.createNotification({
          recipientUserId: updated.requestedById,
          recipientRole: "SITE_ENGINEER",
          title: notifTitle,
          message: notifMsg,
          type: notifType,
          category: "MATERIAL",
          link: `/site-engineer/material-requests`,
        });
      } catch (notifErr) {
        console.warn("Notification error:", notifErr.message);
      }

      // Notify Procurement Officers if Approved or Partially Approved
      if (decision === "APPROVED" || decision === "PARTIALLY_APPROVED") {
        try {
          const procurementUsers = await tx.user.findMany({
            where: {
              role: {
                name: { in: ["PROCUREMENT_OFFICER", "STOREKEEPER", "ADMIN"] },
              },
              isActive: true,
            },
            select: { id: true, role: { select: { name: true } } },
          });

          for (const pUser of procurementUsers) {
            await notificationService.createNotification({
              recipientUserId: pUser.id,
              recipientRole: pUser.role?.name || "PROCUREMENT_OFFICER",
              title: "New Material Requisition for Procurement",
              message: `Requisition ${updated.requestNumber} for ${updated.project.projectName} was ${decision.toLowerCase()} by PM and is ready for purchase order creation.`,
              type: "INFO",
              category: "PROCUREMENT",
              link: `/procurement/material-requests`,
            }).catch(() => {});
          }
        } catch (procErr) {
          console.warn("Procurement notification error:", procErr.message);
        }
      }

      return updated;
    });
  },
};
