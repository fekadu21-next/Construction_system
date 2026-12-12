import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";

export const seWorkforceRepository = {
  async findAssignedProjects(engineerId) {
    return prisma.project.findMany({
      where: {
        archivedAt: null,
        OR: [
          { siteEngineerId: engineerId },
          { projectSiteEngineers: { some: { siteEngineerId: engineerId } } },
        ],
      },
      select: { id: true, projectName: true, projectCode: true, status: true },
      orderBy: { projectName: "asc" },
    });
  },

  async findAssignedProject(engineerId, projectId) {
    return prisma.project.findFirst({
      where: {
        id: projectId,
        archivedAt: null,
        OR: [
          { siteEngineerId: engineerId },
          { projectSiteEngineers: { some: { siteEngineerId: engineerId } } },
        ],
      },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        status: true,
        projectManagerId: true,
      },
    });
  },

  async findPlanItems(projectId) {
    return prisma.$queryRaw`
      SELECT id, trade, "plannedWorkers", notes
      FROM workforce_plan_items
      WHERE "projectId" = ${projectId}
      ORDER BY trade ASC
    `;
  },

  async countProjectEmployeesByTrade(projectId) {
    return prisma.$queryRaw`
      SELECT trade, COUNT(*)::int AS "employeeCount"
      FROM employees
      WHERE "assignedProjectId" = ${projectId}
        AND status <> 'TERMINATED'
      GROUP BY trade
    `;
  },

  async listMyRegistrations(engineerId, projectId = null) {
    if (projectId) {
      return prisma.$queryRaw`
        SELECT r.id,
               r."registrationNumber",
               r."projectId",
               r."fullName",
               r.phone,
               r.trade,
               r."dailyRate",
               r.notes,
               r.status,
               r."reviewNotes",
               r."reviewedAt",
               r."employeeId",
               r."createdAt",
               p."projectName",
               e."employeeCode",
               u."fullName" AS "reviewedByName"
        FROM workforce_registrations r
        JOIN projects p ON p.id = r."projectId"
        LEFT JOIN employees e ON e.id = r."employeeId"
        LEFT JOIN users u ON u.id = r."reviewedById"
        WHERE r."requestedById" = ${engineerId}
          AND r."projectId" = ${projectId}
        ORDER BY r."createdAt" DESC
      `;
    }

    return prisma.$queryRaw`
      SELECT r.id,
             r."registrationNumber",
             r."projectId",
             r."fullName",
             r.phone,
             r.trade,
             r."dailyRate",
             r.notes,
             r.status,
             r."reviewNotes",
             r."reviewedAt",
             r."employeeId",
             r."createdAt",
             p."projectName",
             e."employeeCode",
             u."fullName" AS "reviewedByName"
      FROM workforce_registrations r
      JOIN projects p ON p.id = r."projectId"
      LEFT JOIN employees e ON e.id = r."employeeId"
      LEFT JOIN users u ON u.id = r."reviewedById"
      WHERE r."requestedById" = ${engineerId}
      ORDER BY r."createdAt" DESC
    `;
  },

  async findDuplicateRegistration(projectId, phone) {
    const rows = await prisma.$queryRaw`
      SELECT id, "registrationNumber"
      FROM workforce_registrations
      WHERE "projectId" = ${projectId}
        AND LOWER(phone) = LOWER(${phone})
        AND status <> 'REJECTED'
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async insertRegistration({
    projectId,
    requestedById,
    fullName,
    phone,
    trade,
    dailyRate,
    notes,
  }) {
    const id = randomUUID();
    const year = new Date().getFullYear();
    const registrationNumber = `WR-${year}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

    await prisma.$executeRaw`
      INSERT INTO workforce_registrations (
        id, "registrationNumber", "projectId", "requestedById", "fullName", phone,
        trade, "dailyRate", notes, status, "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${registrationNumber}, ${projectId}, ${requestedById}, ${fullName}, ${phone},
        ${trade}, ${dailyRate}, ${notes || null}, 'PENDING', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;

    return this.findRegistration(id);
  },

  async findRegistration(registrationId) {
    const rows = await prisma.$queryRaw`
      SELECT r.id,
             r."registrationNumber",
             r."projectId",
             r."fullName",
             r.phone,
             r.trade,
             r."dailyRate",
             r.notes,
             r.status,
             r."reviewNotes",
             r."reviewedAt",
             r."employeeId",
             r."createdAt",
             p."projectName",
             e."employeeCode",
             u."fullName" AS "reviewedByName"
      FROM workforce_registrations r
      JOIN projects p ON p.id = r."projectId"
      LEFT JOIN employees e ON e.id = r."employeeId"
      LEFT JOIN users u ON u.id = r."reviewedById"
      WHERE r.id = ${registrationId}
      LIMIT 1
    `;
    return rows[0] || null;
  },
};
