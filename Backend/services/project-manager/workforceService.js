import prisma from "../../config/prisma.js";
import { pmWorkforceRepository as repo } from "../../repositories/project-manager/workforceRepository.js";
import { pmActivityRepository } from "../../repositories/project-manager/activityRepository.js";
import { sumAllocatedFromNotes } from "./resourcePlanAllocation.js";
import { notificationService } from "../notificationService.js";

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
    return mapPlan(row, []);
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
    const notes = payload.notes === undefined ? text(row.notes) : text(payload.notes).slice(0, 500);

    const duplicate = await repo.findPlanItemByTrade(row.projectId, trade);
    if (duplicate && duplicate.id !== planItemId) fail(409, `${trade} is already in the workforce plan`);

    const updated = await repo.updatePlanItem(planItemId, { trade, plannedWorkers, notes });
    return mapPlan(updated, []);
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
};
