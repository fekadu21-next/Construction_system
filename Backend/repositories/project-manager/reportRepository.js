import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma.js";

/**
 * Read-only data access for Project Manager report generation.
 * Every query is scoped to the selected managed project; the service layer
 * validates that the project belongs to the requesting manager first.
 */
export const pmReportRepository = {
  async findManagedProject(managerId, projectId) {
    const rows = await prisma.$queryRaw`
      SELECT id,
             "projectName",
             "projectCode",
             status::text AS status,
             currency,
             "startDate",
             "endDate"
      FROM projects
      WHERE id = ${projectId}
        AND "projectManagerId" = ${managerId}
        AND "archivedAt" IS NULL
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async findManagedProjects(managerId) {
    return prisma.$queryRaw`
      SELECT id, "projectName", "projectCode", status::text AS status, currency, "startDate", "endDate"
      FROM projects
      WHERE "projectManagerId" = ${managerId}
        AND "archivedAt" IS NULL
      ORDER BY "createdAt" DESC
    `;
  },

  async findProjectActivities(projectId) {
    return prisma.$queryRaw`
      SELECT a.id,
             a.title,
             a.status::text AS status,
             COALESCE(a."progressPercent", 0)::int AS "progressPercent",
             a."plannedStartDate",
             a."plannedEndDate",
             a."completedAt",
             a."isMeasurable",
             a."plannedQuantity"::float AS "plannedQuantity",
             a."milestoneId",
             COALESCE(m."milestoneName", '') AS "milestoneName",
             COALESCE(m.weight, 0)::float AS "milestoneWeight",
             a."createdAt"
      FROM activities a
      LEFT JOIN milestones m ON m.id = a."milestoneId"
      WHERE a."projectId" = ${projectId}
      ORDER BY a."plannedStartDate" ASC NULLS LAST, a."createdAt" ASC
    `;
  },

  async findApprovedWorkLogs(projectId) {
    return prisma.$queryRaw`
      SELECT l.id,
             l."activityId",
             l."workDate",
             l."reportedPercent",
             l."quantityCompleted"::float AS "quantityCompleted",
             l."createdAt"
      FROM activity_work_logs l
      WHERE l."projectId" = ${projectId}
        AND l.status = 'APPROVED'
      ORDER BY l."workDate" ASC, l."createdAt" ASC
    `;
  },

  async findMaterialDatasets(projectId, { startDate, endDate, activityId } = {}) {
    const planActivityFilter = activityId
      ? Prisma.sql`AND rpi."activityId" = ${activityId}`
      : Prisma.empty;
    const consumptionActivityFilter = activityId
      ? Prisma.sql`AND c."activityId" = ${activityId}`
      : Prisma.empty;

    const [planRows, deliveryRows, consumptionRows] = await Promise.all([
      prisma.$queryRaw`
        SELECT rpi."materialId",
               rpi.name,
               COALESCE(rpi.unit, '') AS unit,
               SUM(COALESCE(rpi."plannedQuantity", 0))::float AS "plannedQty"
        FROM resource_plan_items rpi
        WHERE rpi."projectId" = ${projectId}
          AND UPPER(COALESCE(rpi.category, '')) = 'MATERIAL'
          AND rpi."archivedAt" IS NULL
          ${planActivityFilter}
        GROUP BY rpi."materialId", rpi.name, COALESCE(rpi.unit, '')
      `,
      prisma.$queryRaw`
        SELECT d."materialId",
               COALESCE(m.name, d."materialName", 'Material') AS name,
               COALESCE(NULLIF(TRIM(d.unit), ''), m.unit, '') AS unit,
               SUM(
                 CASE
                   WHEN COALESCE(d."actualDeliveryDate", d."expectedDeliveryDate", d."createdAt")::date
                        BETWEEN ${startDate}::date AND ${endDate}::date
                   THEN COALESCE(d."receivedQuantity", 0)
                   ELSE 0
                 END
               )::float AS "receivedQty",
               SUM(COALESCE(d."receivedQuantity", 0))::float AS "stockReceivedQty"
        FROM material_deliveries d
        LEFT JOIN materials m ON m.id = d."materialId"
        WHERE d."projectId" = ${projectId}
          AND COALESCE(d."receivedQuantity", 0) > 0
          AND UPPER(COALESCE(d."deliveryStatus", '')) NOT IN (
            'PENDING', 'CANCELLED', 'CANCELED', 'IN_TRANSIT',
            'SCHEDULED', 'ORDERED', 'DRAFT'
          )
          AND COALESCE(d."actualDeliveryDate", d."expectedDeliveryDate", d."createdAt")::date <= ${endDate}::date
        GROUP BY d."materialId",
                 COALESCE(m.name, d."materialName", 'Material'),
                 COALESCE(NULLIF(TRIM(d.unit), ''), m.unit, '')
      `,
      prisma.$queryRaw`
        SELECT c."materialId",
               COALESCE(m.name, c."materialName", 'Material') AS name,
               COALESCE(NULLIF(TRIM(c.unit), ''), m.unit, '') AS unit,
               SUM(
                 CASE
                   WHEN c."consumptionDate"::date BETWEEN ${startDate}::date AND ${endDate}::date
                   THEN COALESCE(c."quantity", 0)
                   ELSE 0
                 END
               )::float AS "usedQty",
               SUM(COALESCE(c."quantity", 0))::float AS "stockUsedQty"
        FROM material_consumptions c
        LEFT JOIN materials m ON m.id = c."materialId"
        WHERE c."projectId" = ${projectId}
          AND COALESCE(c."isConfirmed", true) = true
          AND c."consumptionDate"::date <= ${endDate}::date
          ${consumptionActivityFilter}
        GROUP BY c."materialId",
                 COALESCE(m.name, c."materialName", 'Material'),
                 COALESCE(NULLIF(TRIM(c.unit), ''), m.unit, '')
      `,
    ]);

    return { planRows, deliveryRows, consumptionRows };
  },

  async findEquipmentDatasets(projectId, { startDate, endDate, activityId } = {}) {
    const allocationActivityFilter = activityId
      ? Prisma.sql`AND a."activityId" = ${activityId}`
      : Prisma.empty;
    const planActivityFilter = activityId
      ? Prisma.sql`AND p."activityId" = ${activityId}`
      : Prisma.empty;
    const usageActivityFilter = activityId
      ? Prisma.sql`AND u."activityId" = ${activityId}`
      : Prisma.empty;

    const [equipmentRows, allocationRows, planRows, usageRows] = await Promise.all([
      prisma.$queryRaw`
        SELECT e.id,
               e.code,
               e.name,
               e.ownership::text AS ownership,
               e.status::text AS status,
               e."assignedActivityId",
               e."assignedActivityName",
               COALESCE(e."operatingHours", 0)::float AS "operatingHours"
        FROM equipment e
        WHERE e."projectId" = ${projectId}
           OR e.id IN (
             SELECT a."equipmentId"
             FROM equipment_allocations a
             WHERE a."projectId" = ${projectId}
           )
        ORDER BY e.name ASC
      `,
      prisma.$queryRaw`
        SELECT a.id,
               a."equipmentId",
               a."activityId",
               a."startDate",
               a."endDate",
               a.status,
               a."returnedAt",
               a."returnDate",
               COALESCE(act.title, e."assignedActivityName") AS "activityTitle",
               e.name AS "equipmentName"
        FROM equipment_allocations a
        JOIN equipment e ON e.id = a."equipmentId"
        LEFT JOIN activities act ON act.id = a."activityId"
        WHERE a."projectId" = ${projectId}
          ${allocationActivityFilter}
        ORDER BY a."startDate" DESC NULLS LAST, a."createdAt" DESC
      `,
      prisma.$queryRaw`
        SELECT p.id,
               p.name,
               p.category,
               COALESCE(p."plannedQuantity", 0)::float AS "plannedQuantity",
               COALESCE(p.duration, 0)::float AS duration,
               p."durationUnit",
               p.ownership,
               p."startDate",
               p."endDate",
               p.status,
               p."activityId",
               COALESCE(act.title, p."activityName") AS "activityName"
        FROM equipment_plan_items p
        LEFT JOIN activities act ON act.id = p."activityId"
        WHERE p."projectId" = ${projectId}
          ${planActivityFilter}
      `,
      prisma.$queryRaw`
        SELECT u."equipmentId",
               SUM(COALESCE(u."operatingHours", 0))::float AS "operatingHours",
               SUM(COALESCE(u."usageCost", 0))::float AS "usageCost",
               COUNT(*)::int AS logs
        FROM equipment_usage_logs u
        WHERE u."projectId" = ${projectId}
          AND u."activityDate" BETWEEN ${startDate}::date AND ${endDate}::date
          ${usageActivityFilter}
        GROUP BY u."equipmentId"
      `,
    ]);

    return { equipmentRows, allocationRows, planRows, usageRows };
  },

  async findWorkforceDatasets(projectId, { startDate, endDate, activityId } = {}) {
    const assignmentActivityFilter = activityId
      ? Prisma.sql`AND a."activityId" = ${activityId}`
      : Prisma.empty;
    const planActivityFilter = activityId
      ? Prisma.sql`AND p."activityId" = ${activityId}`
      : Prisma.empty;
    const attendanceActivityFilter = activityId
      ? Prisma.sql`AND a."employeeId" IN (
          SELECT wa."employeeId"
          FROM workforce_assignments wa
          WHERE wa."projectId" = ${projectId}
            AND wa."activityId" = ${activityId}
        )`
      : Prisma.empty;

    const [assignmentRows, planRows, attendanceRows] = await Promise.all([
      prisma.$queryRaw`
        SELECT a.id,
               a."employeeId",
               a."activityId",
               a.trade,
               a."startDate",
               a."endDate",
               COALESCE(a."dailyRate", 0)::float AS "dailyRate",
               e."fullName",
               e."employeeCode",
               COALESCE(act.title, '') AS "activityTitle"
        FROM workforce_assignments a
        JOIN employees e ON e.id = a."employeeId"
        LEFT JOIN activities act ON act.id = a."activityId"
        WHERE a."projectId" = ${projectId}
          ${assignmentActivityFilter}
        ORDER BY e."fullName" ASC
      `,
      prisma.$queryRaw`
        SELECT p.trade,
               COALESCE(p."plannedWorkers", 0)::int AS "plannedWorkers",
               p."startDate",
               p."endDate",
               p."activityId",
               p.status
        FROM workforce_plan_items p
        WHERE p."projectId" = ${projectId}
          ${planActivityFilter}
        ORDER BY p.trade ASC
      `,
      prisma.$queryRaw`
        SELECT a."employeeId",
               e."fullName",
               e.trade,
               SUM(
                 CASE
                   WHEN UPPER(COALESCE(a.status, '')) = 'ABSENT' THEN 0
                   ELSE COALESCE(a."workHours", 0)
                 END
               )::float AS "workHours",
               SUM(COALESCE(a."overtimeHours", 0))::float AS "overtimeHours",
               COUNT(*)::int AS days
        FROM attendances a
        JOIN employees e ON e.id = a."employeeId"
        WHERE (a."projectId" = ${projectId} OR e."assignedProjectId" = ${projectId})
          AND a.date BETWEEN ${startDate}::date AND ${endDate}::date
          AND UPPER(COALESCE(a."approvalStatus", '')) <> 'REJECTED'
          ${attendanceActivityFilter}
        GROUP BY a."employeeId", e."fullName", e.trade
      `,
    ]);

    return { assignmentRows, planRows, attendanceRows };
  },
};
