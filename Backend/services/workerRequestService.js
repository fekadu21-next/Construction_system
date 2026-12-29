import prisma from "../config/prisma.js";
import { notificationService } from "./notificationService.js";

const SYSTEM_USER_ROLES = [
  "GENERAL_MANAGER",
  "PROJECT_MANAGER",
  "HR_MANAGER",
  "SITE_ENGINEER",
  "ACCOUNTANT",
  "PROCUREMENT_OFFICER",
  "SUPERVISOR",
  "SUPERVISER",
];

const ASSIGNABLE_REQUEST_STATUSES = [
  "APPROVED",
  "PARTIALLY_APPROVED",
  "PARTIALLY_FULFILLED",
];

function createError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function generateRequestNumber() {
  const existing = await prisma.workerRequest.findMany({
    select: { requestNumber: true },
  });
  let maxNum = 0;
  for (const r of existing) {
    const m = r.requestNumber?.match(/^WR-(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `WR-${String(maxNum + 1).padStart(3, "0")}`;
}

async function assertSiteEngineerProjectAccess(projectId, userId) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      archivedAt: null,
      OR: [
        { siteEngineerId: userId },
        { staffAssignments: { some: { userId, status: "ACTIVE" } } },
      ],
    },
    select: {
      id: true,
      projectName: true,
      projectCode: true,
      location: true,
      projectManagerId: true,
    },
  });
  if (!project) {
    throw createError("You are not assigned to this project", 403);
  }
  return project;
}

function formatRequestSummary(req) {
  const items = (req.items || []).map((it) => {
    const approved = Number(it.approvedQuantity || 0);
    const assigned = Number(it.assignedQuantity || 0);
    return {
      ...it,
      requestedQuantity: Number(it.requestedQuantity || 0),
      approvedQuantity: approved,
      assignedQuantity: assigned,
      remainingQuantity: Math.max(0, approved - assigned),
    };
  });

  const totalRequested = items.reduce((s, i) => s + i.requestedQuantity, 0);
  const totalApproved = items.reduce((s, i) => s + i.approvedQuantity, 0);
  const totalAssigned = items.reduce((s, i) => s + i.assignedQuantity, 0);
  const totalRemaining = Math.max(0, totalApproved - totalAssigned);

  return {
    ...req,
    items,
    totalRequested,
    totalApproved,
    totalAssigned,
    totalRemaining,
  };
}

async function notifyRoleUsers(roleNames, payload) {
  try {
    const users = await prisma.user.findMany({
      where: { isActive: true, role: { name: { in: roleNames } } },
      select: { id: true },
    });
    await Promise.all(
      users.map((u) =>
        notificationService
          .createNotification({ ...payload, userId: u.id })
          .catch(() => null)
      )
    );
  } catch (e) {
    console.warn("Role notification warning:", e.message);
  }
}

const REQUEST_INCLUDE = {
  project: {
    select: {
      id: true,
      projectName: true,
      projectCode: true,
      location: true,
      projectManagerId: true,
      projectManager: { select: { id: true, fullName: true, email: true } },
    },
  },
  siteEngineer: {
    select: { id: true, fullName: true, email: true, phone: true },
  },
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      assignments: {
        where: { status: "ACTIVE" },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              trade: true,
              employmentType: true,
              phone: true,
            },
          },
        },
      },
    },
  },
  approvals: {
    orderBy: { approvedAt: "desc" },
    include: {
      projectManager: { select: { id: true, fullName: true, email: true } },
    },
  },
};

export const workerRequestService = {
  // ── SITE ENGINEER ────────────────────────────────────────────────
  async getSiteEngineerRequests(siteEngineerId) {
    const requests = await prisma.workerRequest.findMany({
      where: { siteEngineerId },
      include: REQUEST_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return requests.map(formatRequestSummary);
  },

  async createSiteEngineerRequest(data, siteEngineerId) {
    const {
      projectId,
      priority = "NORMAL",
      justification,
      description,
      notes,
      requiredStartDate,
      expectedEndDate,
      items = [],
      action = "SUBMIT",
    } = data;

    if (!projectId) throw createError("Project is required", 400);
    if (!justification || !String(justification).trim()) {
      throw createError("Reason for request is required", 400);
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw createError("At least one worker requirement row is required", 400);
    }

    const project = await assertSiteEngineerProjectAccess(projectId, siteEngineerId);

    const normalizedItems = items.map((it, idx) => {
      const qty = parseInt(it.requestedQuantity, 10);
      if (!it.workerCategory || !it.trade) {
        throw createError(`Row ${idx + 1}: Worker Category and Trade are required`, 400);
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        throw createError(`Row ${idx + 1}: Requested quantity must be at least 1`, 400);
      }
      return {
        workerCategory: String(it.workerCategory).trim().toUpperCase(),
        trade: String(it.trade).trim().toUpperCase(),
        requestedQuantity: qty,
        workTeam: it.workTeam ? String(it.workTeam).trim() : null,
        workShift: it.workShift ? String(it.workShift).trim() : "DAY",
        requiredStartDate: it.requiredStartDate ? new Date(it.requiredStartDate) : null,
        expectedEndDate: it.expectedEndDate ? new Date(it.expectedEndDate) : null,
      };
    });

    const requestNumber = await generateRequestNumber();
    const isSubmit = String(action).toUpperCase() !== "DRAFT";
    const status = isSubmit ? "PENDING_APPROVAL" : "DRAFT";

    const created = await prisma.workerRequest.create({
      data: {
        requestNumber,
        projectId,
        siteEngineerId,
        priority: String(priority).toUpperCase(),
        justification: String(justification).trim(),
        description: description ? String(description).trim() : null,
        notes: notes ? String(notes).trim() : null,
        requiredStartDate: requiredStartDate ? new Date(requiredStartDate) : null,
        expectedEndDate: expectedEndDate ? new Date(expectedEndDate) : null,
        status,
        items: { create: normalizedItems },
      },
      include: REQUEST_INCLUDE,
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: siteEngineerId,
        action: isSubmit ? "WORKER_REQUEST_SUBMITTED" : "WORKER_REQUEST_DRAFTED",
        entityType: "WorkerRequest",
        entityId: created.id,
        details: { requestNumber, projectId, itemCount: normalizedItems.length },
      },
    }).catch(() => {});

    if (isSubmit && project.projectManagerId) {
      await notificationService.createNotification({
        userId: project.projectManagerId,
        projectId,
        title: "New Worker Request Received",
        message: `${created.siteEngineer?.fullName || "Site Engineer"} submitted ${requestNumber} for ${project.projectName}`,
        type: "INFO",
        category: "WORKFORCE",
        link: "/project-manager/worker-requests",
      }).catch(() => {});
    }

    return formatRequestSummary(created);
  },

  async updateSiteEngineerRequest(requestId, data, siteEngineerId) {
    const existing = await prisma.workerRequest.findUnique({
      where: { id: requestId },
      include: { project: true },
    });
    if (!existing) throw createError("Worker request not found", 404);
    if (existing.siteEngineerId !== siteEngineerId) {
      throw createError("Only the requesting Site Engineer can update this request", 403);
    }
    if (!["DRAFT", "MODIFICATION_REQUESTED"].includes(existing.status)) {
      throw createError("Only Draft or Modification Requested requests can be edited", 400);
    }

    const {
      priority,
      justification,
      description,
      notes,
      requiredStartDate,
      expectedEndDate,
      items,
      action = "SUBMIT",
    } = data;

    const isSubmit = String(action).toUpperCase() !== "DRAFT";
    const nextStatus = isSubmit ? "PENDING_APPROVAL" : "DRAFT";

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(items) && items.length > 0) {
        await tx.workerRequestItem.deleteMany({ where: { workerRequestId: requestId } });
        await tx.workerRequestItem.createMany({
          data: items.map((it) => ({
            workerRequestId: requestId,
            workerCategory: String(it.workerCategory).trim().toUpperCase(),
            trade: String(it.trade).trim().toUpperCase(),
            requestedQuantity: Math.max(1, parseInt(it.requestedQuantity, 10) || 1),
            workTeam: it.workTeam ? String(it.workTeam).trim() : null,
            workShift: it.workShift ? String(it.workShift).trim() : "DAY",
            requiredStartDate: it.requiredStartDate ? new Date(it.requiredStartDate) : null,
            expectedEndDate: it.expectedEndDate ? new Date(it.expectedEndDate) : null,
          })),
        });
      }

      return tx.workerRequest.update({
        where: { id: requestId },
        data: {
          ...(priority ? { priority: String(priority).toUpperCase() } : {}),
          ...(justification !== undefined ? { justification: String(justification).trim() } : {}),
          ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
          ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
          ...(requiredStartDate !== undefined
            ? { requiredStartDate: requiredStartDate ? new Date(requiredStartDate) : null }
            : {}),
          ...(expectedEndDate !== undefined
            ? { expectedEndDate: expectedEndDate ? new Date(expectedEndDate) : null }
            : {}),
          status: nextStatus,
        },
        include: REQUEST_INCLUDE,
      });
    }, { maxWait: 10000, timeout: 20000 });

    if (isSubmit && existing.project?.projectManagerId) {
      await notificationService.createNotification({
        userId: existing.project.projectManagerId,
        projectId: existing.projectId,
        title: existing.status === "MODIFICATION_REQUESTED" ? "Worker Request Resubmitted" : "New Worker Request Received",
        message: `Worker request ${existing.requestNumber} for ${existing.project.projectName} is ready for approval`,
        type: "INFO",
        category: "WORKFORCE",
        link: "/project-manager/worker-requests",
      }).catch(() => {});
    }

    return formatRequestSummary(updated);
  },

  async cancelSiteEngineerRequest(requestId, siteEngineerId) {
    const existing = await prisma.workerRequest.findUnique({
      where: { id: requestId },
      include: { project: true },
    });
    if (!existing) throw createError("Worker request not found", 404);
    if (existing.siteEngineerId !== siteEngineerId) {
      throw createError("Only the requesting Site Engineer can cancel this request", 403);
    }
    if (["FULFILLED", "REJECTED", "CANCELLED"].includes(existing.status)) {
      throw createError(`Cannot cancel a request with status ${existing.status}`, 400);
    }

    const updated = await prisma.workerRequest.update({
      where: { id: requestId },
      data: { status: "CANCELLED" },
      include: REQUEST_INCLUDE,
    });

    await notifyRoleUsers(["HR_MANAGER"], {
      projectId: existing.projectId,
      title: "Worker Request Cancelled",
      message: `Worker request ${existing.requestNumber} (${existing.project?.projectName || "Project"}) was cancelled.`,
      type: "WARNING",
      category: "WORKFORCE",
      link: "/hr/workers",
    });

    return formatRequestSummary(updated);
  },

  // ── PROJECT MANAGER ──────────────────────────────────────────────
  async getProjectManagerRequests(managerId) {
    const requests = await prisma.workerRequest.findMany({
      where: {
        status: { not: "DRAFT" },
        project: { projectManagerId: managerId, archivedAt: null },
      },
      include: REQUEST_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return requests.map(formatRequestSummary);
  },

  async reviewByProjectManager(requestId, { decision, comments, itemApprovals = [] }, managerId) {
    const reqRecord = await prisma.workerRequest.findUnique({
      where: { id: requestId },
      include: { items: true, project: true, siteEngineer: true },
    });
    if (!reqRecord) throw createError("Worker request not found", 404);

    if (reqRecord.project?.projectManagerId !== managerId) {
      throw createError("Forbidden: Only the Project Manager responsible for this project can review this request", 403);
    }
    if (reqRecord.siteEngineerId === managerId) {
      throw createError("Requester cannot approve their own request", 403);
    }
    if (!["PENDING_APPROVAL", "UNDER_REVIEW"].includes(reqRecord.status)) {
      throw createError(`Request cannot be reviewed in status ${reqRecord.status}`, 400);
    }

    const normDecision = String(decision || "").toUpperCase();
    if (!["APPROVED", "PARTIALLY_APPROVED", "REJECTED", "MODIFICATION_REQUESTED"].includes(normDecision)) {
      throw createError("Invalid review decision", 400);
    }

    if ((normDecision === "REJECTED" || normDecision === "MODIFICATION_REQUESTED") && !String(comments || "").trim()) {
      throw createError("Comments / reason are required for rejection or modification requests", 400);
    }

    let finalStatus = normDecision;
    const itemUpdates = [];
    const approvalSnapshot = [];

    if (normDecision === "APPROVED" || normDecision === "PARTIALLY_APPROVED") {
      const approvalMap = new Map(
        (Array.isArray(itemApprovals) ? itemApprovals : []).map((a) => [a.itemId, parseInt(a.approvedQuantity, 10)])
      );

      let totalRequested = 0;
      let totalApproved = 0;

      for (const item of reqRecord.items) {
        totalRequested += item.requestedQuantity;
        const rawApproved = approvalMap.has(item.id)
          ? approvalMap.get(item.id)
          : item.requestedQuantity;

        if (!Number.isFinite(rawApproved) || rawApproved < 0) {
          throw createError(`Invalid approved quantity for ${item.trade}`, 400);
        }
        if (rawApproved > item.requestedQuantity) {
          throw createError(`Approved quantity (${rawApproved}) cannot exceed requested quantity (${item.requestedQuantity}) for ${item.trade}`, 400);
        }
        totalApproved += rawApproved;
        itemUpdates.push({ id: item.id, approvedQuantity: rawApproved });
        approvalSnapshot.push({
          itemId: item.id,
          trade: item.trade,
          workerCategory: item.workerCategory,
          requestedQuantity: item.requestedQuantity,
          approvedQuantity: rawApproved,
        });
      }

      if (totalApproved <= 0) {
        throw createError("Total approved workers must be at least 1. Use Reject if declining all workers.", 400);
      }

      finalStatus = totalApproved < totalRequested ? "PARTIALLY_APPROVED" : "APPROVED";
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const u of itemUpdates) {
        await tx.workerRequestItem.update({
          where: { id: u.id },
          data: { approvedQuantity: u.approvedQuantity },
        });
      }

      await tx.workerRequestApproval.create({
        data: {
          workerRequestId: requestId,
          projectManagerId: managerId,
          decision: finalStatus,
          comments: comments ? String(comments).trim() : null,
          itemDecisions: approvalSnapshot.length > 0 ? approvalSnapshot : null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: managerId,
          action: `WORKER_REQUEST_${finalStatus}`,
          entityType: "WorkerRequest",
          entityId: requestId,
          details: { requestNumber: reqRecord.requestNumber, finalStatus, comments: comments || null },
        },
      });

      return tx.workerRequest.update({
        where: { id: requestId },
        data: { status: finalStatus },
        include: REQUEST_INCLUDE,
      });
    }, { maxWait: 10000, timeout: 20000 });

    // Notify Site Engineer
    const seTitleMap = {
      APPROVED: "Worker Request Approved",
      PARTIALLY_APPROVED: "Worker Request Partially Approved",
      REJECTED: "Worker Request Rejected",
      MODIFICATION_REQUESTED: "Worker Request Modification Requested",
    };
    await notificationService.createNotification({
      userId: reqRecord.siteEngineerId,
      projectId: reqRecord.projectId,
      title: seTitleMap[finalStatus] || "Worker Request Updated",
      message: `${reqRecord.requestNumber} (${reqRecord.project.projectName}): ${finalStatus.replace(/_/g, " ")}${comments ? ` — ${comments}` : ""}`,
      type: finalStatus === "REJECTED" ? "WARNING" : "SUCCESS",
      category: "WORKFORCE",
      link: "/site-engineer/workforce",
    }).catch(() => {});

    // Notify HR Managers if approved or partially approved
    if (finalStatus === "APPROVED" || finalStatus === "PARTIALLY_APPROVED") {
      await notifyRoleUsers(["HR_MANAGER"], {
        projectId: reqRecord.projectId,
        title: "New Approved Worker Request Ready for Assignment",
        message: `${reqRecord.requestNumber} for "${reqRecord.project.projectName}" is approved and ready for HR worker assignment.`,
        type: "INFO",
        category: "WORKFORCE",
        link: "/hr/workers",
      });
    }

    return formatRequestSummary(updated);
  },

  // ── HR MANAGER ───────────────────────────────────────────────────
  async getHrApprovedRequests() {
    const requests = await prisma.workerRequest.findMany({
      where: {
        status: { in: ["APPROVED", "PARTIALLY_APPROVED", "PARTIALLY_FULFILLED", "FULFILLED"] },
      },
      include: REQUEST_INCLUDE,
      orderBy: { updatedAt: "desc" },
    });

    const formatted = requests.map(formatRequestSummary);
    const now = new Date();
    const summary = {
      totalApprovedRequests: formatted.length,
      pendingAssignment: formatted.filter((r) => r.totalAssigned === 0 && r.totalRemaining > 0).length,
      partiallyAssigned: formatted.filter((r) => r.totalAssigned > 0 && r.totalRemaining > 0).length,
      fullyFulfilled: formatted.filter((r) => r.status === "FULFILLED" || r.totalRemaining === 0).length,
      overdueRequests: formatted.filter(
        (r) => r.totalRemaining > 0 && r.requiredStartDate && new Date(r.requiredStartDate) < now
      ).length,
    };

    return { summary, requests: formatted };
  },

  async getRequestById(requestId, userId, userRole) {
    const reqRecord = await prisma.workerRequest.findUnique({
      where: { id: requestId },
      include: REQUEST_INCLUDE,
    });
    if (!reqRecord) throw createError("Worker request not found", 404);

    if (userRole === "SITE_ENGINEER" && reqRecord.siteEngineerId !== userId) {
      throw createError("Access denied", 403);
    }
    if (userRole === "PROJECT_MANAGER" && reqRecord.project?.projectManagerId !== userId) {
      throw createError("Access denied", 403);
    }

    return formatRequestSummary(reqRecord);
  },

  async getEligibleWorkersForRequest(requestId) {
    const reqRecord = await prisma.workerRequest.findUnique({
      where: { id: requestId },
      include: { items: true },
    });
    if (!reqRecord) throw createError("Worker request not found", 404);
    if (!ASSIGNABLE_REQUEST_STATUSES.includes(reqRecord.status)) {
      throw createError(`Request in status ${reqRecord.status} is not eligible for worker assignment`, 400);
    }

    const activeItems = reqRecord.items.filter((i) => i.approvedQuantity > i.assignedQuantity);
    const normTrade = (t) => String(t || "").trim().toUpperCase().replace(/\s+/g, "_").replace(/S$/, "");
    const allowedPairs = new Set(
      activeItems.map((i) => `${i.workerCategory.toUpperCase()}::${normTrade(i.trade)}`)
    );
    const allowedTrades = new Set(activeItems.map((i) => normTrade(i.trade)));

    const workers = await prisma.employee.findMany({
      where: {
        assignedProjectId: null,
        status: "ACTIVE",
        trade: { notIn: SYSTEM_USER_ROLES },
      },
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        trade: true,
        employmentType: true,
        phone: true,
        status: true,
      },
      orderBy: { fullName: "asc" },
    });

    // Normalize employmentType to match workerCategory (FULL_TIME/PERMANENT -> PERMANENT)
    const normalizeCat = (empType) => {
      const up = String(empType || "").toUpperCase();
      if (up === "FULL_TIME" || up === "PERMANENT") return "PERMANENT";
      if (up === "CONTRACT") return "CONTRACT";
      return "DAILY_LABORER";
    };

    return workers
      .map((w) => {
        const cat = normalizeCat(w.employmentType);
        const tr = normTrade(w.trade);
        const exactMatch = allowedPairs.has(`${cat}::${tr}`);
        const tradeMatch = allowedTrades.has(tr);
        return {
          ...w,
          workerCategory: cat,
          matchesApproved: exactMatch || tradeMatch,
        };
      })
      .filter((w) => w.matchesApproved);
  },

  async assignWorkersToApprovedRequest(requestId, payload, actorId) {
    const {
      assignments = [], // [{ workerRequestItemId, employeeIds: [] }]
      startDate,
      endDate,
      workTeam,
      workShift,
      notes,
    } = payload;

    if (!Array.isArray(assignments) || assignments.length === 0) {
      throw createError("Select at least one worker to assign", 400);
    }

    const parsedStart = startDate ? new Date(startDate) : new Date();
    const parsedEnd = endDate ? new Date(endDate) : null;

    const allEmployeeIds = [];
    for (const group of assignments) {
      const ids = Array.isArray(group.employeeIds) ? group.employeeIds.filter(Boolean) : [];
      if (!group.workerRequestItemId || ids.length === 0) continue;
      for (const id of ids) {
        if (allEmployeeIds.includes(id)) {
          throw createError("Duplicate worker selection detected in the same batch", 400);
        }
        allEmployeeIds.push(id);
      }
    }

    if (allEmployeeIds.length === 0) {
      throw createError("Please select at least one available worker", 400);
    }

    const updatedRequest = await prisma.$transaction(async (tx) => {
      const reqRecord = await tx.workerRequest.findUnique({
        where: { id: requestId },
        include: { items: true, project: true },
      });
      if (!reqRecord) throw createError("Worker request not found", 404);
      if (!ASSIGNABLE_REQUEST_STATUSES.includes(reqRecord.status)) {
        throw createError(`Cannot assign workers: request status is ${reqRecord.status}`, 400);
      }

      const itemById = new Map(reqRecord.items.map((i) => [i.id, i]));

      // Validate quantities against approved limits
      const itemIncrementMap = new Map();
      const assignmentRows = [];

      for (const group of assignments) {
        const ids = Array.isArray(group.employeeIds) ? group.employeeIds.filter(Boolean) : [];
        if (ids.length === 0) continue;

        const item = itemById.get(group.workerRequestItemId);
        if (!item) throw createError("Invalid worker requirement item selected", 400);

        const remaining = item.approvedQuantity - item.assignedQuantity;
        if (ids.length > remaining) {
          throw createError(
            `Cannot assign ${ids.length} workers to ${item.trade} (${item.workerCategory}): only ${remaining} approved slot(s) remaining`,
            400
          );
        }
        itemIncrementMap.set(item.id, (itemIncrementMap.get(item.id) || 0) + ids.length);

        for (const empId of ids) {
          assignmentRows.push({
            employeeId: empId,
            projectId: reqRecord.projectId,
            workerRequestItemId: item.id,
            jobRole: item.trade,
            workTeam: workTeam || item.workTeam || "Main Team",
            workShift: workShift || item.workShift || "DAY",
            startDate: parsedStart,
            endDate: parsedEnd,
            status: "ACTIVE",
            notes: notes || `Assigned for ${reqRecord.requestNumber}`,
            assignedById: actorId,
          });
        }
      }

      // Verify workers are still ACTIVE & unassigned, and claim atomically
      const existingActives = await tx.projectAssignment.findMany({
        where: { employeeId: { in: allEmployeeIds }, status: "ACTIVE" },
      });
      if (existingActives.length > 0) {
        throw createError("One or more selected workers are already assigned to an active project", 409);
      }

      const claimed = await tx.employee.updateMany({
        where: {
          id: { in: allEmployeeIds },
          assignedProjectId: null,
          status: "ACTIVE",
        },
        data: {
          assignedProjectId: reqRecord.projectId,
          ...(workTeam ? { workTeam } : {}),
        },
      });
      if (claimed.count !== allEmployeeIds.length) {
        throw createError("One or more selected workers are no longer available. Please refresh and try again.", 409);
      }

      await tx.projectAssignment.createMany({ data: assignmentRows });

      for (const [itemId, inc] of itemIncrementMap.entries()) {
        await tx.workerRequestItem.update({
          where: { id: itemId },
          data: { assignedQuantity: { increment: inc } },
        });
      }

      // Recompute fulfillment status
      const refreshedItems = await tx.workerRequestItem.findMany({
        where: { workerRequestId: requestId },
      });
      const totalApproved = refreshedItems.reduce((s, i) => s + i.approvedQuantity, 0);
      const totalAssigned = refreshedItems.reduce((s, i) => s + i.assignedQuantity, 0);
      const nextStatus =
        totalAssigned >= totalApproved && totalApproved > 0
          ? "FULFILLED"
          : totalAssigned > 0
          ? "PARTIALLY_FULFILLED"
          : reqRecord.status;

      const updated = await tx.workerRequest.update({
        where: { id: requestId },
        data: { status: nextStatus },
        include: REQUEST_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "HR_ASSIGN_WORKER_REQUEST",
          entityType: "WorkerRequest",
          entityId: requestId,
          details: {
            requestNumber: reqRecord.requestNumber,
            assignedCount: allEmployeeIds.length,
            nextStatus,
          },
        },
      });

      return updated;
    }, { maxWait: 10000, timeout: 20000 });

    const formatted = formatRequestSummary(updatedRequest);
    const isFulfilled = formatted.status === "FULFILLED";

    // Notify Site Engineer & Project Manager
    const notifyTargets = [
      updatedRequest.siteEngineerId,
      updatedRequest.project?.projectManagerId,
    ].filter(Boolean);

    await Promise.all(
      [...new Set(notifyTargets)].map((uid) =>
        notificationService
          .createNotification({
            userId: uid,
            projectId: updatedRequest.projectId,
            title: isFulfilled ? "Worker Request Fulfilled" : "Workers Assigned to Request",
            message: `${allEmployeeIds.length} worker(s) assigned to ${updatedRequest.requestNumber} (${updatedRequest.project?.projectName}). Status: ${formatted.status.replace(/_/g, " ")}.`,
            type: isFulfilled ? "SUCCESS" : "INFO",
            category: "WORKFORCE",
            link: uid === updatedRequest.siteEngineerId ? "/site-engineer/workforce" : "/project-manager/worker-requests",
          })
          .catch(() => null)
      )
    );

    return {
      assignedCount: allEmployeeIds.length,
      request: formatted,
    };
  },
};
