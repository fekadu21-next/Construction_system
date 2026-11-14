import pool from "../../config/db.js";

export const seEquipmentRepository = {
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
  },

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
  },

  // 3. Equipment Requests
  async getEquipmentRequests(userId, filters = {}) {
    const projectIds = await this.getAssignedProjectIds(userId);
    const { projectId, status, search, page = 1, limit = 20 } = filters;

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (projectId) {
      conditions.push(`r."projectId" = $${paramIdx}`);
      params.push(projectId);
      paramIdx++;
    } else if (projectIds.length > 0) {
      conditions.push(`r."projectId" = ANY($${paramIdx}::text[])`);
      params.push(projectIds);
      paramIdx++;
    }

    if (status) {
      conditions.push(`r.status = $${paramIdx}`);
      params.push(status);
      paramIdx++;
    }

    if (search) {
      conditions.push(`(
        r."requestNumber" ILIKE $${paramIdx} OR
        r."equipmentName" ILIKE $${paramIdx} OR
        r."equipmentType" ILIKE $${paramIdx} OR
        r."justification" ILIKE $${paramIdx} OR
        p."projectName" ILIKE $${paramIdx}
      )`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await pool.query(`
      SELECT COUNT(*)::int as count
      FROM equipment_requests r
      LEFT JOIN projects p ON r."projectId" = p.id
      ${whereClause}
    `, params);
    const totalCount = countRes.rows[0]?.count || 0;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const dataRes = await pool.query(`
      SELECT
        r.id,
        r."requestNumber",
        r."projectId",
        p."projectName",
        r."requestedById",
        u."fullName" as "requestedByName",
        r."equipmentType",
        r."equipmentName",
        r.quantity,
        r."startDate",
        r."endDate",
        r.location,
        r.priority,
        r."ownershipPreference",
        r.justification,
        r."relatedActivityId",
        r."relatedActivityName",
        r."milestoneId",
        r.status,
        r."approvalDecision",
        r."allocatedEquipmentId",
        eq.name as "allocatedEquipmentName",
        eq.code as "allocatedEquipmentCode",
        r."reviewedById",
        rev."fullName" as "reviewedByName",
        r."reviewedAt",
        r."reviewNotes",
        r."approvalHistory",
        r."createdAt",
        r."updatedAt"
      FROM equipment_requests r
      LEFT JOIN projects p ON r."projectId" = p.id
      LEFT JOIN users u ON r."requestedById" = u.id
      LEFT JOIN users rev ON r."reviewedById" = rev.id
      LEFT JOIN equipment eq ON r."allocatedEquipmentId" = eq.id
      ${whereClause}
      ORDER BY r."createdAt" DESC
      LIMIT $${paramIdx} OFFSET $${paramIdx + 1}
    `, [...params, parseInt(limit), offset]);

    return {
      requests: dataRes.rows,
      pagination: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(totalCount / parseInt(limit))
      }
    };
  },

  // 4. Create Equipment Request
  async createEquipmentRequest(userId, data) {
    const countRes = await pool.query(`SELECT COUNT(*)::int as count FROM equipment_requests`);
    const seq = (countRes.rows[0]?.count || 0) + 1;
    const year = new Date().getFullYear();
    const requestNumber = `EQR-${year}-${String(seq).padStart(3, "0")}`;

    const initialHistory = [{
      timestamp: new Date().toISOString(),
      decision: "SUBMITTED",
      reviewerName: data.requestedByName || "Site Engineer",
      note: "Initial equipment requisition submitted"
    }];

    const res = await pool.query(`
      INSERT INTO equipment_requests (
        id, "requestNumber", "projectId", "requestedById", "equipmentType",
        "equipmentName", quantity, "startDate", "endDate", location,
        priority, "ownershipPreference", justification, "relatedActivityId",
        "relatedActivityName", "milestoneId", status, "approvalHistory",
        "createdAt", "updatedAt"
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4,
        $5, $6, $7, $8, $9,
        $10, $11, $12, $13,
        $14, $15, 'PENDING', $16::jsonb,
        NOW(), NOW()
      )
      RETURNING *
    `, [
      requestNumber,
      data.projectId,
      userId,
      data.equipmentType,
      data.equipmentName,
      data.quantity || 1,
      new Date(data.startDate),
      new Date(data.endDate),
      data.location || null,
      data.priority || 'NORMAL',
      data.ownershipPreference || 'ANY',
      data.justification || null,
      data.relatedActivityId || null,
      data.relatedActivityName || null,
      data.milestoneId || null,
      JSON.stringify(initialHistory)
    ]);

    // Notify Project Manager
    try {
      const prjRes = await pool.query(`SELECT "projectManagerId", "projectName" FROM projects WHERE id = $1`, [data.projectId]);
      if (prjRes.rows[0]?.projectManagerId) {
        await pool.query(`
          INSERT INTO notifications (id, "userId", title, message, type, "isRead", "createdAt")
          VALUES (
            gen_random_uuid(),
            $1,
            'New Equipment Request',
            $2,
            'EQUIPMENT',
            false,
            NOW()
          )
        `, [
          prjRes.rows[0].projectManagerId,
          `Site Engineer requested ${data.quantity || 1}x ${data.equipmentName} (${requestNumber}) for ${prjRes.rows[0].projectName}.`
        ]);
      }
    } catch (e) {
      console.warn("Failed to create PM notification:", e.message);
    }

    return res.rows[0];
  },

  // 5. Update Equipment Request (Eligible when PENDING or CHANGES_REQUESTED)
  async updateEquipmentRequest(requestId, userId, data) {
    const existingRes = await pool.query(`
      SELECT * FROM equipment_requests WHERE id = $1
    `, [requestId]);
    if (existingRes.rows.length === 0) {
      throw new Error("Equipment request not found");
    }

    const current = existingRes.rows[0];
    if (current.status !== 'PENDING' && current.status !== 'CHANGES_REQUESTED') {
      throw new Error(`Cannot modify request with status ${current.status}. Only PENDING or CHANGES_REQUESTED requests can be edited.`);
    }

    const history = current.approvalHistory || [];
    history.push({
      timestamp: new Date().toISOString(),
      decision: "UPDATED",
      reviewerName: data.requestedByName || "Site Engineer",
      note: "Request updated and resubmitted for approval"
    });

    const res = await pool.query(`
      UPDATE equipment_requests
      SET
        "equipmentType" = COALESCE($1, "equipmentType"),
        "equipmentName" = COALESCE($2, "equipmentName"),
        quantity = COALESCE($3, quantity),
        "startDate" = COALESCE($4, "startDate"),
        "endDate" = COALESCE($5, "endDate"),
        location = COALESCE($6, location),
        priority = COALESCE($7, priority),
        "ownershipPreference" = COALESCE($8, "ownershipPreference"),
        justification = COALESCE($9, justification),
        "relatedActivityId" = COALESCE($10, "relatedActivityId"),
        "relatedActivityName" = COALESCE($11, "relatedActivityName"),
        "milestoneId" = COALESCE($12, "milestoneId"),
        status = 'PENDING',
        "approvalHistory" = $13::jsonb,
        "updatedAt" = NOW()
      WHERE id = $14
      RETURNING *
    `, [
      data.equipmentType,
      data.equipmentName,
      data.quantity,
      data.startDate ? new Date(data.startDate) : null,
      data.endDate ? new Date(data.endDate) : null,
      data.location,
      data.priority,
      data.ownershipPreference,
      data.justification,
      data.relatedActivityId,
      data.relatedActivityName,
      data.milestoneId,
      JSON.stringify(history),
      requestId
    ]);

    return res.rows[0];
  },

  // 6. Cancel Equipment Request
  async cancelEquipmentRequest(requestId, userId) {
    const existingRes = await pool.query(`
      SELECT * FROM equipment_requests WHERE id = $1
    `, [requestId]);
    if (existingRes.rows.length === 0) {
      throw new Error("Equipment request not found");
    }

    const current = existingRes.rows[0];
    if (current.status !== 'PENDING' && current.status !== 'CHANGES_REQUESTED') {
      throw new Error(`Cannot cancel request with status ${current.status}.`);
    }

    const history = current.approvalHistory || [];
    history.push({
      timestamp: new Date().toISOString(),
      decision: "CANCELLED",
      reviewerName: "Site Engineer",
      note: "Request cancelled by Site Engineer"
    });

    const res = await pool.query(`
      UPDATE equipment_requests
      SET
        status = 'CANCELLED',
        "approvalHistory" = $1::jsonb,
        "updatedAt" = NOW()
      WHERE id = $2
      RETURNING *
    `, [JSON.stringify(history), requestId]);

    return res.rows[0];
  },

  // 7. Confirm Equipment Arrival & Initial Condition
  async confirmEquipmentArrival(equipmentId, userId, data) {
    const existingRes = await pool.query(`SELECT * FROM equipment WHERE id = $1`, [equipmentId]);
    if (existingRes.rows.length === 0) {
      throw new Error("Equipment not found");
    }

    const arrivalDate = data.arrivalDate ? new Date(data.arrivalDate) : new Date();
    const initialCondition = data.initialCondition || 'GOOD';
    const initialHourMeter = data.initialHourMeter !== undefined ? parseFloat(data.initialHourMeter) : null;
    const operatorName = data.operatorName || null;
    const notes = data.notes || null;

    // Check if equipment condition enum accepts initialCondition
    const validConditions = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'NEEDS_REPAIR', 'DAMAGED'];
    const safeCondition = validConditions.includes(initialCondition) ? initialCondition : 'GOOD';

    const res = await pool.query(`
      UPDATE equipment
      SET
        status = 'ON_SITE',
        condition = $1::"EquipmentCondition",
        "arrivalDate" = $2,
        "initialCondition" = $3,
        "currentHourMeter" = COALESCE($4, "currentHourMeter"),
        "operatorName" = COALESCE($5, "operatorName"),
        notes = CASE WHEN $6::text IS NOT NULL THEN COALESCE(notes || E'\\n', '') || $6 ELSE notes END,
        "updatedAt" = NOW()
      WHERE id = $7
      RETURNING *
    `, [
      safeCondition,
      arrivalDate,
      initialCondition,
      initialHourMeter,
      operatorName,
      notes ? `Arrival inspection on ${arrivalDate.toISOString().split("T")[0]}: ${notes}` : null,
      equipmentId
    ]);

    return res.rows[0];
  },

  // 8. Record Usage Log (Operating Hours & Activities)
  async recordUsageLog(equipmentId, userId, data) {
    const eqRes = await pool.query(`SELECT * FROM equipment WHERE id = $1`, [equipmentId]);
    if (eqRes.rows.length === 0) {
      throw new Error("Equipment not found");
    }
    const eq = eqRes.rows[0];

    const operatingHours = parseFloat(data.operatingHours || 0);
    if (isNaN(operatingHours) || operatingHours <= 0) {
      throw new Error("Operating hours must be greater than zero");
    }
    if (operatingHours > 24) {
      throw new Error("Operating hours cannot exceed 24 hours in a single day");
    }

    const activityDate = data.activityDate ? new Date(data.activityDate) : new Date();
    const fuelConsumed = data.fuelConsumedLiters ? parseFloat(data.fuelConsumedLiters) : null;
    const projectId = data.projectId || eq.projectId;

    if (!projectId) {
      throw new Error("A valid project must be associated with this equipment usage record");
    }

    // Insert usage log
    const logRes = await pool.query(`
      INSERT INTO equipment_usage_logs (
        id, "equipmentId", "projectId", "activityDate", "operatingHours",
        "fuelConsumedLiters", "activityId", "activityName", "operatorName",
        remarks, "loggedById", "createdAt"
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9, $10, NOW()
      )
      RETURNING *
    `, [
      equipmentId,
      projectId,
      activityDate,
      operatingHours,
      fuelConsumed,
      data.activityId || null,
      data.activityName || null,
      data.operatorName || eq.operatorName || null,
      data.remarks || null,
      userId
    ]);

    // Compute cost increment if hourly rate or internal cost exists
    let costAdd = 0;
    if (eq.hourlyRate && parseFloat(eq.hourlyRate) > 0) {
      costAdd = operatingHours * parseFloat(eq.hourlyRate);
    } else if (eq.internalCostPerDayETB && parseFloat(eq.internalCostPerDayETB) > 0) {
      costAdd = (operatingHours / 8) * parseFloat(eq.internalCostPerDayETB);
    }

    // Update equipment operating hours & meter
    await pool.query(`
      UPDATE equipment
      SET
        "operatingHours" = COALESCE("operatingHours", 0) + $1,
        "currentHourMeter" = COALESCE("currentHourMeter", 0) + $1,
        "operatingCostTotal" = COALESCE("operatingCostTotal", 0) + $2,
        "assignedActivityName" = COALESCE($3, "assignedActivityName"),
        "operatorName" = COALESCE($4, "operatorName"),
        status = 'ON_SITE',
        "updatedAt" = NOW()
      WHERE id = $5
    `, [
      operatingHours,
      costAdd,
      data.activityName || null,
      data.operatorName || null,
      equipmentId
    ]);

    return logRes.rows[0];
  },

  // 9. Report Equipment Breakdown & Damage (Maintenance)
  async reportMaintenanceBreakdown(equipmentId, userId, data) {
    const eqRes = await pool.query(`SELECT * FROM equipment WHERE id = $1`, [equipmentId]);
    if (eqRes.rows.length === 0) {
      throw new Error("Equipment not found");
    }
    const eq = eqRes.rows[0];

    const countRes = await pool.query(`SELECT COUNT(*)::int as count FROM equipment_maintenances`);
    const seq = (countRes.rows[0]?.count || 0) + 1;
    const year = new Date().getFullYear();
    const maintenanceNumber = `MN-${year}-${String(seq).padStart(3, "0")}`;

    const reportDate = data.reportDate ? new Date(data.reportDate) : new Date();
    const issueType = data.issueType || 'BREAKDOWN';
    const severity = data.severity || 'MEDIUM';
    const description = data.description;
    if (!description || description.trim() === '') {
      throw new Error("Issue description is required");
    }

    const projectId = data.projectId || eq.projectId;
    if (!projectId) {
      throw new Error("A valid project must be associated with the maintenance report");
    }

    const mntRes = await pool.query(`
      INSERT INTO equipment_maintenances (
        id, "maintenanceNumber", "equipmentId", "projectId", "reportDate",
        "issueType", severity, description, "breakdownCause", "actionTaken",
        status, "downtimeHours", "estimatedCost", "reportedById", notes,
        "createdAt", "updatedAt"
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4,
        $5, $6, $7, $8, $9,
        'REPORTED', $10, $11, $12, $13,
        NOW(), NOW()
      )
      RETURNING *
    `, [
      maintenanceNumber,
      equipmentId,
      projectId,
      reportDate,
      issueType,
      severity,
      description.trim(),
      data.breakdownCause || null,
      data.actionTaken || null,
      parseFloat(data.downtimeHours || 0),
      data.estimatedCost ? parseFloat(data.estimatedCost) : null,
      userId,
      data.notes || null
    ]);

    // Update equipment condition & status
    const newCondition = severity === 'CRITICAL' || severity === 'HIGH' ? 'DAMAGED' : 'NEEDS_REPAIR';
    await pool.query(`
      UPDATE equipment
      SET
        status = 'UNDER_MAINTENANCE',
        condition = $1::"EquipmentCondition",
        notes = COALESCE(notes || E'\\n', '') || $2,
        "updatedAt" = NOW()
      WHERE id = $3
    `, [
      newCondition,
      `[${maintenanceNumber}] ${severity} ${issueType}: ${description.trim()}`,
      equipmentId
    ]);

    // Notify Project Manager
    try {
      const prjRes = await pool.query(`SELECT "projectManagerId", "projectName" FROM projects WHERE id = $1`, [projectId]);
      if (prjRes.rows[0]?.projectManagerId) {
        await pool.query(`
          INSERT INTO notifications (id, "userId", title, message, type, "isRead", "createdAt")
          VALUES (
            gen_random_uuid(),
            $1,
            'Equipment Breakdown Reported',
            $2,
            'ALERT',
            false,
            NOW()
          )
        `, [
          prjRes.rows[0].projectManagerId,
          `Breakdown reported on ${eq.name} (${eq.code}): ${description.trim().slice(0, 100)} (${maintenanceNumber})`
        ]);
      }
    } catch (e) {
      console.warn("Failed to notify PM of breakdown:", e.message);
    }

    return mntRes.rows[0];
  },

  // 10. Confirm Equipment Return & Record Return Condition
  async confirmReturn(equipmentId, userId, data) {
    const eqRes = await pool.query(`SELECT * FROM equipment WHERE id = $1`, [equipmentId]);
    if (existingRes => existingRes.rows.length === 0, eqRes.rows.length === 0) {
      throw new Error("Equipment not found");
    }
    const eq = eqRes.rows[0];

    const returnedAt = data.returnedAt ? new Date(data.returnedAt) : new Date();
    const returnCondition = data.returnCondition || 'GOOD';
    const finalHourMeter = data.finalHourMeter !== undefined ? parseFloat(data.finalHourMeter) : eq.currentHourMeter;
    const offHireRef = data.offHireCertificateRef || null;
    const notes = data.notes || null;

    // For company owned equipment, returning demobilizes back to central fleet (AVAILABLE)
    // For rented equipment, returning marks as RETURNED
    const nextStatus = eq.ownership === 'RENTED' ? 'RETURNED' : 'AVAILABLE';
    const validConditions = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'NEEDS_REPAIR', 'DAMAGED'];
    const safeCondition = validConditions.includes(returnCondition) ? returnCondition : 'GOOD';

    const res = await pool.query(`
      UPDATE equipment
      SET
        status = $1::"EquipmentStatus",
        condition = $2::"EquipmentCondition",
        "returnedAt" = $3,
        "finalHourMeter" = $4,
        "offHireCertificateRef" = $5,
        "returnInspectionNotes" = $6,
        "projectId" = CASE WHEN $1 = 'AVAILABLE' THEN NULL ELSE "projectId" END,
        "projectName" = CASE WHEN $1 = 'AVAILABLE' THEN NULL ELSE "projectName" END,
        "assignedActivityId" = NULL,
        "assignedActivityName" = NULL,
        "updatedAt" = NOW()
      WHERE id = $7
      RETURNING *
    `, [
      nextStatus,
      safeCondition,
      returnedAt,
      finalHourMeter,
      offHireRef,
      notes,
      equipmentId
    ]);

    return res.rows[0];
  },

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
