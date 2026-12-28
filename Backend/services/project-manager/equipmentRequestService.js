import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value, max = 500) => String(value || "").trim().slice(0, max);
const asHistory = (value) => (Array.isArray(value) ? value : []);

export const pmEquipmentRequestService = {
  async listForManager(managerId, { status = "PENDING_PM" } = {}) {
    const where = { project: { projectManagerId: managerId, archivedAt: null } };
    if (status && status !== "ALL") where.status = status;
    else if (!status) where.status = "PENDING_PM";

    const rows = await prisma.equipmentRequest.findMany({
      where,
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        requestedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        allocatedEquipment: {
          select: { id: true, code: true, name: true, ownership: true, status: true },
        },
      },
    });

    return rows.map((row) => ({
      ...row,
      allocatedCount: asHistory(row.approvalHistory).filter((entry) =>
        ["ALLOCATED", "RENTED"].includes(entry.decision)
      ).length,
    }));
  },

  async review(managerId, requestId, { decision, reviewNotes } = {}) {
    const verdict = text(decision).toUpperCase();
    if (!["APPROVED", "REJECTED"].includes(verdict)) fail(400, "Decision must be APPROVED or REJECTED");
    const notes = text(reviewNotes);

    const request = await prisma.equipmentRequest.findUnique({
      where: { id: requestId },
      include: {
        project: { select: { id: true, projectName: true, projectManagerId: true } },
      },
    });
    if (!request) fail(404, "Equipment request not found");
    if (request.project?.projectManagerId !== managerId) {
      fail(403, "Equipment request does not belong to your project");
    }
    if (request.status !== "PENDING_PM") {
      fail(400, `Request is already ${request.status.toLowerCase().replace(/_/g, " ")}`);
    }
    if (verdict === "REJECTED" && notes.length < 3) {
      fail(400, "Enter a short reason for rejecting the request");
    }

    const approved = verdict === "APPROVED";
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.equipmentRequest.update({
        where: { id: requestId },
        data: {
          status: approved ? "PM_APPROVED" : "REJECTED",
          approvalDecision: verdict,
          reviewedById: managerId,
          reviewedAt: new Date(),
          reviewNotes: notes || null,
          approvalHistory: [
            ...asHistory(request.approvalHistory),
            { decision: verdict, notes: notes || null, at: new Date().toISOString(), by: managerId },
          ],
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: managerId,
          action: approved ? "EQUIPMENT_REQUEST_PM_APPROVED" : "EQUIPMENT_REQUEST_PM_REJECTED",
          entityType: "EquipmentRequest",
          entityId: requestId,
          details: {
            requestNumber: request.requestNumber,
            equipmentName: request.equipmentName,
            quantity: request.quantity,
            reviewNotes: notes || null,
          },
        },
      });

      return next;
    });

    const base = approved
      ? `Project Manager approved equipment request ${request.requestNumber} (${request.quantity} × ${request.equipmentName}) for ${request.project?.projectName || "your project"}. It is now with Procurement for company-owned allocation or rental.`
      : `Project Manager rejected equipment request ${request.requestNumber} (${request.equipmentName}). Reason: ${notes}`;

    const jobs = [];
    if (request.requestedById) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: request.requestedById,
          recipientRole: "SITE_ENGINEER",
          title: `Equipment request ${approved ? "approved" : "rejected"}: ${request.requestNumber}`,
          message: base,
          type: approved ? "SUCCESS" : "WARNING",
          category: "EQUIPMENT",
          link: "/site-engineer/equipment",
          projectId: request.projectId,
          location: request.project?.location || null,
          ownership: request.ownershipPreference === "RENTED" || request.ownershipPreference === "COMPANY_OWNED" ? request.ownershipPreference : null,
          checkpoint: "equipmentRequests",
        })
      );
    }
    if (approved) {
      jobs.push(
        notificationService.createNotification({
          recipientRole: "PROCUREMENT_OFFICER",
          title: `Equipment fulfilment needed: ${request.requestNumber}`,
          message: `${request.requestNumber} for ${request.project?.projectName || "a project"} needs ${request.quantity} × ${request.equipmentName} (${request.ownershipPreference === "ANY" ? "company-owned or rented" : request.ownershipPreference === "RENTED" ? "rental preferred" : "company-owned preferred"}), ${new Date(request.startDate).toLocaleDateString()} – ${new Date(request.endDate).toLocaleDateString()}. Allocate a company-owned unit or arrange a rental in Material & Equipment Requests.`,
          type: "INFO",
          category: "EQUIPMENT",
          link: "/procurement/material-requests",
          projectId: request.projectId,
          location: request.project?.location || null,
          ownership: request.ownershipPreference === "RENTED" || request.ownershipPreference === "COMPANY_OWNED" ? request.ownershipPreference : null,
          checkpoint: "equipmentRequests",
        })
      );
    }
    await Promise.allSettled(jobs);

    return updated;
  },
};
