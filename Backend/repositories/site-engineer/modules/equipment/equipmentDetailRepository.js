import pool from "../../../../config/db.js";

export const equipmentDetailRepository = {
  // 2. Equipment Details by ID
  async getEquipmentById(equipmentId) {
    const eqRes = await pool.query(`
      SELECT
        e.id,
        e.code,
        e.name,
        e.model,
        e.category::text as category,
        e.ownership::text as ownership,
        e.status::text as status,
        e.condition::text as condition,
        e."projectId",
        e."projectName",
        e."assignedActivityId",
        e."assignedActivityName",
        e."operatorName",
        e."serialOrPlate",
        e."currentHourMeter",
        e."operatingHours",
        e."rentalRateDailyETB",
        e."internalCostPerDayETB",
        e."hourlyRate",
        e."supplierName",
        e."supplierContact",
        e."agreementRef",
        e."rentalStartDate",
        e."rentalEndDate",
        e."arrivalDate",
        e."initialCondition",
        e."returnedAt",
        e."finalHourMeter",
        e."offHireCertificateRef",
        e."returnInspectionNotes",
        e.notes,
        e."rentalCostTotal",
        e."operatingCostTotal",
        e."createdAt",
        e."updatedAt"
      FROM equipment e
      WHERE e.id = $1
    `, [equipmentId]);

    if (eqRes.rows.length === 0) return null;
    const equipment = eqRes.rows[0];

    // Fetch recent usage logs
    const usageRes = await pool.query(`
      SELECT
        u.id,
        u."activityDate",
        u."operatingHours",
        u."fuelConsumedLiters",
        u."activityName",
        u."operatorName",
        u.remarks,
        usr."fullName" as "loggedByName",
        u."createdAt"
      FROM equipment_usage_logs u
      LEFT JOIN users usr ON u."loggedById" = usr.id
      WHERE u."equipmentId" = $1
      ORDER BY u."activityDate" DESC, u."createdAt" DESC
      LIMIT 10
    `, [equipmentId]);

    // Fetch recent maintenance reports
    const mntRes = await pool.query(`
      SELECT
        m.id,
        m."maintenanceNumber",
        m."reportDate",
        m."issueType",
        m.severity,
        m.description,
        m."breakdownCause",
        m."actionTaken",
        m.status,
        m."downtimeHours",
        m."estimatedCost",
        m."actualCost",
        m."repairDate",
        m."repairedBy",
        usr."fullName" as "reportedByName",
        m.notes,
        m."createdAt"
      FROM equipment_maintenances m
      LEFT JOIN users usr ON m."reportedById" = usr.id
      WHERE m."equipmentId" = $1
      ORDER BY m."reportDate" DESC
      LIMIT 10
    `, [equipmentId]);

    return {
      ...equipment,
      usageLogs: usageRes.rows,
      maintenanceReports: mntRes.rows
    };
  }
};
