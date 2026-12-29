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
  e."supplierContact",
  e."rentalRateDailyETB",
  e."hourlyRate",
  e."rentalStartDate",
  e."rentalEndDate",
  e."rentalCostTotal",
  e."operatingCostTotal",
  e."assignedActivityId",
  e."assignedActivityName",
  e."arrivalDate",
  e."initialCondition",
  e."operatingHours",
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
        location: true,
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
      SELECT ${Prisma.raw(EQUIPMENT_SELECT)},
             p."projectManagerId"
      FROM equipment e
      LEFT JOIN projects p ON p.id = e."projectId"
      WHERE e.id = ${equipmentId}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findProjectAllocations(projectId) {
    return prisma.$queryRaw`
      SELECT a.id, a."equipmentId", a."projectId", a."activityId", a."requestId",
             a."startDate", a."endDate", a.status, a."allocatedById",
             a."handoverCondition", a."handoverNotes", a."handoverAt",
             a."returnedAt", a."returnCondition", a."finalHourMeter", a."returnNotes",
             a."batchId", COALESCE(a.quantity, 1) AS quantity, a."returnedQuantity",
             a."returnDate", a."returnReport", a."returnedById", a."createdAt", a."updatedAt",
             a."dispatchRef", a."gatePassRef", a."recipientName",
             e.code AS "equipmentCode", e.name AS "equipmentName", e.ownership,
             e.status AS "equipmentStatus", e.condition AS "equipmentCondition",
             act.title AS "activityTitle"
      FROM equipment_allocations a
      JOIN equipment e ON e.id = a."equipmentId"
      LEFT JOIN activities act ON act.id = a."activityId"
      WHERE a."projectId" = ${projectId}
      ORDER BY a."createdAt" DESC
    `;
  },

  async findEquipmentAllocations(equipmentId) {
    return prisma.$queryRaw`
      SELECT a.id, a."equipmentId", a."projectId", a."activityId", a."requestId",
             a."startDate", a."endDate", a.status, a."allocatedById",
             a."handoverCondition", a."handoverNotes", a."handoverAt",
             a."returnedAt", a."returnCondition", a."finalHourMeter", a."returnNotes",
             a."batchId", COALESCE(a.quantity, 1) AS quantity, a."returnedQuantity",
             a."returnDate", a."returnReport", a."returnedById", a."createdAt", a."updatedAt",
             a."dispatchRef", a."gatePassRef", a."recipientName",
             e.code AS "equipmentCode", e.name AS "equipmentName", e.ownership,
             e.status AS "equipmentStatus", e.condition AS "equipmentCondition",
             act.title AS "activityTitle"
      FROM equipment_allocations a
      JOIN equipment e ON e.id = a."equipmentId"
      LEFT JOIN activities act ON act.id = a."activityId"
      WHERE a."equipmentId" = ${equipmentId}
      ORDER BY a."createdAt" DESC
    `;
  },

  async findProjectActivities(projectId) {
    return prisma.activity.findMany({
      where: { projectId, status: { not: "CANCELLED" } },
      select: { id: true, title: true, status: true, plannedStartDate: true, plannedEndDate: true },
      orderBy: { title: "asc" },
    });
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
          select: {
            id: true,
            code: true,
            name: true,
            category: true,
            ownership: true,
            status: true,
            condition: true,
            supplierName: true,
            rentalRateDailyETB: true,
            hourlyRate: true,
            rentalStartDate: true,
            rentalEndDate: true,
            arrivalDate: true,
            initialCondition: true,
            serialOrPlate: true,
            finalHourMeter: true,
            returnedAt: true,
          },
        },
      },
    });
  },

  async findMyEquipmentRequestById(requestId, engineerId) {
    return prisma.equipmentRequest.findFirst({
      where: { id: requestId, requestedById: engineerId },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true, location: true } },
        allocatedEquipment: {
          select: {
            id: true,
            code: true,
            name: true,
            ownership: true,
            status: true,
            condition: true,
            hourlyRate: true,
            rentalRateDailyETB: true,
          },
        },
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
          remarks, "loggedById", condition, "startTime", "endTime", "quantityUsed",
          "usageCost", "rateApplied", "rateUnitApplied", "dailyActivityId", "createdAt"
        ) VALUES (
          ${id}, ${data.equipmentId}, ${data.projectId}, ${data.activityDate}::date, ${data.operatingHours},
          ${data.fuelConsumedLiters || null}, ${data.activityId || null}, ${data.activityName || null},
          ${data.operatorName || null}, ${data.remarks || null}, ${data.loggedById}, ${data.condition || null},
          ${data.startTime || null}, ${data.endTime || null}, ${data.quantityUsed ?? 1},
          ${data.usageCost || 0}, ${data.rateApplied ?? null}, ${data.rateUnitApplied || "HOUR"},
          ${data.dailyActivityId || null}, CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        UPDATE equipment
        SET "currentHourMeter" = COALESCE(${data.hourMeterOut ?? null}, "currentHourMeter"),
            "operatingHours" = COALESCE("operatingHours",0) + ${data.operatingHours || 0},
            "operatingCostTotal" = COALESCE("operatingCostTotal",0) + CASE WHEN ownership = 'RENTED' THEN 0 ELSE ${data.usageCost || 0} END,
            "rentalCostTotal" = CASE WHEN ownership = 'RENTED' THEN COALESCE("rentalCostTotal",0) + ${data.usageCost || 0} ELSE COALESCE("rentalCostTotal",0) END,
            condition = COALESCE(${data.condition || null}::"EquipmentCondition", condition),
            status = CASE WHEN status IN ('ON_SITE','AVAILABLE','STANDBY') THEN 'ASSIGNED' ELSE status END,
            "assignedActivityId" = COALESCE(${data.activityId || null}, "assignedActivityId"),
            "assignedActivityName" = COALESCE(${data.activityName || null}, "assignedActivityName"),
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = ${data.equipmentId}
      `;
      await tx.$executeRaw`
        INSERT INTO equipment_status_logs (id, "equipmentId", "projectId", status, condition, "hourMeter", notes, "recordedById", "createdAt")
        VALUES (${randomUUID()}, ${data.equipmentId}, ${data.projectId}, 'IN_USE', ${data.condition || null},
                ${data.hourMeterOut || null}, ${data.remarks || `Usage logged: ${data.operatingHours}h on ${data.activityName || "activity"}`}, ${data.loggedById}, CURRENT_TIMESTAMP)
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
             u."startTime", u."endTime", u."quantityUsed", u."usageCost",
             u."rateApplied", u."rateUnitApplied", u."dailyActivityId",
             e.code AS "equipmentCode", e.name AS "equipmentName", e.category, e.ownership,
             e."hourlyRate", e."rentalRateDailyETB",
             act.title AS "activityTitle"
      FROM equipment_usage_logs u
      JOIN equipment e ON e.id = u."equipmentId"
      LEFT JOIN activities act ON act.id = u."activityId"
      ${where}
      ORDER BY u."activityDate" DESC, u."createdAt" DESC
      LIMIT 500
    `;
  },

  async findUsageById(id) {
    const rows = await prisma.$queryRaw`
      SELECT u.id, u."equipmentId", u."projectId", u."activityDate", u."operatingHours",
             u."fuelConsumedLiters", u."activityId", u."activityName", u."operatorName",
             u.remarks, u."loggedById", u."createdAt", u.condition,
             u."startTime", u."endTime", u."quantityUsed", u."usageCost",
             u."rateApplied", u."rateUnitApplied", u."dailyActivityId",
             e.code AS "equipmentCode", e.name AS "equipmentName", e.category, e.ownership,
             e."hourlyRate", e."rentalRateDailyETB",
             act.title AS "activityTitle"
      FROM equipment_usage_logs u
      JOIN equipment e ON e.id = u."equipmentId"
      LEFT JOIN activities act ON act.id = u."activityId"
      WHERE u.id = ${id}
      LIMIT 1
    `;
    return rows[0] || null;
  },
};
