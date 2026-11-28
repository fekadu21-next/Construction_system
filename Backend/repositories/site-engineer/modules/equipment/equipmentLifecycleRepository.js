import pool from "../../../../config/db.js";

export const equipmentLifecycleRepository = {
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
    if (eqRes.rows.length === 0) {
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
  }
};
