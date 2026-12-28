import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma.js";

const db = (tx) => tx || prisma;

export const pmWorkforceRepository = {
  /**
   * Get complete workforce assigned to Project Manager's projects
   */
  async getWorkforce(managerId, { projectId, trade, status, search } = {}) {
    // 1. Get all PM's assigned projects
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: { id: true, projectName: true, projectCode: true },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return {
        workers: [],
        summary: {
          totalWorkers: 0,
          activeOnSiteToday: 0,
          onLeaveToday: 0,
          availableOffDuty: 0,
          tradeBreakdown: {},
        },
        projects: [],
      };
    }

    const targetProjectIds = projectId ? [projectId] : allowedProjectIds;

    // Start of today (UTC / local midnight)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // 2. Fetch workers assigned to these projects
    const workersDb = await prisma.employees.findMany({
      where: {
        assignedProjectId: { in: targetProjectIds },
        ...(trade ? { trade } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: "insensitive" } },
                { employeeCode: { contains: search, mode: "insensitive" } },
                { phone: { contains: search, mode: "insensitive" } },
                { trade: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        assignedProject: {
          select: { id: true, projectName: true, projectCode: true },
        },
        attendanceLogs: {
          where: {
            date: {
              gte: today,
              lt: tomorrow,
            },
          },
          take: 1,
        },
        leaveRequests: {
          where: {
            status: "APPROVED",
            startDate: { lte: today },
            endDate: { gte: today },
          },
          take: 1,
        },
      },
      orderBy: { fullName: "asc" },
    });

    // 3. Process workers and compute live availability
    let activeOnSiteToday = 0;
    let onLeaveToday = 0;
    let availableOffDuty = 0;
    const tradeBreakdown = {};

    const workers = workersDb.map((w) => {
      // Tally trades
      tradeBreakdown[w.trade] = (tradeBreakdown[w.trade] || 0) + 1;

      // Determine availability
      let availability = "AVAILABLE"; // Default: off duty / available
      let availabilityLabel = "Off Duty / Available";
      let todayAttendance = null;

      if (w.leaveRequests && w.leaveRequests.length > 0) {
        availability = "ON_LEAVE";
        availabilityLabel = "On Approved Leave";
        onLeaveToday++;
      } else if (w.attendanceLogs && w.attendanceLogs.length > 0) {
        const att = w.attendanceLogs[0];
        todayAttendance = {
          status: att.status,
          checkInTime: att.checkInTime,
          checkOutTime: att.checkOutTime,
          workHours: Number(att.workHours || 8),
          overtimeHours: Number(att.overtimeHours || 0),
        };

        if (att.status === "PRESENT" || att.status === "LATE") {
          availability = "ACTIVE_ON_SITE";
          availabilityLabel = att.status === "LATE" ? "On Site (Late Check-in)" : "Active On Site";
          activeOnSiteToday++;
        } else if (att.status === "EXCUSED" || att.status === "ON_LEAVE") {
          availability = "ON_LEAVE";
          availabilityLabel = "Excused / On Leave";
          onLeaveToday++;
        } else {
          availability = "ABSENT";
          availabilityLabel = "Absent";
        }
      } else {
        availableOffDuty++;
      }

      return {
        id: w.id,
        employeeCode: w.employeeCode,
        fullName: w.fullName,
        phone: w.phone,
        email: w.email,
        trade: w.trade,
        employmentType: w.employmentType,
        dailyRate: Number(w.dailyRate || 0),
        monthlySalary: Number(w.monthlySalary || 0),
        currency: w.currency || "ETB",
        status: w.status,
        assignedProjectId: w.assignedProjectId,
        project: w.assignedProject,
        availability,
        availabilityLabel,
        todayAttendance,
      };
    });

    // Filter by availability status if requested
    const filteredWorkers = status
      ? workers.filter((w) => w.availability === status || w.status === status)
      : workers;

    return {
      workers: filteredWorkers,
      summary: {
        totalWorkers: workers.length,
        activeOnSiteToday,
        onLeaveToday,
        availableOffDuty,
        tradesCount: Object.keys(tradeBreakdown).length,
        tradeBreakdown,
      },
      projects: pmProjects,
    };
  },

  async findManagedProjects(managerId) {
    return prisma.project.findMany({
      where: { projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, status: true, currency: true },
      orderBy: { projectName: "asc" },
    });
  },

  async findManagedProject(managerId, projectId) {
    return prisma.project.findFirst({
      where: { id: projectId, projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, status: true, currency: true },
    });
  },

  async findPlanItems(projectId) {
    return prisma.$queryRaw`
      SELECT id, "projectId", trade, "plannedWorkers", notes, "updatedAt"
      FROM workforce_plan_items
      WHERE "projectId" = ${projectId}
      ORDER BY trade ASC
    `;
  },

  async findPlanItem(planItemId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", trade, "plannedWorkers", notes
      FROM workforce_plan_items
      WHERE id = ${planItemId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findPlanItemByTrade(projectId, trade, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", trade, "plannedWorkers", notes
      FROM workforce_plan_items
      WHERE "projectId" = ${projectId}
        AND LOWER(trade) = LOWER(${trade})
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async insertPlanItem({ projectId, trade, plannedWorkers, notes, createdById }, tx) {
    const id = randomUUID();
    await db(tx).$executeRaw`
      INSERT INTO workforce_plan_items (
        id, "projectId", trade, "plannedWorkers", notes, "createdById", "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${projectId}, ${trade}, ${plannedWorkers}, ${notes || null},
        ${createdById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;
    return this.findPlanItem(id, tx);
  },

  async updatePlanItem(id, { trade, plannedWorkers, notes }, tx) {
    await db(tx).$executeRaw`
      UPDATE workforce_plan_items
      SET trade = ${trade},
          "plannedWorkers" = ${plannedWorkers},
          notes = ${notes || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${id}
    `;
    return this.findPlanItem(id, tx);
  },

  async deletePlanItem(id, tx) {
    await db(tx).$executeRaw`DELETE FROM workforce_plan_items WHERE id = ${id}`;
  },

  async listRegistrations(projectId) {
    return prisma.$queryRaw`
      SELECT r.id,
             r."registrationNumber",
             r."projectId",
             r."requestedById",
             r."fullName",
             r.phone,
             r.trade,
             r."dailyRate",
             r.notes,
             r.status,
             r."reviewedById",
             r."reviewedAt",
             r."reviewNotes",
             r."employeeId",
             r."createdAt",
             u."fullName" AS "requestedByName",
             rv."fullName" AS "reviewedByName",
             e."employeeCode"
      FROM workforce_registrations r
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN users rv ON rv.id = r."reviewedById"
      LEFT JOIN employees e ON e.id = r."employeeId"
      WHERE r."projectId" = ${projectId}
      ORDER BY r."createdAt" DESC
    `;
  },

  async findRegistration(registrationId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT r.id,
             r."registrationNumber",
             r."projectId",
             r."requestedById",
             r."fullName",
             r.phone,
             r.trade,
             r."dailyRate",
             r.notes,
             r.status,
             r."employeeId",
             r."createdAt",
             p."projectManagerId",
             p."projectName",
             u."fullName" AS "requestedByName",
             e."employeeCode"
      FROM workforce_registrations r
      JOIN projects p ON p.id = r."projectId"
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN employees e ON e.id = r."employeeId"
      WHERE r.id = ${registrationId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async lockRegistration(registrationId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT r.id, r.status, r."projectId", r."requestedById", r."fullName",
             p."projectManagerId"
      FROM workforce_registrations r
      JOIN projects p ON p.id = r."projectId"
      WHERE r.id = ${registrationId}
      FOR UPDATE OF r
    `;
    return rows[0] || null;
  },

  async findDuplicateRegistration(projectId, phone, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "registrationNumber"
      FROM workforce_registrations
      WHERE "projectId" = ${projectId}
        AND LOWER(phone) = LOWER(${phone})
        AND status <> 'REJECTED'
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async markRegistrationReviewed(
    { registrationId, status, reviewerId, reviewNotes, employeeId },
    tx
  ) {
    await db(tx).$executeRaw`
      UPDATE workforce_registrations
      SET status = ${status},
          "reviewedById" = ${reviewerId},
          "reviewedAt" = CURRENT_TIMESTAMP,
          "reviewNotes" = ${reviewNotes || null},
          "employeeId" = ${employeeId || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${registrationId}
    `;
  },

  async generateEmployeeCode(tx) {
    const rows = await db(tx).$queryRaw`
      SELECT "employeeCode"
      FROM employees
      WHERE "employeeCode" LIKE 'EMP-%'
    `;
    let maxNum = 0;
    for (const row of rows) {
      const match = String(row.employeeCode || "").match(/^EMP-(\d+)$/);
      if (match) maxNum = Math.max(maxNum, parseInt(match[1], 10));
    }
    return `EMP-${String(maxNum + 1).padStart(4, "0")}`;
  },

  async findPlanItemsExtended(projectId) {
    return prisma.$queryRaw`
      SELECT id, "projectId", trade, "plannedWorkers", "estimatedDailyRate", "startDate", "endDate",
             "milestoneId", "activityId", status, notes, "updatedAt"
      FROM workforce_plan_items
      WHERE "projectId" = ${projectId}
      ORDER BY trade ASC
    `;
  },

  async listAssignments(projectId, { activityId, trade, status } = {}) {
    return prisma.$queryRaw`
      SELECT a.id, a."projectId", a."activityId", a."employeeId", a.trade, a."startDate", a."endDate",
             a."dailyRate", a.notes, a."assignedById", a."createdAt", a."updatedAt",
             e."employeeCode", e."fullName", e.phone, e.status AS "employeeStatus",
             act.title AS "activityTitle"
      FROM workforce_assignments a
      JOIN employees e ON e.id = a."employeeId"
      LEFT JOIN activities act ON act.id = a."activityId"
      WHERE a."projectId" = ${projectId}
      ${activityId ? Prisma.sql`AND a."activityId" = ${activityId}` : Prisma.empty}
      ${trade ? Prisma.sql`AND LOWER(a.trade) = LOWER(${trade})` : Prisma.empty}
      ORDER BY e."fullName" ASC
    `;
  },

  async findAssignment(assignmentId) {
    const rows = await prisma.$queryRaw`
      SELECT a.id, a."projectId", a."activityId", a."employeeId", a.trade, a."startDate", a."endDate",
             a."dailyRate", a.notes, a."assignedById", a."createdAt", a."updatedAt",
             e."employeeCode", e."fullName", e.phone, e.status AS "employeeStatus",
             act.title AS "activityTitle"
      FROM workforce_assignments a
      JOIN employees e ON e.id = a."employeeId"
      LEFT JOIN activities act ON act.id = a."activityId"
      WHERE a.id = ${assignmentId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findAssignmentByEmployeeProject(employeeId, projectId, activityId = null) {
    const rows = await prisma.$queryRaw`
      SELECT id FROM workforce_assignments
      WHERE "employeeId" = ${employeeId}
        AND "projectId" = ${projectId}
        AND "activityId" IS NOT DISTINCT FROM ${activityId || null}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async insertAssignment({ projectId, activityId, employeeId, trade, startDate, endDate, dailyRate, notes, assignedById }, tx) {
    const id = randomUUID();
    await db(tx).$executeRaw`
      INSERT INTO workforce_assignments (
        id, "projectId", "activityId", "employeeId", trade, "startDate", "endDate",
        "dailyRate", notes, "assignedById", "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${projectId}, ${activityId || null}, ${employeeId}, ${trade},
        ${startDate}::date, ${endDate || null}::date, ${dailyRate || null}, ${notes || null},
        ${assignedById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;
    return this.findAssignment(id);
  },

  async updateAssignment(assignmentId, { activityId, trade, startDate, endDate, dailyRate, notes }, tx) {
    await db(tx).$executeRaw`
      UPDATE workforce_assignments
      SET "activityId" = ${activityId || null},
          trade = ${trade},
          "startDate" = ${startDate}::date,
          "endDate" = ${endDate || null}::date,
          "dailyRate" = ${dailyRate || null},
          notes = ${notes || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${assignmentId}
    `;
    return this.findAssignment(assignmentId);
  },

  async deleteAssignment(assignmentId, tx) {
    await db(tx).$executeRaw`DELETE FROM workforce_assignments WHERE id = ${assignmentId}`;
  },

  async listResourceRequests(projectId, { status, type } = {}) {
    return prisma.$queryRaw`
      SELECT r.id, r."requestNumber", r."projectId", r."activityId", r."requestedById", r.reason, r.status,
             r."startDate", r."endDate", r.priority, r."reviewedById", r."reviewedAt", r."reviewNotes",
             r."createdAt", r."updatedAt",
             u."fullName" AS "requestedByName",
             act.title AS "activityTitle",
             (SELECT COUNT(*) FROM "resource_request_items" ri WHERE ri."resourceRequestId" = r.id) AS itemCount
      FROM resource_requests r
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN activities act ON act.id = r."activityId"
      WHERE r."projectId" = ${projectId}
        ${type ? Prisma.sql`AND EXISTS (
          SELECT 1 FROM "resource_request_items" ri
          WHERE ri."resourceRequestId" = r.id AND UPPER(ri.type) = UPPER(${type})
        )` : Prisma.empty}
        ${status ? Prisma.sql`AND r.status = ${status}` : Prisma.empty}
      ORDER BY r."createdAt" DESC
    `;
  },

  async findResourceRequest(requestId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT r.id, r."requestNumber", r."projectId", r."activityId", r."requestedById", r.reason, r.status,
             r."startDate", r."endDate", r.priority, r."reviewedById", r."reviewedAt", r."reviewNotes",
             r."createdAt", r."updatedAt",
             u."fullName" AS "requestedByName",
             act.title AS "activityTitle",
             p."projectName", p."projectManagerId"
      FROM resource_requests r
      LEFT JOIN users u ON u.id = r."requestedById"
      LEFT JOIN activities act ON act.id = r."activityId"
      JOIN projects p ON p.id = r."projectId"
      WHERE r.id = ${requestId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async listResourceRequestItems(requestId) {
    return prisma.$queryRaw`
      SELECT id, "resourceRequestId", type, "resourceId", "resourceName", unit,
             "requestedQuantity", "approvedQuantity", status, "createdAt", "updatedAt"
      FROM resource_request_items
      WHERE "resourceRequestId" = ${requestId}
      ORDER BY "createdAt" ASC
    `;
  },

  async markResourceRequestReviewed({ requestId, status, reviewerId, reviewNotes }, tx) {
    await db(tx).$executeRaw`
      UPDATE resource_requests
      SET status = ${status},
          "reviewedById" = ${reviewerId},
          "reviewedAt" = CURRENT_TIMESTAMP,
          "reviewNotes" = ${reviewNotes || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${requestId}
    `;
  },

  async markResourceRequestItemsReviewed(requestId, items, tx) {
    for (const item of items) {
      await db(tx).$executeRaw`
        UPDATE resource_request_items
        SET "approvedQuantity" = ${item.approvedQuantity || 0},
            status = ${item.status || 'PENDING'},
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = ${item.id} AND "resourceRequestId" = ${requestId}
      `;
    }
  },

  async getAttendance(projectId, { date, employeeId, trade } = {}) {
    return prisma.$queryRaw`
      SELECT a.id, a."employeeId", a.date, a.status, a."checkInTime", a."checkOutTime",
             a."workHours", a."overtimeHours", a.notes, a."recordedById", a."createdAt",
             e."employeeCode", e."fullName", e.trade, e.phone
      FROM attendances a
      JOIN employees e ON e.id = a."employeeId"
      WHERE e."assignedProjectId" = ${projectId}
      ${date ? Prisma.sql`AND a.date = ${date}::date` : Prisma.empty}
      ${employeeId ? Prisma.sql`AND a."employeeId" = ${employeeId}` : Prisma.empty}
      ${trade ? Prisma.sql`AND LOWER(e.trade) = LOWER(${trade})` : Prisma.empty}
      ORDER BY a.date DESC, e."fullName" ASC
    `;
  },
};
