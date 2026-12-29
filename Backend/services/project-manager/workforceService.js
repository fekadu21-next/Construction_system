import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";
import { pmWorkforceRepository as repo } from "../../repositories/project-manager/workforceRepository.js";
import { pmActivityRepository } from "../../repositories/project-manager/activityRepository.js";
import { sumAllocatedFromNotes } from "./resourcePlanAllocation.js";
import { notificationService } from "../notificationService.js";
import { createWorkerRequestFromResourceRequest } from "./resourceRequestService.js";

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value) => String(value || "").trim();

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};

const parseHeadcount = (value) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10000) {
    fail(400, "Planned workers must be a whole number between 0 and 10,000");
  }
  return parsed;
};

const mapPlan = (row, employees) => {
  const plannedWorkers = Number(row.plannedWorkers || 0);
  const assignedWorkers = employees.filter(
    (employee) => text(employee.trade).toLowerCase() === text(row.trade).toLowerCase()
  ).length;
  return {
    id: row.id,
    trade: row.trade,
    plannedWorkers,
    assignedWorkers,
    gap: plannedWorkers - assignedWorkers,
    notes: row.notes || "",
    updatedAt: row.updatedAt,
  };
};

const mapRegistration = (row) => ({
  id: row.id,
  registrationNumber: row.registrationNumber,
  projectId: row.projectId,
  requestedById: row.requestedById,
  requestedByName: row.requestedByName || "Site Engineer",
  fullName: row.fullName,
  phone: row.phone,
  trade: row.trade,
  dailyRate: row.dailyRate === null || row.dailyRate === undefined ? null : toNumber(row.dailyRate),
  notes: row.notes || "",
  status: row.status,
  reviewedAt: row.reviewedAt || null,
  reviewNotes: row.reviewNotes || "",
  reviewedByName: row.reviewedByName || null,
  employeeId: row.employeeId || null,
  employeeCode: row.employeeCode || null,
  createdAt: row.createdAt,
});

const mapEmployee = (employee) => ({
  id: employee.id,
  employeeCode: employee.employeeCode,
  fullName: employee.fullName,
  phone: employee.phone,
  trade: employee.trade,
  status: employee.status,
  employmentType: employee.employmentType,
  dailyRate: toNumber(employee.dailyRate),
  currency: employee.currency || "ETB",
});

export const pmWorkforceService = {
  async getWorkforceOverview(managerId, { projectId } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");

    const projects = await repo.findManagedProjects(managerId);
    const project = projectId
      ? projects.find((item) => item.id === projectId) || null
      : projects[0] || null;

    if (projectId && !project) {
      fail(403, "Project not found or not assigned to you");
    }

    if (!project) {
      return {
        projects,
        project: null,
        summary: {
          planLines: 0,
          plannedHeadcount: 0,
          activeWorkers: 0,
          pendingRegistrations: 0,
          approvedRegistrations: 0,
        },
        planning: [],
        registrations: [],
        employees: [],
      };
    }

    const [planRows, registrationsRows, employeesRows] = await Promise.all([
      repo.findPlanItems(project.id),
      repo.listRegistrations(project.id),
      prisma.employee.findMany({
        where: { assignedProjectId: project.id, status: { not: "TERMINATED" } },
        orderBy: { fullName: "asc" },
      }),
    ]);

    const employees = employeesRows.map(mapEmployee);
    const registrations = registrationsRows.map(mapRegistration);
    const planning = planRows.map((row) => mapPlan(row, employees));

    return {
      projects,
      project,
      summary: {
        planLines: planning.length,
        plannedHeadcount: planning.reduce((sum, line) => sum + line.plannedWorkers, 0),
        activeWorkers: employees.filter((employee) => employee.status === "ACTIVE").length,
        pendingRegistrations: registrations.filter((registration) => registration.status === "PENDING").length,
        approvedRegistrations: registrations.filter((registration) => registration.status === "APPROVED").length,
      },
      planning,
      registrations,
      employees,
    };
  },

  async getPlanOptions(managerId, projectId) {
    try {
      if (!managerId) fail(401, "Project Manager ID is required");
      if (!projectId) fail(400, "Project ID is required");
      const project = await repo.findManagedProject(managerId, projectId);
      if (!project) fail(403, "Project not found or not assigned to you");

      let planRows = [];
      try {
        planRows = await repo.findPlanItems(project.id);
      } catch (err) {
        console.error("workforce findPlanItems failed:", err.message);
        planRows = [];
      }
      let activities = [];
      try {
        activities = await pmActivityRepository.findProjectResourceNotes(project.id);
      } catch (err) {
        console.error("workforce findProjectResourceNotes failed:", err.message);
        activities = [];
      }

      return planRows.map((row) => {
        const plannedWorkers = Number(row.plannedWorkers || 0);
        const allocated = sumAllocatedFromNotes(activities, "requiredWorkforce", row.trade);
        return {
          planItemId: row.id,
          trade: row.trade,
          name: row.trade,
          unit: "workers",
          plannedQuantity: plannedWorkers,
          plannedWorkers,
          availableToAllocate: Math.max(0, Math.round((plannedWorkers - allocated) * 100) / 100),
        };
      });
    } catch (err) {
      if (err.statusCode) throw err;
      console.error("getWorkforcePlanOptions unexpected error:", err);
      return [];
    }
  },

  async createPlanItem(managerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");

    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const trade = text(payload.trade);
    if (!trade) fail(400, "Select or enter a trade");

    const plannedWorkers = parseHeadcount(payload.plannedWorkers);
    const estimatedDailyRate = payload.estimatedDailyRate === undefined || payload.estimatedDailyRate === null
      ? null
      : toNumber(payload.estimatedDailyRate);
    const startDate = payload.startDate || null;
    const endDate = payload.endDate || null;
    const milestoneId = payload.milestoneId || null;
    const activityId = payload.activityId || null;
    const status = payload.status || "PLANNED";
    const notes = text(payload.notes).slice(0, 500);

    const existing = await repo.findPlanItemByTrade(projectId, trade);
    if (existing) fail(409, `${trade} is already in the workforce plan`);

    const row = await repo.insertPlanItem({
      projectId,
      trade,
      plannedWorkers,
      notes,
      createdById: managerId,
    });

    await prisma.$executeRaw`
      UPDATE workforce_plan_items
      SET "estimatedDailyRate" = ${estimatedDailyRate},
          "startDate" = ${startDate}::date,
          "endDate" = ${endDate}::date,
          "milestoneId" = ${milestoneId},
          "activityId" = ${activityId},
          status = ${status},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${row.id}
    `;

    return this.getPlanItems(managerId, projectId).then((items) => items.find((i) => i.id === row.id));
  },

  async updatePlanItem(managerId, planItemId, payload = {}) {
    const row = await repo.findPlanItem(planItemId);
    if (!row) fail(404, "Workforce plan line not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    const trade = payload.trade === undefined ? row.trade : text(payload.trade);
    if (!trade) fail(400, "Trade is required");

    const plannedWorkers =
      payload.plannedWorkers === undefined ? Number(row.plannedWorkers) : parseHeadcount(payload.plannedWorkers);
    const estimatedDailyRate = payload.estimatedDailyRate === undefined || payload.estimatedDailyRate === null
      ? null
      : toNumber(payload.estimatedDailyRate);
    const startDate = payload.startDate === undefined ? row.startDate : payload.startDate || null;
    const endDate = payload.endDate === undefined ? row.endDate : payload.endDate || null;
    const milestoneId = payload.milestoneId === undefined ? row.milestoneId : payload.milestoneId || null;
    const activityId = payload.activityId === undefined ? row.activityId : payload.activityId || null;
    const status = payload.status === undefined ? (row.status || "PLANNED") : payload.status;
    const notes = payload.notes === undefined ? text(row.notes) : text(payload.notes).slice(0, 500);

    const duplicate = await repo.findPlanItemByTrade(row.projectId, trade);
    if (duplicate && duplicate.id !== planItemId) fail(409, `${trade} is already in the workforce plan`);

    await repo.updatePlanItem(planItemId, { trade, plannedWorkers, notes });

    await prisma.$executeRaw`
      UPDATE workforce_plan_items
      SET "estimatedDailyRate" = ${estimatedDailyRate},
          "startDate" = ${startDate}::date,
          "endDate" = ${endDate}::date,
          "milestoneId" = ${milestoneId},
          "activityId" = ${activityId},
          status = ${status},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${planItemId}
    `;

    return this.getPlanItems(managerId, project.id).then((items) => items.find((i) => i.id === planItemId));
  },

  async deletePlanItem(managerId, planItemId) {
    const row = await repo.findPlanItem(planItemId);
    if (!row) fail(404, "Workforce plan line not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    await repo.deletePlanItem(planItemId);
    return { id: planItemId };
  },

  async decideRegistration(managerId, registrationId, { decision, reviewNotes } = {}) {
    const verdict = text(decision).toUpperCase();
    if (!["APPROVED", "REJECTED"].includes(verdict)) {
      fail(400, "Decision must be APPROVED or REJECTED");
    }

    const registration = await repo.findRegistration(registrationId);
    if (!registration) fail(404, "Workforce registration not found");
    if (registration.projectManagerId !== managerId) fail(403, "Registration does not belong to your project");
    if (registration.requestedById === managerId) fail(403, "You cannot review your own registration");
    if (registration.status !== "PENDING") {
      fail(400, `Registration is already ${registration.status.toLowerCase()}`);
    }

    const note = text(reviewNotes);
    if (verdict === "REJECTED" && note.length < 3) {
      fail(400, "Enter a short reason for rejecting the registration");
    }

    if (verdict === "APPROVED") {
      const duplicate = await prisma.employee.findFirst({
        where: {
          assignedProjectId: registration.projectId,
          phone: registration.phone,
          status: { not: "TERMINATED" },
        },
        select: { id: true, employeeCode: true },
      });
      if (duplicate) {
        fail(409, `A worker with this phone is already registered on the project (${duplicate.employeeCode})`);
      }
    }

    let employee = null;

    await prisma.$transaction(async (tx) => {
      const locked = await repo.lockRegistration(registrationId, tx);
      if (!locked) fail(404, "Workforce registration not found");
      if (locked.projectManagerId !== managerId) fail(403, "Registration does not belong to your project");
      if (locked.status !== "PENDING") fail(409, "This registration has already been reviewed");

      if (verdict === "APPROVED") {
        const employeeCode = await repo.generateEmployeeCode(tx);
        employee = await tx.employee.create({
          data: {
            employeeCode,
            fullName: registration.fullName,
            phone: registration.phone,
            trade: registration.trade,
            employmentType: "DAILY_LABORER",
            dailyRate: registration.dailyRate === null ? null : Number(registration.dailyRate),
            currency: "ETB",
            status: "ACTIVE",
            hireDate: new Date(),
            workTeam: "Project Team",
            assignedProjectId: registration.projectId,
          },
        });

        await tx.projectAssignment.create({
          data: {
            employeeId: employee.id,
            projectId: registration.projectId,
            jobRole: registration.trade,
            workTeam: "Project Team",
            startDate: new Date(),
            status: "ACTIVE",
            notes: `Approved from registration ${registration.registrationNumber}`,
            assignedById: managerId,
          },
        });
      }

      await repo.markRegistrationReviewed(
        {
          registrationId,
          status: verdict,
          reviewerId: managerId,
          reviewNotes: note,
          employeeId: employee?.id || null,
        },
        tx
      );

      await tx.auditLog.create({
        data: {
          actorUserId: managerId,
          action: verdict === "APPROVED" ? "WORKFORCE_REGISTRATION_APPROVED" : "WORKFORCE_REGISTRATION_REJECTED",
          entityType: "WorkforceRegistration",
          entityId: registrationId,
          details: {
            registrationNumber: registration.registrationNumber,
            projectId: registration.projectId,
            workerName: registration.fullName,
            trade: registration.trade,
            employeeId: employee?.id || null,
            employeeCode: employee?.employeeCode || null,
            reviewNotes: note || null,
          },
        },
      });
    });

    await notificationService.createNotification({
      recipientUserId: registration.requestedById,
      recipientRole: "SITE_ENGINEER",
      title: `Workforce registration ${verdict === "APPROVED" ? "approved" : "rejected"}`,
      message:
        verdict === "APPROVED"
          ? `${registration.fullName} (${registration.trade}) was approved and registered as ${employee?.employeeCode}.`
          : `${registration.fullName} (${registration.trade}) was rejected.${note ? ` Reason: ${note}` : ""}`,
      type: verdict === "APPROVED" ? "SUCCESS" : "WARNING",
      category: "WORKFORCE",
      link: "/site-engineer/workforce",
    });

    const updated = await repo.findRegistration(registrationId);
    return mapRegistration(updated);
  },

  async getPlanItems(managerId, projectId) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const [planRows, employees] = await Promise.all([
      repo.findPlanItemsExtended(project.id),
      prisma.employee.findMany({
        where: { assignedProjectId: project.id, status: { not: "TERMINATED" } },
        orderBy: { fullName: "asc" },
      }),
    ]);

    return planRows.map((row) => {
      const plannedWorkers = Number(row.plannedWorkers || 0);
      const assignedWorkers = employees.filter(
        (e) => text(e.trade).toLowerCase() === text(row.trade).toLowerCase()
      ).length;
      return {
        id: row.id,
        trade: row.trade,
        plannedWorkers,
        assignedWorkers,
        gap: plannedWorkers - assignedWorkers,
        estimatedDailyRate: row.estimatedDailyRate === null || row.estimatedDailyRate === undefined ? null : Number(row.estimatedDailyRate),
        startDate: row.startDate || null,
        endDate: row.endDate || null,
        milestoneId: row.milestoneId || null,
        activityId: row.activityId || null,
        status: row.status || "PLANNED",
        notes: row.notes || "",
        updatedAt: row.updatedAt,
      };
    });
  },

  async listAssignments(managerId, projectId, filters = {}) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listAssignments(project.id, filters);
    return rows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      activityId: row.activityId || null,
      activityTitle: row.activityTitle || null,
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      fullName: row.fullName,
      trade: row.trade,
      phone: row.phone || "",
      employeeStatus: row.employeeStatus,
      startDate: row.startDate || null,
      endDate: row.endDate || null,
      dailyRate: row.dailyRate === null || row.dailyRate === undefined ? null : Number(row.dailyRate),
      notes: row.notes || "",
      assignedById: row.assignedById || null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  },

  async createAssignment(managerId, projectId, payload = {}) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const { employeeId, activityId, trade, startDate, endDate, dailyRate, notes } = payload;
    if (!employeeId) fail(400, "Select a worker");
    if (!trade) fail(400, "Trade is required");
    if (!startDate) fail(400, "Start date is required");

    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, assignedProjectId: projectId, status: { not: "TERMINATED" } },
    });
    if (!employee) fail(404, "Active worker not found on this project");

    const existing = await repo.findAssignmentByEmployeeProject(employeeId, projectId, activityId || null);
    if (existing) {
      fail(409, activityId ? "This worker is already assigned to this activity" : "This worker is already assigned to the project");
    }

    const row = await repo.insertAssignment({
      projectId,
      activityId: activityId || null,
      employeeId,
      trade,
      startDate,
      endDate: endDate || null,
      dailyRate: dailyRate || null,
      notes: text(notes).slice(0, 500),
      assignedById: managerId,
    });

    await notificationService.createNotification({
      recipientUserId: managerId,
      recipientRole: "PROJECT_MANAGER",
      title: "Worker assigned",
      message: `${employee.fullName} (${employee.employeeCode}) assigned to ${trade} on ${project.projectName}.`,
      type: "SUCCESS",
      category: "WORKFORCE",
      link: "/project-manager/workforce",
    });

    return {
      id: row.id,
      projectId: row.projectId,
      activityId: row.activityId || null,
      activityTitle: row.activityTitle || null,
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      fullName: row.fullName,
      trade: row.trade,
      phone: row.phone || "",
      employeeStatus: row.employeeStatus,
      startDate: row.startDate || null,
      endDate: row.endDate || null,
      dailyRate: row.dailyRate === null || row.dailyRate === undefined ? null : Number(row.dailyRate),
      notes: row.notes || "",
      assignedById: row.assignedById || null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },

  async updateAssignment(managerId, assignmentId, payload = {}) {
    const row = await repo.findAssignment(assignmentId);
    if (!row) fail(404, "Workforce assignment not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Assignment does not belong to your project");

    const updated = await repo.updateAssignment(assignmentId, {
      activityId: payload.activityId === undefined ? row.activityId : payload.activityId || null,
      trade: payload.trade === undefined ? row.trade : text(payload.trade),
      startDate: payload.startDate === undefined ? row.startDate : payload.startDate,
      endDate: payload.endDate === undefined ? row.endDate : payload.endDate || null,
      dailyRate: payload.dailyRate === undefined ? row.dailyRate : payload.dailyRate || null,
      notes: payload.notes === undefined ? row.notes : text(payload.notes).slice(0, 500),
    });

    return updated;
  },

  async deleteAssignment(managerId, assignmentId) {
    const row = await repo.findAssignment(assignmentId);
    if (!row) fail(404, "Workforce assignment not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Assignment does not belong to your project");

    await repo.deleteAssignment(assignmentId);
    return { id: assignmentId };
  },

  async listResourceRequests(managerId, projectId, filters = {}) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listResourceRequests(project.id, filters);
    const requests = [];
    for (const row of rows) {
      const items = await repo.listResourceRequestItems(row.id);
      const wfItems = items.filter((it) => String(it.type).toUpperCase() === "WORKFORCE");
      const hrApprovedCount = wfItems.reduce((s, it) => s + Number(it.approvedQuantity || 0), 0);

      let hrAssignedCount = 0;
      if (["APPROVED", "PARTIALLY_APPROVED"].includes(row.status) && hrApprovedCount > 0) {
        const wr = await prisma.workerRequest.findFirst({
          where: {
            projectId: row.projectId,
            OR: [
              { description: { contains: row.requestNumber } },
              { justification: { contains: row.requestNumber } },
            ],
          },
          include: { items: true },
        });
        const wrAssigned = wr ? wr.items.reduce((s, it) => s + Number(it.assignedQuantity || 0), 0) : 0;
        const paAssigned = await prisma.projectAssignment.count({
          where: {
            projectId: row.projectId,
            status: "ACTIVE",
            notes: { contains: row.requestNumber },
          },
        });
        hrAssignedCount = Math.max(wrAssigned, paAssigned);
      }

      const hrStatus =
        hrApprovedCount > 0 && hrAssignedCount >= hrApprovedCount
          ? "APPROVED"
          : hrAssignedCount > 0
          ? "PARTIALLY_ASSIGNED"
          : "PENDING";

      requests.push({
        id: row.id,
        requestNumber: row.requestNumber,
        projectId: row.projectId,
        activityId: row.activityId || null,
        activityTitle: row.activityTitle || null,
        requestedById: row.requestedById,
        requestedByName: row.requestedByName || "Site Engineer",
        reason: row.reason || "",
        status: row.status,
        hrStatus,
        hrAssignedCount,
        hrApprovedCount,
        startDate: row.startDate || null,
        endDate: row.endDate || null,
        priority: row.priority || "NORMAL",
        reviewedById: row.reviewedById || null,
        reviewedAt: row.reviewedAt || null,
        reviewNotes: row.reviewNotes || "",
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        itemCount: Number(row.itemCount || 0),
        items: items.map((item) => ({
          id: item.id,
          type: item.type,
          resourceId: item.resourceId || null,
          resourceName: item.resourceName,
          unit: item.unit,
          requestedQuantity: Number(item.requestedQuantity || 0),
          approvedQuantity: item.approvedQuantity === null || item.approvedQuantity === undefined ? null : Number(item.approvedQuantity),
          status: item.status,
        })),
      });
    }
    return requests;
  },

  async decideResourceRequest(managerId, projectId, requestId, { decision, reviewNotes, items } = {}) {
    const verdict = text(decision).toUpperCase();
    if (!["APPROVED", "REJECTED", "PARTIALLY_APPROVED"].includes(verdict)) {
      fail(400, "Decision must be APPROVED, PARTIALLY_APPROVED or REJECTED");
    }

    const request = await repo.findResourceRequest(requestId);
    if (!request) fail(404, "Resource request not found");
    if (request.projectManagerId !== managerId) fail(403, "Request does not belong to your project");
    if (request.status !== "PENDING") fail(400, `Request is already ${request.status.toLowerCase()}`);

    const note = text(reviewNotes);
    if (verdict === "REJECTED" && note.length < 3) {
      fail(400, "Enter a short reason for rejecting the request");
    }

    const itemList = items && Array.isArray(items) ? items : [];
    const dbItems = await repo.listResourceRequestItems(requestId);

    const approvedSummary = [];
    const approvedWorkforceItems = [];
    await prisma.$transaction(async (tx) => {
      const locked = await repo.findResourceRequest(requestId, tx);
      if (!locked) fail(404, "Resource request not found");
      if (locked.status !== "PENDING") fail(409, "This request has already been reviewed");

      if (itemList.length > 0) {
        const prepared = itemList
          .map((item) => {
            const dbItem = dbItems.find((di) => di.id === item.id);
            if (!dbItem) return null;
            const requestedQty = Number(dbItem.requestedQuantity || 0);
            const approvedQty =
              verdict === "REJECTED"
                ? 0
                : item.approvedQuantity === undefined || item.approvedQuantity === null
                  ? requestedQty
                  : Math.max(0, Math.min(requestedQty, Number(item.approvedQuantity) || 0));
            const nextStatus =
              verdict === "REJECTED" || approvedQty <= 0
                ? "REJECTED"
                : approvedQty < requestedQty
                  ? "PARTIALLY_APPROVED"
                  : "APPROVED";
            if (approvedQty > 0 && String(dbItem.type).toUpperCase() === "WORKFORCE") {
              approvedSummary.push(`${approvedQty} ${dbItem.resourceName}`);
              approvedWorkforceItems.push({ item: dbItem, approvedQuantity: approvedQty });
            }
            return {
              id: item.id,
              approvedQuantity: approvedQty,
              status: nextStatus,
            };
          })
          .filter(Boolean);
        if (verdict !== "REJECTED" && prepared.every((p) => p.approvedQuantity <= 0)) {
          fail(400, "Approve at least one worker, or reject the request.");
        }
        await repo.markResourceRequestItemsReviewed(requestId, prepared, tx);
      } else if (verdict !== "REJECTED") {
        const prepared = dbItems.map((dbItem) => {
          const requestedQty = Number(dbItem.requestedQuantity || 0);
          if (requestedQty > 0 && String(dbItem.type).toUpperCase() === "WORKFORCE") {
            approvedSummary.push(`${requestedQty} ${dbItem.resourceName}`);
            approvedWorkforceItems.push({ item: dbItem, approvedQuantity: requestedQty });
          }
          return {
            id: dbItem.id,
            approvedQuantity: requestedQty,
            status: "APPROVED",
          };
        });
        if (prepared.length > 0) {
          await repo.markResourceRequestItemsReviewed(requestId, prepared, tx);
        }
      }

      await repo.markResourceRequestReviewed(
        { requestId, status: verdict, reviewerId: managerId, reviewNotes: note },
        tx
      );

      if (verdict !== "REJECTED" && approvedWorkforceItems.length > 0) {
        await createWorkerRequestFromResourceRequest(tx, {
          request,
          workforceItems: approvedWorkforceItems,
          status: verdict,
          managerId,
          reviewNotes: note,
        });
      }
    });

    await notificationService.createNotification({
      recipientUserId: request.requestedById,
      recipientRole: "SITE_ENGINEER",
      title: `Workforce request ${verdict === "APPROVED" ? "approved" : verdict === "REJECTED" ? "rejected" : "partially approved"}`,
      message: `Request ${request.requestNumber} for "${request.activityTitle || request.projectName}" was ${verdict.toLowerCase().replaceAll("_", " ")}.${note ? ` Reason: ${note}` : ""}`,
      type: verdict === "APPROVED" ? "SUCCESS" : verdict === "REJECTED" ? "WARNING" : "INFO",
      category: "RESOURCE_REQUESTS",
      link: "/site-engineer/workforce",
    });

    if (verdict !== "REJECTED" && approvedSummary.length > 0) {
      await notificationService.createNotification({
        recipientRole: "HR_MANAGER",
        title: `Approved workforce request: ${request.requestNumber}`,
        message: `${request.requestNumber} for "${request.activityTitle || request.projectName}" was approved by PM and needs workers: ${approvedSummary.join(", ")}.`,
        type: "INFO",
        category: "RESOURCE_REQUESTS",
        link: "/hr/workers?tab=approved-requests",
      });
    }

    return this.listResourceRequests(managerId, projectId).then((requests) =>
      requests.find((r) => r.id === requestId)
    );
  },

  async createHrWorkerRequest(managerId, projectId, payload = {}) {
    const pid = text(projectId || payload.projectId);
    if (!pid) fail(400, "Project is required");

    const project = await repo.findManagedProject(managerId, pid);
    if (!project) fail(403, "Project not found or not assigned to you");

    const trade = text(payload.trade);
    if (!trade) fail(400, "Select or enter a trade");

    const quantity = Number(payload.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 500) {
      fail(400, "Number of workers must be a whole number between 1 and 500");
    }

    const activityId = text(payload.activityId) || null;
    let activityTitle = null;
    if (activityId) {
      const act = await prisma.activity.findFirst({
        where: { id: activityId, projectId: pid },
        select: { id: true, title: true },
      });
      if (!act) fail(404, "Selected activity not found on this project");
      activityTitle = act.title;
    }

    const reason = text(payload.reason).slice(0, 500) || `Additional ${trade} workers requested by Project Manager`;
    const priority = ["LOW", "NORMAL", "HIGH", "URGENT"].includes(text(payload.priority).toUpperCase())
      ? text(payload.priority).toUpperCase()
      : "NORMAL";
    const startDate = payload.startDate || null;
    const endDate = payload.endDate || null;

    const requestId = randomUUID();
    const requestNumber = `WR-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO resource_requests (
          id, "requestNumber", "projectId", "activityId", "requestedById",
          reason, status, "startDate", "endDate", priority,
          "reviewedById", "reviewedAt", "reviewNotes", "createdAt", "updatedAt"
        ) VALUES (
          ${requestId}, ${requestNumber}, ${pid}, ${activityId}, ${managerId},
          ${reason}, 'APPROVED', ${startDate}::date, ${endDate}::date, ${priority},
          ${managerId}, CURRENT_TIMESTAMP, ${"Direct PM request to HR"}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;

      await tx.$executeRaw`
        INSERT INTO resource_request_items (
          id, "resourceRequestId", type, "resourceId", "resourceName", unit,
          "requestedQuantity", "approvedQuantity", status, "createdAt", "updatedAt"
        ) VALUES (
          ${randomUUID()}, ${requestId}, 'WORKFORCE', ${null}, ${trade}, 'workers',
          ${quantity}, ${quantity}, 'APPROVED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;
    });

    await notificationService.createNotification({
      recipientRole: "HR_MANAGER",
      title: `Workforce request from PM: ${requestNumber}`,
      message: `${project.projectName}${activityTitle ? ` · ${activityTitle}` : ""}: PM requested ${quantity} ${trade} worker(s).`,
      type: "INFO",
      category: "RESOURCE_REQUESTS",
      link: "/hr/assignments?section=requests",
    });

    return this.listResourceRequests(managerId, pid, { type: "WORKFORCE" }).then((requests) =>
      requests.find((r) => r.id === requestId)
    );
  },

  async getAttendance(managerId, projectId, filters = {}) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.getAttendance(project.id, filters);
    return rows.map((row) => ({
      id: row.id,
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      fullName: row.fullName,
      trade: row.trade,
      phone: row.phone || "",
      date: row.date || null,
      status: row.status,
      checkInTime: row.checkInTime || null,
      checkOutTime: row.checkOutTime || null,
      workHours: Number(row.workHours || 0),
      overtimeHours: Number(row.overtimeHours || 0),
      notes: row.notes || "",
      recordedById: row.recordedById || null,
      createdAt: row.createdAt,
    }));
  },
};
