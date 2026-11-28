import pool from "../../../../config/db.js";

export const equipmentRequestRepository = {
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
  }
};
