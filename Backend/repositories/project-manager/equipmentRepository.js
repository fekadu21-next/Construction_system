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

const EQUIPMENT_FULL_SELECT = `
  e.id,
  e.code,
  e.name,
  e.model,
  e.category,
  e.ownership,
  e."supplierId",
  e."supplierName",
  e."supplierContact",
  e."rentalRateDailyETB",
  e."internalCostPerDayETB",
  e."rentalStartDate",
  e."rentalEndDate",
  e."agreementRef",
  e."rentalTransportationCost",
  e."fuelPricePerLiter",
  e."projectId",
  e."projectName",
  e.status,
  e."serialOrPlate",
  e."currentHourMeter",
  e."nextServiceHours",
  e."fuelRateType",
  e.condition,
  e.notes,
  e."returnedAt",
  e."finalHourMeter",
  e."offHireCertificateRef",
  e."returnInspectionNotes",
  e."createdById",
  e."createdAt",
  e."updatedAt",
  e."assignedActivityId",
  e."assignedActivityName",
  e."operatorName",
  e."operatingHours",
  e."hourlyRate",
  e."rentalCostTotal",
  e."operatingCostTotal",
  e."arrivalDate",
  e."initialCondition"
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

  async findInventory(projectId, { category, status, condition, ownership } = {}) {
    const conditions = [];
    if (projectId) conditions.push(Prisma.sql`e."projectId" = ${projectId}`);
    if (category) conditions.push(Prisma.sql`e.category::text = ${category}`);
    if (status) conditions.push(Prisma.sql`e.status::text = ${status}`);
    if (condition) conditions.push(Prisma.sql`e.condition::text = ${condition}`);
    if (ownership) conditions.push(Prisma.sql`e.ownership::text = ${ownership}`);
    const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
    return prisma.$queryRaw`
      SELECT ${Prisma.raw(EQUIPMENT_FULL_SELECT)}
      FROM equipment e
      ${where}
      ORDER BY e.ownership ASC, e.name ASC
    `;
  },

  async registerEquipment(data) {
    const id = randomUUID();
    const code = data.code || `EQ-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    await prisma.$executeRaw`
      INSERT INTO equipment (
        id, code, name, model, category, ownership,
        "supplierId", "supplierName", "supplierContact",
        "rentalRateDailyETB", "internalCostPerDayETB",
        "rentalStartDate", "rentalEndDate", "agreementRef", "rentalTransportationCost", "fuelPricePerLiter",
        "projectId", "projectName", status, "serialOrPlate",
        "currentHourMeter", "nextServiceHours", "fuelRateType", condition, notes,
        "createdById", "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${code}, ${data.name}, ${data.model || null}, ${data.category}, ${data.ownership || "COMPANY_OWNED"},
        ${data.supplierId || null}, ${data.supplierName || null}, ${data.supplierContact || null},
        ${data.rentalRateDailyETB || null}, ${data.internalCostPerDayETB || null},
        ${data.rentalStartDate || null}, ${data.rentalEndDate || null}, ${data.agreementRef || null},
        ${data.rentalTransportationCost || null}, ${data.fuelPricePerLiter || null},
        ${data.projectId || null}, ${data.projectName || null}, ${data.status || "AVAILABLE"}, ${data.serialOrPlate || null},
        ${data.currentHourMeter || null}, ${data.nextServiceHours || null}, ${data.fuelRateType || "DRY_RATE"},
        ${data.condition || "GOOD"}, ${data.notes || null},
        ${data.createdById || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;
    return this.findEquipmentById(id);
  },

  async updateEquipment(equipmentId, data) {
    const existing = await this.findEquipmentById(equipmentId);
    if (!existing) return null;
    const code = data.code === undefined ? existing.code : data.code;
    await prisma.$executeRaw`
      UPDATE equipment SET
        name = ${data.name ?? existing.name},
        model = ${data.model === undefined ? existing.model : data.model},
        category = ${data.category ?? existing.category},
        ownership = ${data.ownership ?? existing.ownership},
        "supplierName" = ${data.supplierName === undefined ? existing.supplierName : data.supplierName},
        "supplierContact" = ${data.supplierContact === undefined ? existing.supplierContact : data.supplierContact},
        "rentalRateDailyETB" = ${data.rentalRateDailyETB === undefined ? existing.rentalRateDailyETB : data.rentalRateDailyETB},
        "rentalStartDate" = ${data.rentalStartDate === undefined ? existing.rentalStartDate : data.rentalStartDate},
        "rentalEndDate" = ${data.rentalEndDate === undefined ? existing.rentalEndDate : data.rentalEndDate},
        "agreementRef" = ${data.agreementRef === undefined ? existing.agreementRef : data.agreementRef},
        "rentalTransportationCost" = ${data.rentalTransportationCost === undefined ? existing.rentalTransportationCost : data.rentalTransportationCost},
        "fuelPricePerLiter" = ${data.fuelPricePerLiter === undefined ? existing.fuelPricePerLiter : data.fuelPricePerLiter},
        "projectId" = ${data.projectId === undefined ? existing.projectId : data.projectId},
        "projectName" = ${data.projectName === undefined ? existing.projectName : data.projectName},
        status = ${data.status ?? existing.status},
        "serialOrPlate" = ${data.serialOrPlate === undefined ? existing.serialOrPlate : data.serialOrPlate},
        "currentHourMeter" = ${data.currentHourMeter === undefined ? existing.currentHourMeter : data.currentHourMeter},
        "nextServiceHours" = ${data.nextServiceHours === undefined ? existing.nextServiceHours : data.nextServiceHours},
        condition = ${data.condition ?? existing.condition},
        notes = ${data.notes === undefined ? existing.notes : data.notes},
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${equipmentId}
    `;
    return this.findEquipmentById(equipmentId);
  },

  async listAllocations(projectId, { status, equipmentId, activityId } = {}) {
    const conditions = [Prisma.sql`a."projectId" = ${projectId}`];
    if (status) conditions.push(Prisma.sql`a.status = ${status}`);
    if (equipmentId) conditions.push(Prisma.sql`a."equipmentId" = ${equipmentId}`);
    if (activityId) conditions.push(Prisma.sql`a."activityId" = ${activityId}`);
    const where = Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
    return prisma.$queryRaw`
      SELECT a.id, a."equipmentId", a."projectId", a."activityId", a."requestId",
             a."startDate", a."endDate", a.status, a."allocatedById",
             a."handoverCondition", a."handoverNotes", a."handoverAt",
             a."returnedAt", a."returnCondition", a."finalHourMeter", a."returnNotes",
             a."createdAt", a."updatedAt",
             e.code AS "equipmentCode", e.name AS "equipmentName", e.model AS "equipmentModel",
             e.category, e.ownership, e.status AS "equipmentStatus", e.condition AS "equipmentCondition",
             e."serialOrPlate", act.title AS "activityTitle"
      FROM equipment_allocations a
      JOIN equipment e ON e.id = a."equipmentId"
      LEFT JOIN activities act ON act.id = a."activityId"
      ${where}
      ORDER BY a."createdAt" DESC
    `;
  },

  async findOverlapConflict(equipmentId, startDate, endDate, excludeAllocationId = null) {
    const rows = await prisma.$queryRaw`
      SELECT id FROM equipment_allocations
      WHERE "equipmentId" = ${equipmentId}
        AND status = 'ACTIVE'
        AND (${excludeAllocationId}::text IS NULL OR id <> ${excludeAllocationId})
        AND "startDate" < ${endDate}
        AND "endDate" > ${startDate}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async createAllocation({ equipmentId, projectId, activityId, requestId, startDate, endDate, allocatedById, handoverCondition, handoverNotes }) {
    const id = randomUUID();
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO equipment_allocations (
          id, "equipmentId", "projectId", "activityId", requestId,
          startDate, endDate, status, "allocatedById",
          "handoverCondition", "handoverNotes", "handoverAt", createdAt, updatedAt
        ) VALUES (
          ${id}, ${equipmentId}, ${projectId}, ${activityId || null}, ${requestId || null},
          ${startDate}, ${endDate}, 'ACTIVE', ${allocatedById || null},
          ${handoverCondition || null}, ${handoverNotes || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        UPDATE equipment SET status = 'ASSIGNED', "updatedAt" = CURRENT_TIMESTAMP WHERE id = ${equipmentId}
      `;
      await tx.$executeRaw`
        INSERT INTO equipment_status_logs (id, "equipmentId", "projectId", status, condition, "hourMeter", notes, "recordedById", "createdAt")
        VALUES (${randomUUID()}, ${equipmentId}, ${projectId}, 'ASSIGNED', NULL, NULL,
                ${handoverNotes || `Allocated to activity ${activityId || "unassigned"}`}, ${allocatedById || null}, CURRENT_TIMESTAMP)
      `;
    });
    return (await this.listAllocations(projectId)).find((row) => row.id === id) || null;
  },

  async reassignAllocation(allocationId, { activityId, startDate, endDate }) {
    const current = await prisma.$queryRaw`
      SELECT * FROM equipment_allocations WHERE id = ${allocationId} LIMIT 1
    `;
    if (!current[0]) return null;
    const conflict = await this.findOverlapConflict(current[0].equipmentId, startDate, endDate, allocationId);
    if (conflict) return { conflict: true };
    await prisma.$executeRaw`
      UPDATE equipment_allocations
      SET "activityId" = ${activityId || null}, startDate = ${startDate}, endDate = ${endDate}, "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${allocationId}
    `;
    return (await this.listAllocations(current[0].projectId)).find((row) => row.id === allocationId) || null;
  },

  async releaseAllocation(allocationId, { returnCondition, finalHourMeter, returnNotes, returnToSupplier = false } = {}) {
    const current = await prisma.$queryRaw`
      SELECT a.*, e.ownership, e."projectId" AS equipmentProjectId
      FROM equipment_allocations a
      JOIN equipment e ON e.id = a."equipmentId"
      WHERE a.id = ${allocationId} LIMIT 1
    `;
    if (!current[0]) return null;
    const row = current[0];
    const broken = returnCondition && ["NEEDS_REPAIR", "DAMAGED"].includes(returnCondition);
    const newStatus = returnToSupplier ? "RETURNED" : broken ? "MAINTENANCE" : "AVAILABLE";
    await prisma.$executeRaw`
      UPDATE equipment_allocations
      SET status = 'RETURNED', returnedAt = CURRENT_TIMESTAMP,
          "returnCondition" = ${returnCondition || null}, "finalHourMeter" = ${finalHourMeter || null},
          "returnNotes" = ${returnNotes || null}, "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${allocationId}
    `;
    await prisma.$executeRaw`
      UPDATE equipment
      SET status = ${newStatus},
          "returnedAt" = CASE WHEN ${returnToSupplier} THEN COALESCE(returnedAt, CURRENT_TIMESTAMP) ELSE returnedAt END,
          "finalHourMeter" = ${finalHourMeter || null},
          "offHireCertificateRef" = CASE WHEN ${returnToSupplier} THEN COALESCE("offHireCertificateRef", 'OFFHIRE-' || LEFT(${id}, 8)) ELSE "offHireCertificateRef" END,
          "returnInspectionNotes" = ${returnNotes || null},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${row.equipmentId}
    `;
    await prisma.$executeRaw`
      INSERT INTO equipment_status_logs (id, "equipmentId", "projectId", status, condition, "hourMeter", notes, "recordedById", "createdAt")
      VALUES (${randomUUID()}, ${row.equipmentId}, ${row.projectId}, ${newStatus}, ${returnCondition || null},
              ${finalHourMeter || null}, ${returnNotes || `Released from allocation`}, NULL, CURRENT_TIMESTAMP)
    `;
    return (await this.listAllocations(row.projectId)).find((x) => x.id === allocationId) || null;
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
    return (await this.listUsageLogs(data.projectId)).find((row) => row.id === id) || null;
  },

  async listMaintenances(projectId, { status, equipmentId, severity } = {}) {
    const conditions = [Prisma.sql`m."projectId" = ${projectId}`];
    if (status) conditions.push(Prisma.sql`m.status = ${status}`);
    if (equipmentId) conditions.push(Prisma.sql`m."equipmentId" = ${equipmentId}`);
    if (severity) conditions.push(Prisma.sql`m.severity = ${severity}`);
    const where = Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
    return prisma.$queryRaw`
      SELECT m.id, m."maintenanceNumber", m."equipmentId", m."projectId", m."reportDate",
             m."issueType", m.severity, m.description, m."breakdownCause", m."actionTaken",
             m.status, m."downtimeHours", m."estimatedCost", m."actualCost",
             m."repairDate", m."repairedBy", m."reportedById", m.notes, m."createdAt", m."updatedAt",
             e.code AS "equipmentCode", e.name AS "equipmentName", e.category,
             u."fullName" AS "reportedByName"
      FROM equipment_maintenances m
      JOIN equipment e ON e.id = m."equipmentId"
      LEFT JOIN users u ON u.id = m."reportedById"
      ${where}
      ORDER BY m."reportDate" DESC, m."createdAt" DESC
      LIMIT 300
    `;
  },

  async createMaintenance(data) {
    const id = randomUUID();
    const maintenanceNumber = `MNT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO equipment_maintenances (
          id, "maintenanceNumber", "equipmentId", "projectId", "reportDate",
          "issueType", severity, description, "breakdownCause", "actionTaken",
          status, "downtimeHours", "estimatedCost", "actualCost", "repairDate",
          "repairedBy", "reportedById", notes, createdAt, updatedAt
        ) VALUES (
          ${id}, ${maintenanceNumber}, ${data.equipmentId}, ${data.projectId}, ${data.reportDate || CURRENT_TIMESTAMP},
          ${data.issueType || "BREAKDOWN"}, ${data.severity || "MEDIUM"}, ${data.description},
          ${data.breakdownCause || null}, ${data.actionTaken || null},
          ${data.status || "REPORTED"}, ${data.downtimeHours || 0}, ${data.estimatedCost || null},
          ${data.actualCost || null}, ${data.repairDate || null}, ${data.repairedBy || null},
          ${data.reportedById}, ${data.notes || null}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;
      if (data.status === "REPORTED" || data.status === "OPEN") {
        await tx.$executeRaw`
          UPDATE equipment SET status = 'UNDER_MAINTENANCE', "updatedAt" = CURRENT_TIMESTAMP WHERE id = ${data.equipmentId}
        `;
      }
      await tx.$executeRaw`
        INSERT INTO equipment_status_logs (id, "equipmentId", "projectId", status, condition, "hourMeter", notes, "recordedById", "createdAt")
        VALUES (${randomUUID()}, ${data.equipmentId}, ${data.projectId}, 'MAINTENANCE', NULL, NULL,
                ${data.description || "Maintenance reported"}, ${data.reportedById}, CURRENT_TIMESTAMP)
      `;
    });
    return (await this.listMaintenances(data.projectId)).find((row) => row.id === id) || null;
  },

  async resolveMaintenance(maintenanceId, { status, actionTaken, actualCost, repairDate, repairedBy } = {}) {
    const current = await prisma.$queryRaw`SELECT * FROM equipment_maintenances WHERE id = ${maintenanceId} LIMIT 1`;
    if (!current[0]) return null;
    const row = current[0];
    const newStatus = status || "RESOLVED";
    await prisma.$executeRaw`
      UPDATE equipment_maintenances
      SET status = ${newStatus}, "actionTaken" = ${actionTaken === undefined ? row.actionTaken : actionTaken},
          "actualCost" = ${actualCost === undefined ? row.actualCost : actualCost},
          "repairDate" = ${repairDate === undefined ? row.repairDate : repairDate},
          "repairedBy" = ${repairedBy === undefined ? row.repairedBy : repairedBy},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${maintenanceId}
    `;
    if (newStatus === "RESOLVED") {
      await prisma.$executeRaw`
        UPDATE equipment SET status = 'AVAILABLE', "updatedAt" = CURRENT_TIMESTAMP WHERE id = ${row.equipmentId}
      `;
    }
    return (await this.listMaintenances(row.projectId)).find((x) => x.id === maintenanceId) || null;
  },

  async findPlanItemsDetailed(projectId) {
    return prisma.$queryRaw`
      SELECT p.id, p."projectId", p.name, p.category, p."plannedQuantity",
             p."activityId", p."activityName", p."estimatedCost", p."startDate", p."endDate",
             p."actualCost", p.status, p.notes, p."createdAt", p."updatedAt",
              COALESCE((
                SELECT COUNT(*) FROM equipment_allocations ea
                JOIN equipment e2 ON e2.id = ea."equipmentId"
                WHERE ea."activityId" = p."activityId"
                  AND e2.category::text = p.category
                  AND ea.status = 'ACTIVE'
              ), 0)::int AS "allocatedQuantity",
             COALESCE(p."actualCost", 0)::numeric AS "actualCost"
      FROM equipment_plan_items p
      WHERE p."projectId" = ${projectId} AND p.status = 'ACTIVE'
      ORDER BY p."activityId" ASC, p.category ASC, p.name ASC
    `;
  },

  async updatePlanActual(planItemId, actualCost) {
    const rows = await prisma.$executeRaw`
      UPDATE equipment_plan_items SET "actualCost" = ${actualCost}, "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${planItemId}
    `;
    return rows > 0;
  },

  async getCostsSummary(projectId) {
    const [agg] = await prisma.$queryRaw`
      SELECT
        (SELECT COALESCE(SUM("estimatedCost"),0) FROM equipment_plan_items WHERE "projectId" = ${projectId} AND status = 'ACTIVE')::numeric AS planned,
        (SELECT COALESCE(SUM("rentalCostTotal"),0) FROM equipment WHERE "projectId" = ${projectId} AND ownership = 'RENTED')::numeric AS rental,
        (SELECT COALESCE(SUM(ul."fuelConsumedLiters" * COALESCE(e."fuelPricePerLiter",0)),0)
           FROM equipment_usage_logs ul JOIN equipment e ON e.id = ul."equipmentId"
           WHERE ul."projectId" = ${projectId})::numeric AS fuel,
        (SELECT COALESCE(SUM(m."actualCost"),0) FROM equipment_maintenances m
           WHERE m."projectId" = ${projectId})::numeric AS maintenance,
        (SELECT COALESCE(SUM("rentalTransportationCost"),0) FROM equipment
           WHERE "projectId" = ${projectId} AND ownership = 'RENTED')::numeric AS transportation,
        (SELECT COUNT(*) FROM equipment_usage_logs WHERE "projectId" = ${projectId})::int AS usageLogs,
        (SELECT COUNT(*) FROM equipment_maintenances WHERE "projectId" = ${projectId})::int AS maintenanceCount
    `;
    const planned = Number(agg.planned || 0);
    const rental = Number(agg.rental || 0);
    const fuel = Number(agg.fuel || 0);
    const maintenance = Number(agg.maintenance || 0);
    const transportation = Number(agg.transportation || 0);
    const actualTotal = rental + fuel + maintenance + transportation;
    return {
      planned: Number(planned.toFixed(2)),
      actual: { rental: Number(rental.toFixed(2)), fuel: Number(fuel.toFixed(2)), maintenance: Number(maintenance.toFixed(2)), transportation: Number(transportation.toFixed(2)) },
      actualTotal: Number(actualTotal.toFixed(2)),
      variance: Number((planned - actualTotal).toFixed(2)),
      usageLogs: agg.usageLogs,
      maintenanceCount: agg.maintenanceCount,
    };
  },

  async getCostsByActivity(projectId) {
    return prisma.$queryRaw`
      SELECT a.id, a.title AS "activityTitle",
        COALESCE((SELECT SUM(p."estimatedCost") FROM equipment_plan_items p
                   WHERE p."activityId" = a.id AND p.status = 'ACTIVE'),0)::numeric AS planned,
        COALESCE((SELECT SUM(ul."fuelConsumedLiters" * COALESCE(e."fuelPricePerLiter",0))
                   FROM equipment_usage_logs ul JOIN equipment e ON e.id = ul."equipmentId"
                   WHERE ul."activityId" = a.id),0)::numeric AS fuel,
        (SELECT COUNT(*) FROM equipment_usage_logs ul WHERE ul."activityId" = a.id)::int AS usageLogs
      FROM activities a
      WHERE a."projectId" = ${projectId}
      ORDER BY a.title ASC
    `;
  },
};
