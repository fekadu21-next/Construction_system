import pool from "../../../../config/db.js";

export const equipmentInventoryRepository = {
  // Get all project IDs assigned to this Site Engineer
  async getAssignedProjectIds(userId) {
    const res = await pool.query(`
      SELECT DISTINCT p.id
      FROM projects p
      LEFT JOIN project_staff_assignments psa ON psa."projectId" = p.id
        AND psa."userId" = $1
        AND psa.status = 'ACTIVE'
        AND psa.role = 'SITE_ENGINEER'
      WHERE p."siteEngineerId" = $1 OR psa.id IS NOT NULL
    `, [userId]);
    return res.rows.map(r => r.id);
  },

  // 1. Inventory Overview & Summary
  async getInventory(userId, filters = {}) {
    const projectIds = await this.getAssignedProjectIds(userId);
    const {
      projectId,
      search,
      category,
      status,
      ownership,
      condition,
      page = 1,
      limit = 20
    } = filters;

    // Site Engineers should see:
    // 1. Equipment assigned to their projects
    // 2. All AVAILABLE equipment from the company yard (so they know what's available to request)
    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (projectId) {
      conditions.push(`(e."projectId" = $${paramIdx})`);
      params.push(projectId);
      paramIdx++;
    } else if (projectIds.length > 0) {
      conditions.push(`(e."projectId" = ANY($${paramIdx}::text[]) OR e.status = 'AVAILABLE')`);
      params.push(projectIds);
      paramIdx++;
    } else {
      conditions.push(`(e.status = 'AVAILABLE')`);
    }

    if (search) {
      conditions.push(`(
        e.code ILIKE $${paramIdx} OR
        e.name ILIKE $${paramIdx} OR
        e.model ILIKE $${paramIdx} OR
        e."serialOrPlate" ILIKE $${paramIdx} OR
        e."projectName" ILIKE $${paramIdx} OR
        e."operatorName" ILIKE $${paramIdx}
      )`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    if (category) {
      conditions.push(`e.category::text = $${paramIdx}`);
      params.push(category);
      paramIdx++;
    }

    if (status) {
      if (status === 'IN_USE') {
        conditions.push(`e.status IN ('ON_SITE', 'ASSIGNED')`);
      } else if (status === 'UNDER_MAINTENANCE') {
        conditions.push(`e.status IN ('MAINTENANCE', 'UNDER_MAINTENANCE')`);
      } else {
        conditions.push(`e.status::text = $${paramIdx}`);
        params.push(status);
        paramIdx++;
      }
    }

    if (ownership) {
      conditions.push(`e.ownership::text = $${paramIdx}`);
      params.push(ownership);
      paramIdx++;
    }

    if (condition) {
      conditions.push(`e.condition::text = $${paramIdx}`);
      params.push(condition);
      paramIdx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Count summary KPIs
    const kpiProjectFilter = projectIds.length > 0 ? `WHERE (e."projectId" = ANY($1::text[]) OR e.status = 'AVAILABLE')` : `WHERE e.status = 'AVAILABLE'`;
    const kpiParams = projectIds.length > 0 ? [projectIds] : [];

    const kpiRes = await pool.query(`
      SELECT
        COUNT(*)::int as "totalEquipment",
        COUNT(CASE WHEN e.status = 'AVAILABLE' THEN 1 END)::int as "availableCount",
        COUNT(CASE WHEN e.status IN ('ON_SITE', 'ASSIGNED') THEN 1 END)::int as "inUseCount",
        COUNT(CASE WHEN e.status IN ('MAINTENANCE', 'UNDER_MAINTENANCE') THEN 1 END)::int as "maintenanceCount"
      FROM equipment e
      ${kpiProjectFilter}
    `, kpiParams);

    // Pending requests count for SE
    let pendingReqCount = 0;
    if (projectIds.length > 0) {
      const prRes = await pool.query(`
        SELECT COUNT(*)::int as count
        FROM equipment_requests
        WHERE "projectId" = ANY($1::text[]) AND status = 'PENDING'
      `, [projectIds]);
      pendingReqCount = prRes.rows[0]?.count || 0;
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const countRes = await pool.query(`
      SELECT COUNT(*)::int as count FROM equipment e ${whereClause}
    `, params);
    const totalCount = countRes.rows[0]?.count || 0;

    const dataRes = await pool.query(`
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
        e."arrivalDate",
        e."initialCondition",
        e."rentalStartDate",
        e."rentalEndDate",
        e.notes,
        e."createdAt",
        e."updatedAt"
      FROM equipment e
      ${whereClause}
      ORDER BY
        CASE WHEN e.status IN ('ON_SITE', 'ASSIGNED') THEN 1
             WHEN e.status = 'AVAILABLE' THEN 2
             WHEN e.status IN ('MAINTENANCE', 'UNDER_MAINTENANCE') THEN 3
             ELSE 4 END,
        e."updatedAt" DESC
      LIMIT $${paramIdx} OFFSET $${paramIdx + 1}
    `, [...params, parseInt(limit), offset]);

    return {
      summary: {
        totalEquipment: kpiRes.rows[0]?.totalEquipment || 0,
        available: kpiRes.rows[0]?.availableCount || 0,
        inUse: kpiRes.rows[0]?.inUseCount || 0,
        underMaintenance: kpiRes.rows[0]?.maintenanceCount || 0,
        pendingRequests: pendingReqCount
      },
      equipment: dataRes.rows,
      pagination: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(totalCount / parseInt(limit))
      }
    };
  }
};
