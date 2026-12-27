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
};
