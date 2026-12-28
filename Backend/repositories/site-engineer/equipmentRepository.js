import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma.js";

const EQUIPMENT_SELECT = `
  e.id,
  e.code,
  e.name,
  e.model,
  e.category,
  e.ownership,
  e."supplierName",
  e."projectId",
  e."projectName",
  e.status,
  e."serialOrPlate",
  e."currentHourMeter",
  e."nextServiceHours",
  e.condition,
  e.notes,
  e."updatedAt"
`;

export const seEquipmentRepository = {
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

  async findProjectEquipment(projectId) {
    return prisma.$queryRaw`
      SELECT ${Prisma.raw(EQUIPMENT_SELECT)}
      FROM equipment e
      WHERE e."projectId" = ${projectId}
      ORDER BY e.name ASC
    `;
  },

  async findEquipmentById(equipmentId) {
    const rows = await prisma.$queryRaw`
      SELECT ${Prisma.raw(EQUIPMENT_SELECT)}
      FROM equipment e
      WHERE e.id = ${equipmentId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findProjectHistory(projectId, limit = 60) {
    return prisma.$queryRaw`
      SELECT l.id,
             l."equipmentId",
             l.status,
             l.condition,
             l."hourMeter",
             l.notes,
             l."createdAt",
             e.code AS "equipmentCode",
             e.name AS "equipmentName",
             u."fullName" AS "recordedByName"
      FROM equipment_status_logs l
      JOIN equipment e ON e.id = l."equipmentId"
      LEFT JOIN users u ON u.id = l."recordedById"
      WHERE l."projectId" = ${projectId}
      ORDER BY l."createdAt" DESC
      LIMIT ${Number(limit)}
    `;
  },

  async updateEquipmentStatus({ equipmentId, projectId, status, condition, hourMeter, notes, recordedById }) {
    await prisma.$transaction(async (tx) => {
      await tx.equipment.update({
        where: { id: equipmentId },
        data: {
          status,
          ...(condition ? { condition } : {}),
          ...(hourMeter !== null && hourMeter !== undefined ? { currentHourMeter: hourMeter } : {}),
        },
      });

      await tx.$executeRaw`
        INSERT INTO equipment_status_logs (
          id, "equipmentId", "projectId", status, condition, "hourMeter",
          notes, "recordedById", "createdAt"
        ) VALUES (
          ${randomUUID()}, ${equipmentId}, ${projectId}, ${status}, ${condition || null},
          ${hourMeter ?? null}, ${notes || null}, ${recordedById}, CURRENT_TIMESTAMP
        )
      `;
    });

    return this.findEquipmentById(equipmentId);
  },

  async insertEquipmentRequest(data) {
    return prisma.equipmentRequest.create({
      data,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
        requestedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  async findMyEquipmentRequests(engineerId) {
    return prisma.equipmentRequest.findMany({
      where: { requestedById: engineerId },
      orderBy: { createdAt: "desc" },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        allocatedEquipment: {
          select: { id: true, code: true, name: true, ownership: true, status: true },
        },
      },
    });
  },

  async findMyEquipmentRequestById(requestId, engineerId) {
    return prisma.equipmentRequest.findFirst({
      where: { id: requestId, requestedById: engineerId },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
      },
    });
  },

  async createUsageLog(data) {
    const id = randomUUID();
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO equipment_usage_logs (
          id, "equipmentId", "projectId", "activityDate", "operatingHours",
          "fuelConsumedLiters", "activityId", "activityName", "operatorName",
          remarks, "loggedById", condition, createdAt
        ) VALUES (
          ${id}, ${data.equipmentId}, ${data.projectId}, ${data.activityDate}, ${data.operatingHours},
          ${data.fuelConsumedLiters || null}, ${data.activityId || null}, ${data.activityName || null},
          ${data.operatorName || null}, ${data.remarks || null}, ${data.loggedById}, ${data.condition || null}, CURRENT_TIMESTAMP
        )
      `;
      if (data.hourMeterOut !== null && data.hourMeterOut !== undefined) {
        await tx.$executeRaw`
          UPDATE equipment SET "currentHourMeter" = ${data.hourMeterOut}, "operatingHours" = COALESCE("operatingHours",0) + ${data.operatingHours || 0}, "updatedAt" = CURRENT_TIMESTAMP
          WHERE id = ${data.equipmentId}
        `;
      }
      await tx.$executeRaw`
        INSERT INTO equipment_status_logs (id, "equipmentId", "projectId", status, condition, "hourMeter", notes, "recordedById", "createdAt")
        VALUES (${randomUUID()}, ${data.equipmentId}, ${data.projectId}, 'IN_USE', ${data.condition || null},
                ${data.hourMeterOut || null}, ${data.remarks || "Usage logged"}, ${data.loggedById}, CURRENT_TIMESTAMP)
      `;
    });
    return id;
  },

  async listUsageLogs(projectId, { equipmentId, activityId, dateFrom, dateTo } = {}) {
    const conditions = [Prisma.sql`u."projectId" = ${projectId}`];
    if (equipmentId) conditions.push(Prisma.sql`u."equipmentId" = ${equipmentId}`);
    if (activityId) conditions.push(Prisma.sql`u."activityId" = ${activityId}`);
    if (dateFrom) conditions.push(Prisma.sql`u."activityDate" >= ${dateFrom}::date`);
    if (dateTo) conditions.push(Prisma.sql`u."activityDate" <= ${dateTo}::date`);
    const where = Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
    return prisma.$queryRaw`
      SELECT u.id, u."equipmentId", u."projectId", u."activityDate", u."operatingHours",
             u."fuelConsumedLiters", u."activityId", u."activityName", u."operatorName",
             u.remarks, u."loggedById", u."createdAt", u.condition,
             e.code AS "equipmentCode", e.name AS "equipmentName", e.category,
             act.title AS "activityTitle"
      FROM equipment_usage_logs u
      JOIN equipment e ON e.id = u."equipmentId"
      LEFT JOIN activities act ON act.id = u."activityId"
      ${where}
      ORDER BY u."activityDate" DESC, u."createdAt" DESC
      LIMIT 500
    `;
  },
};
