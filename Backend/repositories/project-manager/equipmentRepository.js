import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma.js";

const db = (tx) => tx || prisma;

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

export const pmEquipmentRepository = {
  async findManagedProjects(managerId) {
    return prisma.project.findMany({
      where: { projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, status: true },
      orderBy: { projectName: "asc" },
    });
  },

  async findManagedProject(managerId, projectId) {
    return prisma.project.findFirst({
      where: { id: projectId, projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, status: true },
    });
  },

  async findPlanItems(projectId) {
    return prisma.$queryRaw`
      SELECT id, "projectId", name, category, "plannedQuantity", notes, "updatedAt"
      FROM equipment_plan_items
      WHERE "projectId" = ${projectId}
      ORDER BY category ASC, name ASC
    `;
  },

  async findPlanItem(planItemId, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", name, category, "plannedQuantity", notes
      FROM equipment_plan_items
      WHERE id = ${planItemId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findPlanItemByName(projectId, name, tx) {
    const rows = await db(tx).$queryRaw`
      SELECT id, "projectId", name, category, "plannedQuantity", notes
      FROM equipment_plan_items
      WHERE "projectId" = ${projectId}
        AND LOWER(name) = LOWER(${name})
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async insertPlanItem({ projectId, name, category, plannedQuantity, notes, createdById }, tx) {
    const id = randomUUID();
    await db(tx).$executeRaw`
      INSERT INTO equipment_plan_items (
        id, "projectId", name, category, "plannedQuantity", notes,
        "createdById", "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${projectId}, ${name}, ${category}, ${plannedQuantity},
        ${notes || null}, ${createdById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;
    return this.findPlanItem(id, tx);
  },

  async updatePlanItem(id, { name, category, plannedQuantity, notes }, tx) {
    await db(tx).$executeRaw`
      UPDATE equipment_plan_items
      SET name = ${name},
          category = ${category},
          "plannedQuantity" = ${plannedQuantity},
          notes = ${notes || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${id}
    `;
    return this.findPlanItem(id, tx);
  },

  async deletePlanItem(id, tx) {
    await db(tx).$executeRaw`DELETE FROM equipment_plan_items WHERE id = ${id}`;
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
      SELECT ${Prisma.raw(EQUIPMENT_SELECT)},
             p."projectManagerId"
      FROM equipment e
      LEFT JOIN projects p ON p.id = e."projectId"
      WHERE e.id = ${equipmentId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findProjectHistory(projectId, limit = 80) {
    return prisma.$queryRaw`
      SELECT l.id,
             l."equipmentId",
             l."projectId",
             l.status,
             l.condition,
             l."hourMeter",
             l.notes,
             l."recordedById",
             l."createdAt",
             e.code AS "equipmentCode",
             e.name AS "equipmentName",
             e.category,
             u."fullName" AS "recordedByName"
      FROM equipment_status_logs l
      JOIN equipment e ON e.id = l."equipmentId"
      LEFT JOIN users u ON u.id = l."recordedById"
      WHERE l."projectId" = ${projectId}
      ORDER BY l."createdAt" DESC
      LIMIT ${Number(limit)}
    `;
  },

  async findEquipmentHistory(equipmentId, limit = 50) {
    return prisma.$queryRaw`
      SELECT l.id,
             l."equipmentId",
             l."projectId",
             l.status,
             l.condition,
             l."hourMeter",
             l.notes,
             l."recordedById",
             l."createdAt",
             e.code AS "equipmentCode",
             e.name AS "equipmentName",
             e.category,
             u."fullName" AS "recordedByName"
      FROM equipment_status_logs l
      JOIN equipment e ON e.id = l."equipmentId"
      LEFT JOIN users u ON u.id = l."recordedById"
      WHERE l."equipmentId" = ${equipmentId}
      ORDER BY l."createdAt" DESC
      LIMIT ${Number(limit)}
    `;
  },
};
