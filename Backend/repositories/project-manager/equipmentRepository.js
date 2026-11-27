import pool from "../../config/db.js";

export const pmEquipmentRepository = {
  // Get all project IDs managed by this Project Manager
  async getManagedProjectIds(pmUserId) {
    const res = await pool.query(`
      SELECT DISTINCT p.id
      FROM projects p
      LEFT JOIN project_staff_assignments psa ON psa."projectId" = p.id
        AND psa."userId" = $1
        AND psa.status = 'ACTIVE'
        AND psa.role = 'PROJECT_MANAGER'
      WHERE p."projectManagerId" = $1 OR psa.id IS NOT NULL
    `, [pmUserId]);
    return res.rows.map(r => r.id);
  },

  // 1. Overview & Summary
  async getEquipmentOverview(pmUserId, filters = {}) {
    const projectIds = await this.getManagedProjectIds(pmUserId);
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
      if (status === 'ASSIGNED' || status === 'IN_USE') {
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

    // KPI Summary
    const kpiProjectFilter = projectIds.length > 0
      ? `WHERE (e."projectId" = ANY($1::text[]) OR e.status = 'AVAILABLE')`
      : `WHERE e.status = 'AVAILABLE'`;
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

    // Pending requests across PM's projects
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
        e."rentalCostTotal",
        e."operatingCostTotal",
        e."rentalStartDate",
        e."rentalEndDate",
        e."arrivalDate",
        e."initialCondition",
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
        assignedInUse: kpiRes.rows[0]?.inUseCount || 0,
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

    // Fetch usage logs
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
      LIMIT 15
    `, [equipmentId]);

    // Fetch maintenance reports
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
      LIMIT 15
    `, [equipmentId]);

    return {
      ...equipment,
      usageLogs: usageRes.rows,
      maintenanceReports: mntRes.rows
    };
  },

  // 3. Equipment Requests list for PM
  async getEquipmentRequests(pmUserId, filters = {}) {
    const projectIds = await this.getManagedProjectIds(pmUserId);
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
        p."projectName" ILIKE $${paramIdx} OR
        u."fullName" ILIKE $${paramIdx}
      )`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countRes = await pool.query(`
      SELECT COUNT(*)::int as count
      FROM equipment_requests r
      LEFT JOIN projects p ON r."projectId" = p.id
      LEFT JOIN users u ON r."requestedById" = u.id
      ${whereClause}
    `, params);
    const totalCount = countRes.rows[0]?.count || 0;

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
      ORDER BY
        CASE WHEN r.status = 'PENDING' THEN 1
             WHEN r.status = 'CHANGES_REQUESTED' THEN 2
             WHEN r.status = 'APPROVED' THEN 3
             ELSE 4 END,
        r."createdAt" DESC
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

  // 4. Approve Equipment Request
  async approveEquipmentRequest(requestId, pmUserId, pmUser, data) {
    const existingRes = await pool.query(`
      SELECT r.*, p."projectName"
      FROM equipment_requests r
      LEFT JOIN projects p ON r."projectId" = p.id
      WHERE r.id = $1
    `, [requestId]);
    if (existingRes.rows.length === 0) {
      throw new Error("Equipment request not found");
    }
    const current = existingRes.rows[0];

    const decision = data.decision || 'APPROVED_COMPANY_FLEET'; // or APPROVED_RENTAL_PROCUREMENT
    const reviewNotes = data.reviewNotes || data.notes || "Approved by Project Manager";
    const allocatedEquipmentId = data.allocatedEquipmentId || null;

    if (allocatedEquipmentId) {
      const eqCheck = await pool.query(`SELECT id, name, status FROM equipment WHERE id = $1`, [allocatedEquipmentId]);
      if (eqCheck.rows.length === 0) {
        const err = new Error("Selected equipment was not found.");
        err.statusCode = 404;
        throw err;
      }
      if (["MAINTENANCE", "UNDER_MAINTENANCE"].includes(eqCheck.rows[0].status)) {
        const err = new Error(`Equipment "${eqCheck.rows[0].name}" is currently under maintenance and cannot be allocated.`);
        err.statusCode = 409;
        throw err;
      }
      const overlapRes = await pool.query(`
        SELECT id, "projectId", "startDate", "endDate"
        FROM equipment_allocations
        WHERE "equipmentId" = $1
          AND status = 'ACTIVE'
          AND "startDate" <= $3
          AND "endDate" >= $2
      `, [allocatedEquipmentId, current.startDate, current.endDate]);
      if (overlapRes.rows.length > 0) {
        const err = new Error(`Equipment "${eqCheck.rows[0].name}" already has an overlapping active allocation during this period.`);
        err.statusCode = 409;
        throw err;
      }
    }

    const history = current.approvalHistory || [];
    history.push({
      timestamp: new Date().toISOString(),
      decision: "APPROVED",
      approvalType: decision,
      reviewerId: pmUserId,
      reviewerName: pmUser.fullName || "Project Manager",
      note: reviewNotes
    });

    const res = await pool.query(`
      UPDATE equipment_requests
      SET
        status = 'APPROVED',
        "approvalDecision" = $1,
        "allocatedEquipmentId" = $2,
        "reviewedById" = $3,
        "reviewedAt" = NOW(),
        "reviewNotes" = $4,
        "approvalHistory" = $5::jsonb,
        "updatedAt" = NOW()
      WHERE id = $6
      RETURNING *
    `, [
      decision,
      allocatedEquipmentId,
      pmUserId,
      reviewNotes,
      JSON.stringify(history),
      requestId
    ]);

    // If an equipment was allocated directly from company fleet, mark it as ASSIGNED, link project, and record allocation
    if (allocatedEquipmentId) {
      await pool.query(`
        UPDATE equipment
        SET
          status = 'ASSIGNED',
          "projectId" = $1,
          "projectName" = $2,
          "assignedActivityName" = COALESCE($3, "assignedActivityName"),
          "updatedAt" = NOW()
        WHERE id = $4
      `, [
        current.projectId,
        current.projectName,
        current.relatedActivityName || null,
        allocatedEquipmentId
      ]);

      await pool.query(`
        INSERT INTO equipment_allocations (id, "equipmentId", "projectId", "activityId", "requestId", "startDate", "endDate", status, "allocatedById", "createdAt", "updatedAt")
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'ACTIVE', $7, NOW(), NOW())
      `, [
        allocatedEquipmentId,
        current.projectId,
        current.relatedActivityId || null,
        requestId,
        current.startDate,
        current.endDate,
        pmUserId
      ]);
    }

    // Forward to Procurement Officer: Notify all procurement officers
    try {
      const procUsers = await pool.query(`
        SELECT u.id
        FROM users u
        JOIN roles r ON u."roleId" = r.id
        WHERE r.name IN ('PROCUREMENT_OFFICER', 'STOREKEEPER', 'ADMIN')
      `);

      for (const pu of procUsers.rows) {
        await pool.query(`
          INSERT INTO notifications (id, "userId", title, message, type, "isRead", "createdAt")
          VALUES (
            gen_random_uuid(),
            $1,
            'Equipment Requisition Approved',
            $2,
            'EQUIPMENT',
            false,
            NOW()
          )
        `, [
          pu.id,
          `PM approved equipment request ${current.requestNumber} (${current.equipmentName}, ${current.quantity} unit) for project ${current.projectName}. Allocation mode: ${decision}.`
        ]);
      }

      // Also notify requesting Site Engineer
      await pool.query(`
        INSERT INTO notifications (id, "userId", title, message, type, "isRead", "createdAt")
        VALUES (
          gen_random_uuid(),
          $1,
          'Equipment Request Approved',
          $2,
          'EQUIPMENT',
          false,
          NOW()
        )
      `, [
        current.requestedById,
        `Your request ${current.requestNumber} for ${current.equipmentName} was APPROVED by ${pmUser.fullName || 'PM'}. Forwarded to Procurement.`
      ]);
    } catch (e) {
      console.warn("Notification error during PM approve:", e.message);
    }

    return res.rows[0];
  },

  // 5. Reject Equipment Request
  async rejectEquipmentRequest(requestId, pmUserId, pmUser, data) {
    if (!data.reviewNotes || data.reviewNotes.trim() === '') {
      throw new Error("Review comments are strictly required when rejecting an equipment request.");
    }

    const existingRes = await pool.query(`
      SELECT r.*, p."projectName"
      FROM equipment_requests r
      LEFT JOIN projects p ON r."projectId" = p.id
      WHERE r.id = $1
    `, [requestId]);
    if (existingRes.rows.length === 0) {
      throw new Error("Equipment request not found");
    }
    const current = existingRes.rows[0];

    const history = current.approvalHistory || [];
    history.push({
      timestamp: new Date().toISOString(),
      decision: "REJECTED",
      reviewerId: pmUserId,
      reviewerName: pmUser.fullName || "Project Manager",
      note: data.reviewNotes.trim()
    });

    const res = await pool.query(`
      UPDATE equipment_requests
      SET
        status = 'REJECTED',
        "reviewedById" = $1,
        "reviewedAt" = NOW(),
        "reviewNotes" = $2,
        "approvalHistory" = $3::jsonb,
        "updatedAt" = NOW()
      WHERE id = $4
      RETURNING *
    `, [
      pmUserId,
      data.reviewNotes.trim(),
      JSON.stringify(history),
      requestId
    ]);

    // Notify Site Engineer
    try {
      await pool.query(`
        INSERT INTO notifications (id, "userId", title, message, type, "isRead", "createdAt")
        VALUES (
          gen_random_uuid(),
          $1,
          'Equipment Request Rejected',
          $2,
          'ALERT',
          false,
          NOW()
        )
      `, [
        current.requestedById,
        `Your equipment request ${current.requestNumber} was rejected: "${data.reviewNotes.trim()}"`
      ]);
    } catch (e) {
      console.warn("Notification error on reject:", e.message);
    }

    return res.rows[0];
  },

  // 6. Request Changes on Equipment Request
  async requestChangesEquipmentRequest(requestId, pmUserId, pmUser, data) {
    if (!data.reviewNotes || data.reviewNotes.trim() === '') {
      throw new Error("Review comments are strictly required when requesting changes.");
    }

    const existingRes = await pool.query(`
      SELECT r.*, p."projectName"
      FROM equipment_requests r
      LEFT JOIN projects p ON r."projectId" = p.id
      WHERE r.id = $1
    `, [requestId]);
    if (existingRes.rows.length === 0) {
      throw new Error("Equipment request not found");
    }
    const current = existingRes.rows[0];

    const history = current.approvalHistory || [];
    history.push({
      timestamp: new Date().toISOString(),
      decision: "CHANGES_REQUESTED",
      reviewerId: pmUserId,
      reviewerName: pmUser.fullName || "Project Manager",
      note: data.reviewNotes.trim()
    });

    const res = await pool.query(`
      UPDATE equipment_requests
      SET
        status = 'CHANGES_REQUESTED',
        "reviewedById" = $1,
        "reviewedAt" = NOW(),
        "reviewNotes" = $2,
        "approvalHistory" = $3::jsonb,
        "updatedAt" = NOW()
      WHERE id = $4
      RETURNING *
    `, [
      pmUserId,
      data.reviewNotes.trim(),
      JSON.stringify(history),
      requestId
    ]);

    // Notify Site Engineer
    try {
      await pool.query(`
        INSERT INTO notifications (id, "userId", title, message, type, "isRead", "createdAt")
        VALUES (
          gen_random_uuid(),
          $1,
          'Action Needed: Equipment Changes Requested',
          $2,
          'NOTICE',
          false,
          NOW()
        )
      `, [
        current.requestedById,
        `Changes requested for ${current.requestNumber}: "${data.reviewNotes.trim()}". Please update and resubmit.`
      ]);
    } catch (e) {
      console.warn("Notification error on change request:", e.message);
    }

    return res.rows[0];
  },

  // 7. Utilization & Maintenance
  async getUtilizationAndMaintenance(pmUserId, filters = {}) {
    const projectIds = await this.getManagedProjectIds(pmUserId);
    const { projectId } = filters;

    const prjConditions = [];
    const params = [];
    let pIdx = 1;

    if (projectId) {
      prjConditions.push(`e."projectId" = $${pIdx}`);
      params.push(projectId);
      pIdx++;
    } else if (projectIds.length > 0) {
      prjConditions.push(`e."projectId" = ANY($${pIdx}::text[])`);
      params.push(projectIds);
      pIdx++;
    }

    const prjWhere = prjConditions.length > 0 ? `WHERE ${prjConditions.join(" AND ")}` : "";

    // Equipment on PM's project sites
    const equipRes = await pool.query(`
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
        e."assignedActivityName",
        e."operatorName",
        e."operatingHours",
        e."rentalCostTotal",
        e."operatingCostTotal",
        e."rentalRateDailyETB",
        e."internalCostPerDayETB",
        e."hourlyRate",
        e."arrivalDate",
        e."rentalStartDate",
        e."rentalEndDate"
      FROM equipment e
      ${prjWhere}
      ORDER BY e."operatingHours" DESC
    `, params);

    const equipmentList = equipRes.rows;

    // Maintenance reports across PM's projects
    const mntWhere = prjConditions.length > 0 ? `WHERE m."projectId" = ANY($1::text[])` : "";
    const mntParams = projectIds.length > 0 ? [projectIds] : [];

    const mntRes = await pool.query(`
      SELECT
        m.id,
        m."maintenanceNumber",
        m."equipmentId",
        e.code as "equipmentCode",
        e.name as "equipmentName",
        m."projectId",
        p."projectName",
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
      LEFT JOIN equipment e ON m."equipmentId" = e.id
      LEFT JOIN projects p ON m."projectId" = p.id
      LEFT JOIN users usr ON m."reportedById" = usr.id
      ${mntWhere}
      ORDER BY m."reportDate" DESC
    `, mntParams);

    // Calculate aggregated metrics
    let totalOperatingHours = 0;
    let totalRentalCosts = 0;
    let totalOperatingCosts = 0;
    let totalMaintenanceCosts = 0;
    let totalDowntimeHours = 0;
    let activeBreakdownCount = 0;

    equipmentList.forEach(eq => {
      totalOperatingHours += parseFloat(eq.operatingHours || 0);
      totalRentalCosts += parseFloat(eq.rentalCostTotal || 0);
      totalOperatingCosts += parseFloat(eq.operatingCostTotal || 0);
    });

    mntRes.rows.forEach(m => {
      totalDowntimeHours += parseFloat(m.downtimeHours || 0);
      totalMaintenanceCosts += parseFloat(m.actualCost || m.estimatedCost || 0);
      if (m.status === 'REPORTED' || m.status === 'UNDER_INSPECTION' || m.status === 'UNDER_REPAIR') {
        activeBreakdownCount++;
      }
    });

    // Identify idle and underutilized equipment
    // Criteria: on-site equipment with < 5 operating hours logged
    const idleEquipment = equipmentList.filter(eq => {
      const hours = parseFloat(eq.operatingHours || 0);
      return eq.status === 'ON_SITE' && hours < 10;
    }).map(eq => ({
      id: eq.id,
      code: eq.code,
      name: eq.name,
      ownership: eq.ownership,
      projectName: eq.projectName,
      operatingHours: parseFloat(eq.operatingHours || 0),
      dailyCost: parseFloat(eq.rentalRateDailyETB || eq.internalCostPerDayETB || 0),
      reason: parseFloat(eq.operatingHours || 0) === 0
        ? "Zero operating hours logged since arrival"
        : "Underutilized (below 10 operating hours recorded)"
    }));

    return {
      summary: {
        totalEquipmentOnSite: equipmentList.length,
        totalOperatingHours: Math.round(totalOperatingHours * 10) / 10,
        totalRentalCosts: Math.round(totalRentalCosts),
        totalOperatingCosts: Math.round(totalOperatingCosts),
        totalMaintenanceCosts: Math.round(totalMaintenanceCosts),
        totalDowntimeHours: Math.round(totalDowntimeHours * 10) / 10,
        activeBreakdowns: activeBreakdownCount,
        idleCount: idleEquipment.length
      },
      equipmentUtilization: equipmentList,
      maintenanceReports: mntRes.rows,
      idleEquipment
    };
  }
};
