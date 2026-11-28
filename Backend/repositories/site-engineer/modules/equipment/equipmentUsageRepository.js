import pool from "../../../../config/db.js";

export const equipmentUsageRepository = {
  // 11. Complete Usage & Maintenance History for SE
  async getUsageHistory(userId, filters = {}) {
    const projectIds = await this.getAssignedProjectIds(userId);
    const { projectId, equipmentId, page = 1, limit = 20 } = filters;

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (equipmentId) {
      conditions.push(`u."equipmentId" = $${paramIdx}`);
      params.push(equipmentId);
      paramIdx++;
    } else if (projectId) {
      conditions.push(`u."projectId" = $${paramIdx}`);
      params.push(projectId);
      paramIdx++;
    } else if (projectIds.length > 0) {
      conditions.push(`u."projectId" = ANY($${paramIdx}::text[])`);
      params.push(projectIds);
      paramIdx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const logsRes = await pool.query(`
      SELECT
        u.id,
        'USAGE' as "entryType",
        u."equipmentId",
        e.code as "equipmentCode",
        e.name as "equipmentName",
        u."projectId",
        p."projectName",
        u."activityDate" as "date",
        u."operatingHours",
        u."fuelConsumedLiters",
        u."activityName",
        u."operatorName",
        u.remarks as "description",
        usr."fullName" as "loggedByName",
        u."createdAt"
      FROM equipment_usage_logs u
      LEFT JOIN equipment e ON u."equipmentId" = e.id
      LEFT JOIN projects p ON u."projectId" = p.id
      LEFT JOIN users usr ON u."loggedById" = usr.id
      ${whereClause}
      ORDER BY u."activityDate" DESC, u."createdAt" DESC
      LIMIT $${paramIdx} OFFSET $${paramIdx + 1}
    `, [...params, parseInt(limit), offset]);

    return {
      history: logsRes.rows,
      page: parseInt(page),
      limit: parseInt(limit)
    };
  }
};
