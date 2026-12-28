import prisma from "../../config/prisma.js";

let _gmMetricsCache = null;
let _gmMetricsCacheAt = 0;
const GM_METRICS_TTL_MS = 15_000;

export const dashboardService = {
  async getDashboardMetrics() {
    if (_gmMetricsCache && Date.now() - _gmMetricsCacheAt < GM_METRICS_TTL_MS) {
      return _gmMetricsCache;
    }
    const now = new Date();
    const [
      totalUsers,
      activeUsers,
      projects,
      tasks,
      milestones,
      budgets,
      expenses,
      employees,
      attendances,
      materials,
      equipment,
      deliveries,
      pendingAdjustments,
      flaggedReportsCount,
      unreadNotificationsCount,
      recentActivity,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.project.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          status: true,
          budget: true,
          projectManagerId: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.task.findMany({
        select: { projectId: true, status: true, progressPercent: true, dueDate: true },
      }),
      prisma.milestone.findMany({
        select: { status: true },
      }),
      prisma.projectBudget.findMany({
        select: { projectId: true, allocatedAmount: true, revisedAmount: true, spentAmount: true },
      }),
      prisma.projectExpense.findMany({
        select: { projectId: true, amount: true, paymentStatus: true, status: true },
      }),
      prisma.employee.findMany({
        select: { id: true },
      }),
      prisma.attendance.findMany({
        select: { status: true },
      }),
      prisma.material.findMany({
        select: { currentStock: true, reorderLevel: true },
      }),
      prisma.equipment.findMany({
        select: { status: true },
      }),
      prisma.materialDelivery.findMany({
        select: {
          deliveryStatus: true,
          expectedDeliveryDate: true,
          actualDeliveryDate: true,
          damagedQuantity: true,
          missingQuantity: true,
        },
      }),
      prisma.budgetAdjustmentRequest.findMany({
        where: { status: "PENDING" },
        include: {
          project: { select: { id: true, projectName: true } },
          projectManager: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.progressReport.count({
        where: { reviewStatus: "FLAGGED" },
      }),
      prisma.notification.count({
        where: {
          isRead: false,
          OR: [{ recipientRole: "GENERAL_MANAGER" }, { recipientRole: null, recipientUserId: null }],
        },
      }),
      prisma.auditLog.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          actor: {
            select: {
              fullName: true,
              email: true,
              role: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    let projectsWithoutManager = 0;
    for (const p of projects) {
      if (p.status && statusCounts[p.status] !== undefined) {
        statusCounts[p.status] += 1;
      }
      if (!p.projectManagerId) projectsWithoutManager += 1;
    }

    const totalProjects = projects.length;
    const projectsWithManager = Math.max(0, totalProjects - projectsWithoutManager);

    // Budgets & Expenses
    const budgetByProj = new Map();
    for (const b of budgets) {
      const amt = Number(b.revisedAmount ?? b.allocatedAmount ?? 0);
      if (!budgetByProj.has(b.projectId)) budgetByProj.set(b.projectId, { planned: 0, fallbackSpent: 0 });
      const agg = budgetByProj.get(b.projectId);
      agg.planned += amt;
      agg.fallbackSpent += Number(b.spentAmount || 0);
    }

    const expByProj = new Map();
    let paidOutflow = 0;
    for (const e of expenses) {
      const amt = Number(e.amount || 0);
      expByProj.set(e.projectId, (expByProj.get(e.projectId) || 0) + amt);
      if (e.paymentStatus === "PAID" || e.status === "PAID") paidOutflow += amt;
    }

    let totalPlannedBudget = 0;
    let totalActualSpent = 0;
    for (const p of projects) {
      const b = budgetByProj.get(p.id);
      const planned = b && b.planned > 0 ? b.planned : Number(p.budget || 0);
      const spent = expByProj.get(p.id) || b?.fallbackSpent || 0;
      totalPlannedBudget += planned;
      totalActualSpent += spent;
    }
    const utilizationPct = totalPlannedBudget > 0 ? Math.round((totalActualSpent / totalPlannedBudget) * 100) : 0;

    // Schedule & Tasks
    const taskByProj = new Map();
    let taskProgressSum = 0;
    let completedTasks = 0;
    let overdueTasks = 0;
    for (const t of tasks) {
      const pct = Number(t.progressPercent || 0);
      taskProgressSum += pct;
      if (t.status === "COMPLETED") completedTasks += 1;
      if (t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED" && t.status !== "CANCELLED") {
        overdueTasks += 1;
      }
      if (!taskByProj.has(t.projectId)) taskByProj.set(t.projectId, { sum: 0, count: 0 });
      const tb = taskByProj.get(t.projectId);
      tb.sum += pct;
      tb.count += 1;
    }
    const avgProgressPct = tasks.length > 0 ? Math.round(taskProgressSum / tasks.length) : 0;
    const completedMilestones = milestones.filter((m) => m.status === "COMPLETED").length;

    // Workforce
    let attendedWeighted = 0;
    for (const a of attendances) {
      if (a.status === "PRESENT" || a.status === "LATE") attendedWeighted += 1;
      else if (a.status === "HALF_DAY") attendedWeighted += 0.5;
    }
    const attendanceRatePct = attendances.length > 0 ? Math.round((attendedWeighted / attendances.length) * 100) : 100;

    // Supply & Fleet
    const lowStockMaterials = materials.filter(
      (m) => Number(m.currentStock || 0) <= Number(m.reorderLevel || 0)
    ).length;
    const operationalEquipment = equipment.filter(
      (eq) => eq.status !== "OUT_OF_SERVICE" && eq.status !== "MAINTENANCE"
    ).length;
    const operationalEquipmentPct =
      equipment.length > 0 ? Math.round((operationalEquipment / equipment.length) * 100) : 100;

    const delivered = deliveries.filter((d) => d.deliveryStatus === "DELIVERED");
    const onTimeDelivered = delivered.filter(
      (d) => d.actualDeliveryDate && d.expectedDeliveryDate && new Date(d.actualDeliveryDate) <= new Date(d.expectedDeliveryDate)
    ).length;
    const onTimeDeliveryPct = delivered.length > 0 ? Math.round((onTimeDelivered / delivered.length) * 100) : 100;
    const deliveryIssues = deliveries.filter(
      (d) =>
        Number(d.damagedQuantity || 0) > 0 ||
        Number(d.missingQuantity || 0) > 0 ||
        (d.deliveryStatus !== "DELIVERED" && d.expectedDeliveryDate && new Date(d.expectedDeliveryDate) < now)
    ).length;

    // Top 5 active projects by budget
    const topProjects = projects
      .map((p) => {
        const b = budgetByProj.get(p.id);
        const planned = b && b.planned > 0 ? b.planned : Number(p.budget || 0);
        const spent = expByProj.get(p.id) || b?.fallbackSpent || 0;
        const tb = taskByProj.get(p.id);
        return {
          id: p.id,
          projectName: p.projectName,
          projectCode: p.projectCode,
          status: p.status,
          plannedBudget: planned,
          actualSpent: spent,
          budgetBurnPct: planned > 0 ? Math.round((spent / planned) * 100) : 0,
          schedulePct: tb && tb.count > 0 ? Math.round(tb.sum / tb.count) : 0,
        };
      })
      .sort((a, b) => b.plannedBudget - a.plannedBudget)
      .slice(0, 5);

    const pendingAdjustmentsList = pendingAdjustments.map((adj) => ({
      id: adj.id,
      requestNumber: adj.requestNumber,
      projectName: adj.project?.projectName || "Unknown Project",
      requestedAmount: Number(adj.requestedAmount || 0),
      requestedByName: adj.projectManager?.fullName || "Project Manager",
    }));

    _gmMetricsCache = {
      totalUsers,
      activeUsers,
      totalProjects,
      projectsByStatus: statusCounts,
      projectsWithManager,
      projectsWithoutManager,
      finance: {
        plannedBudget: totalPlannedBudget,
        actualSpent: totalActualSpent,
        paidOutflow,
        remainingBudget: totalPlannedBudget - totalActualSpent,
        utilizationPct,
      },
      schedule: {
        totalTasks: tasks.length,
        completedTasks,
        overdueTasks,
        avgProgressPct,
        totalMilestones: milestones.length,
        completedMilestones,
      },
      workforce: {
        totalWorkers: employees.length,
        attendanceRatePct,
      },
      supply: {
        totalMaterials: materials.length,
        lowStockMaterials,
        totalEquipment: equipment.length,
        operationalEquipmentPct,
        totalDeliveries: deliveries.length,
        onTimeDeliveryPct,
        deliveryIssues,
      },
      actionQueue: {
        totalActions: pendingAdjustmentsList.length + flaggedReportsCount + unreadNotificationsCount,
        pendingAdjustmentsCount: pendingAdjustmentsList.length,
        flaggedReportsCount,
        unreadNotificationsCount,
        pendingAdjustmentsList,
      },
      topProjects,
      recentActivity,
    };
    _gmMetricsCacheAt = Date.now();
    return _gmMetricsCache;
  },

  async getAuditLogs({
    page = 1,
    limit = 15,
    action = "",
    entityType = "",
    actorUserId = "",
    search = "",
    criticalOnly = false,
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    const skip = (page - 1) * limit;
    const where = {};

    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (actorUserId) where.actorUserId = actorUserId;

    if (criticalOnly) {
      where.OR = [
        { action: { contains: "REJECT", mode: "insensitive" } },
        { action: { contains: "DELETE", mode: "insensitive" } },
        { action: { contains: "ADJUST", mode: "insensitive" } },
        { action: { contains: "DEACTIVATE", mode: "insensitive" } },
        { action: { contains: "SUSPEND", mode: "insensitive" } },
        { action: { contains: "FLAG", mode: "insensitive" } },
      ];
    }

    if (search && search.trim()) {
      const q = search.trim();
      const searchConditions = [
        { action: { contains: q, mode: "insensitive" } },
        { entityType: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q, mode: "insensitive" } },
        { actor: { fullName: { contains: q, mode: "insensitive" } } },
        { actor: { email: { contains: q, mode: "insensitive" } } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [logs, total, allMeta] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          actor: {
            select: {
              id: true,
              fullName: true,
              email: true,
              role: { select: { name: true } },
            },
          },
        },
      }),
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        select: {
          action: true,
          entityType: true,
          actorUserId: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              fullName: true,
              role: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const actionCounts = new Map();
    const entityCounts = new Map();
    const actorMap = new Map();
    const dailyMap = new Map();

    let last24hEvents = 0;
    let last7dEvents = 0;
    let criticalActionsCount = 0;

    for (const row of allMeta) {
      const dt = new Date(row.createdAt);
      if (dt >= dayAgo) last24hEvents += 1;
      if (dt >= weekAgo) last7dEvents += 1;

      const actUpper = String(row.action || "").toUpperCase();
      if (
        actUpper.includes("REJECT") ||
        actUpper.includes("DELETE") ||
        actUpper.includes("ADJUST") ||
        actUpper.includes("DEACTIVATE") ||
        actUpper.includes("SUSPEND") ||
        actUpper.includes("FLAG")
      ) {
        criticalActionsCount += 1;
      }

      actionCounts.set(row.action, (actionCounts.get(row.action) || 0) + 1);
      entityCounts.set(row.entityType, (entityCounts.get(row.entityType) || 0) + 1);

      if (row.actorUserId && row.actor) {
        if (!actorMap.has(row.actorUserId)) {
          actorMap.set(row.actorUserId, {
            id: row.actorUserId,
            fullName: row.actor.fullName,
            roleName: row.actor.role?.name || "USER",
            count: 0,
          });
        }
        actorMap.get(row.actorUserId).count += 1;
      }

      const dayKey = dt.toISOString().slice(0, 10);
      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);
    }

    const dailyTrend = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, count]) => ({
        date,
        label: new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        count,
      }));

    const mappedLogs = logs.map((l) => ({
      ...l,
      actorName: l.actor?.fullName || "System",
      actorEmail: l.actor?.email || "",
      actorRole: l.actor?.role?.name || "SYSTEM",
    }));

    return {
      logs: mappedLogs,
      total,
      page,
      limit,
      summary: {
        totalEvents: allMeta.length,
        last24hEvents,
        last7dEvents,
        uniqueActorsCount: actorMap.size,
        criticalActionsCount,
        actionsList: Array.from(actionCounts.entries())
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count),
        entitiesList: Array.from(entityCounts.entries())
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count),
        actorsList: Array.from(actorMap.values()).sort((a, b) => b.count - a.count),
        dailyTrend,
      },
    };
  },

  async getInventoryOverview() {
    const [
      materials,
      categories,
      deliveries,
      consumptions,
      adjustments,
      pendingRequests,
      projects,
    ] = await Promise.all([
      prisma.material.findMany({
        where: { isActive: true },
        include: {
          category: { select: { id: true, name: true } },
          createdBy: { select: { id: true, fullName: true } },
        },
        orderBy: { code: "asc" },
      }),
      prisma.materialCategory.findMany({
        include: { _count: { select: { materials: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.materialDelivery.findMany({
        where: { deliveryStatus: { in: ["DELIVERED", "PARTIAL"] } },
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
              siteEngineer: { select: { id: true, fullName: true } },
            },
          },
          material: {
            select: {
              id: true,
              code: true,
              name: true,
              unit: true,
              reorderLevel: true,
              category: { select: { name: true } },
            },
          },
        },
      }),
      prisma.materialConsumption.findMany({
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
              siteEngineer: { select: { id: true, fullName: true } },
            },
          },
          material: {
            select: {
              id: true,
              code: true,
              name: true,
              unit: true,
              reorderLevel: true,
              category: { select: { name: true } },
            },
          },
        },
      }),
      prisma.materialStockAdjustment.findMany({
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
              siteEngineer: { select: { id: true, fullName: true } },
            },
          },
          material: {
            select: {
              id: true,
              code: true,
              name: true,
              unit: true,
              reorderLevel: true,
              category: { select: { name: true } },
            },
          },
        },
      }),
      prisma.materialRequest.findMany({
        where: { status: { in: ["PENDING", "CHANGES_REQUESTED", "PARTIALLY_APPROVED"] } },
        orderBy: { createdAt: "desc" },
        include: {
          project: {
            select: { id: true, projectName: true, projectCode: true, location: true },
          },
          requestedBy: { select: { id: true, fullName: true } },
          items: true,
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        orderBy: { projectName: "asc" },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          location: true,
          siteEngineer: { select: { id: true, fullName: true } },
        },
      }),
    ]);

    const matMap = new Map(materials.map((m) => [m.id, m]));

    // Build per-(materialId, projectId) site inventory balances
    const siteMap = new Map();
    const ensureSiteRow = (materialObj, projectObj) => {
      if (!materialObj || !projectObj) return null;
      const key = `${materialObj.id}__${projectObj.id}`;
      if (!siteMap.has(key)) {
        const fullMat = matMap.get(materialObj.id) || materialObj;
        siteMap.set(key, {
          id: key,
          materialId: fullMat.id,
          code: fullMat.code,
          name: fullMat.name,
          categoryId: fullMat.categoryId || null,
          categoryName: fullMat.category?.name || "Uncategorized",
          unit: fullMat.unit,
          reorderLevel: Number(fullMat.reorderLevel || 0),
          projectId: projectObj.id,
          projectName: projectObj.projectName,
          projectCode: projectObj.projectCode || "",
          siteName: projectObj.location || "Main Site",
          siteEngineerName: projectObj.siteEngineer?.fullName || "Unassigned",
          deliveredQty: 0,
          consumedQty: 0,
          adjustmentQty: 0,
        });
      }
      return siteMap.get(key);
    };

    for (const d of deliveries) {
      const row = ensureSiteRow(d.material, d.project);
      if (row) row.deliveredQty += Number(d.receivedQuantity || 0);
    }
    for (const c of consumptions) {
      const row = ensureSiteRow(c.material, c.project);
      if (row) row.consumedQty += Number(c.quantity || 0);
    }
    for (const a of adjustments) {
      const row = ensureSiteRow(a.material, a.project);
      if (row) row.adjustmentQty += Number(a.quantity || 0);
    }

    const siteInventory = Array.from(siteMap.values())
      .map((r) => {
        const availableQty = Math.max(
          0,
          Math.round((r.deliveredQty - r.consumedQty + r.adjustmentQty) * 100) / 100
        );
        const status =
          availableQty <= 0
            ? "OUT_OF_STOCK"
            : availableQty <= r.reorderLevel
            ? "LOW_STOCK"
            : "IN_STOCK";
        return {
          ...r,
          availableQty,
          status,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code) || a.projectName.localeCompare(b.projectName));

    // Central catalogue classification + affected project/site hints
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    const catalogueAlerts = [];

    const catalogueMaterials = materials.map((m) => {
      const cur = Number(m.currentStock || 0);
      const reorder = Number(m.reorderLevel || 0);
      const status =
        cur <= 0 ? "OUT_OF_STOCK" : cur <= reorder ? "LOW_STOCK" : "IN_STOCK";
      if (status === "IN_STOCK") inStockCount += 1;
      else if (status === "LOW_STOCK") lowStockCount += 1;
      else outOfStockCount += 1;

      const linkedSites = siteInventory.filter((s) => s.materialId === m.id);
      const affectedSites = linkedSites.filter(
        (s) => s.status === "LOW_STOCK" || s.status === "OUT_OF_STOCK"
      );

      if (status !== "IN_STOCK") {
        catalogueAlerts.push({
          id: `cat_${m.id}`,
          materialId: m.id,
          code: m.code,
          name: m.name,
          categoryName: m.category?.name || "Uncategorized",
          unit: m.unit,
          availableQty: cur,
          reorderLevel: reorder,
          status,
          scope: "Central Warehouse",
          projectId: affectedSites[0]?.projectId || linkedSites[0]?.projectId || null,
          projectName: affectedSites[0]?.projectName || linkedSites[0]?.projectName || "Central Warehouse",
          siteName: affectedSites[0]?.siteName || linkedSites[0]?.siteName || "Main Store",
        });
      }

      return {
        id: m.id,
        code: m.code,
        name: m.name,
        unit: m.unit,
        currentStock: cur,
        reorderLevel: reorder,
        description: m.description,
        categoryId: m.categoryId,
        categoryName: m.category?.name || "Uncategorized",
        createdByName: m.createdBy?.fullName || "Procurement Officer",
        status,
      };
    });

    const siteAlerts = siteInventory
      .filter((s) => s.status !== "IN_STOCK")
      .map((s) => ({
        id: `site_${s.id}`,
        materialId: s.materialId,
        code: s.code,
        name: s.name,
        categoryName: s.categoryName,
        unit: s.unit,
        availableQty: s.availableQty,
        reorderLevel: s.reorderLevel,
        status: s.status,
        scope: "Construction Site",
        projectId: s.projectId,
        projectName: s.projectName,
        siteName: s.siteName,
      }));

    return {
      overview: {
        totalRegistered: materials.length,
        inStock: inStockCount,
        lowStock: lowStockCount,
        outOfStock: outOfStockCount,
        totalSiteAllocations: siteInventory.length,
        attentionCount: catalogueAlerts.length,
        pendingRequestsCount: pendingRequests.length,
      },
      catalogueAlerts,
      siteAlerts,
      siteInventory,
      catalogueMaterials,
      categories,
      pendingRequests,
      projects,
    };
  },

  async getEquipmentOverview() {
    const [equipment, pendingRequests, projects] = await Promise.all([
      prisma.equipment.findMany({
        orderBy: { code: "asc" },
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
            },
          },
          supplier: { select: { id: true, name: true, code: true } },
          usageLogs: {
            take: 10,
            orderBy: { activityDate: "desc" },
            include: {
              project: { select: { projectName: true } },
              loggedBy: { select: { fullName: true } },
            },
          },
          maintenanceReports: {
            take: 10,
            orderBy: { reportDate: "desc" },
            include: {
              reportedBy: { select: { fullName: true } },
            },
          },
        },
      }),
      prisma.equipmentRequest.findMany({
        where: { status: { in: ["PENDING", "CHANGES_REQUESTED", "PARTIALLY_APPROVED"] } },
        orderBy: { createdAt: "desc" },
        include: {
          project: {
            select: { id: true, projectName: true, projectCode: true, location: true },
          },
          requestedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        orderBy: { projectName: "asc" },
        select: { id: true, projectName: true, projectCode: true, location: true },
      }),
    ]);

    const mappedEquipment = equipment.map((eq) => {
      const dailyRate =
        eq.ownership === "RENTED"
          ? Number(eq.rentalRateDailyETB || 0)
          : Number(eq.internalCostPerDayETB || 0);
      return {
        id: eq.id,
        code: eq.code,
        name: eq.name,
        model: eq.model,
        category: eq.category,
        ownership: eq.ownership,
        status: eq.status,
        condition: eq.condition,
        serialOrPlate: eq.serialOrPlate,
        agreementRef: eq.agreementRef,
        fuelRateType: eq.fuelRateType,
        supplierName: eq.supplier?.name || eq.supplierName || "Company Fleet",
        supplierContact: eq.supplierContact || null,
        projectId: eq.projectId,
        projectName: eq.project?.projectName || eq.projectName || "Central Yard",
        siteName: eq.project?.location || "Main Yard",
        assignedActivityName: eq.assignedActivityName || null,
        operatorName: eq.operatorName || "Unassigned",
        currentHourMeter: eq.currentHourMeter ? Number(eq.currentHourMeter) : 0,
        nextServiceHours: eq.nextServiceHours ? Number(eq.nextServiceHours) : null,
        operatingHours: eq.operatingHours ? Number(eq.operatingHours) : 0,
        dailyRateETB: dailyRate,
        rentalCostTotal: eq.rentalCostTotal ? Number(eq.rentalCostTotal) : 0,
        operatingCostTotal: eq.operatingCostTotal ? Number(eq.operatingCostTotal) : 0,
        rentalStartDate: eq.rentalStartDate,
        rentalEndDate: eq.rentalEndDate,
        arrivalDate: eq.arrivalDate,
        notes: eq.notes || null,
        usageLogs: eq.usageLogs || [],
        maintenanceReports: eq.maintenanceReports || [],
      };
    });

    const categories = Array.from(new Set(mappedEquipment.map((e) => e.category))).sort();

    return {
      overview: {
        totalRegistered: mappedEquipment.length,
        onSite: mappedEquipment.filter((e) => e.status === "ON_SITE").length,
        available: mappedEquipment.filter((e) => e.status === "AVAILABLE").length,
        maintenance: mappedEquipment.filter((e) => e.status === "UNDER_MAINTENANCE").length,
        returned: mappedEquipment.filter((e) => e.status === "RETURNED").length,
        companyOwned: mappedEquipment.filter((e) => e.ownership === "COMPANY_OWNED").length,
        rented: mappedEquipment.filter((e) => e.ownership === "RENTED").length,
      },
      equipment: mappedEquipment,
      categories,
      pendingRequests,
      projects,
    };
  },

  async getProcurementOverview() {
    const [suppliers, deliveries, supplierInvoices, equipment, projects] =
      await Promise.all([
        prisma.supplier.findMany({
          orderBy: { name: "asc" },
        }),
        prisma.materialDelivery.findMany({
          orderBy: { expectedDeliveryDate: "desc" },
          include: {
            project: { select: { id: true, projectName: true, projectCode: true, location: true } },
            material: { select: { id: true, name: true, code: true, unit: true } },
          },
        }),
        prisma.supplierInvoice.findMany({
          orderBy: { invoiceDate: "desc" },
          include: {
            project: { select: { id: true, projectName: true, projectCode: true } },
          },
        }),
        prisma.equipment.findMany({
          where: { ownership: "RENTED" },
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            supplierId: true,
            supplierName: true,
            rentalRateDailyETB: true,
            agreementRef: true,
            project: { select: { id: true, projectName: true } },
          },
        }),
        prisma.project.findMany({
          where: { archivedAt: null },
          select: { id: true, projectName: true, projectCode: true },
          orderBy: { projectName: "asc" },
        }),
      ]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const enrichedDeliveries = deliveries.map((d) => {
      const damaged = Number(d.damagedQuantity || 0);
      const missing = Number(d.missingQuantity || 0);
      const hasDiscrepancy = damaged > 0 || missing > 0;
      const isPending = [
        "PENDING",
        "IN_TRANSIT",
        "PARTIAL",
        "PARTIALLY_DELIVERED",
        "SCHEDULED",
        "DELAYED",
      ].includes(d.deliveryStatus);
      const isOverdue = isPending && d.expectedDeliveryDate && new Date(d.expectedDeliveryDate) < todayStart;
      const isOnTime =
        d.deliveryStatus === "DELIVERED" &&
        d.actualDeliveryDate &&
        d.expectedDeliveryDate &&
        new Date(d.actualDeliveryDate) <= new Date(d.expectedDeliveryDate);

      return {
        id: d.id,
        deliveryNumber: d.deliveryNumber,
        materialId: d.materialId,
        materialName: d.materialName || d.material?.name || "Material",
        materialCode: d.material?.code || "",
        unit: d.unit || d.material?.unit || "",
        projectId: d.projectId,
        projectName: d.project?.projectName || "Project",
        supplierId: d.supplierId,
        supplierName: d.supplierName || "Unknown Supplier",
        orderedQuantity: Number(d.orderedQuantity || 0),
        receivedQuantity: Number(d.receivedQuantity || 0),
        damagedQuantity: damaged,
        missingQuantity: missing,
        discrepancyReason: d.discrepancyReason || null,
        expectedDeliveryDate: d.expectedDeliveryDate,
        actualDeliveryDate: d.actualDeliveryDate,
        deliveryStatus: d.deliveryStatus,
        carrier: d.carrier || null,
        trackingNumber: d.trackingNumber || null,
        receivedByName: d.receivedByName || null,
        hasDiscrepancy,
        isOverdue,
        isOnTime,
      };
    });

    const enrichedInvoices = supplierInvoices.map((inv) => {
      const totalAmount = Number(inv.totalAmount || 0);
      const paidAmount = Number(inv.paidAmount || 0);
      const balanceDue =
        inv.balanceDue !== null && inv.balanceDue !== undefined
          ? Number(inv.balanceDue)
          : Math.max(0, totalAmount - paidAmount);
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        projectId: inv.projectId,
        projectName: inv.project?.projectName || "Project",
        supplierId: inv.supplierId,
        supplierName: inv.supplierName || "Supplier",
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        totalAmount,
        paidAmount,
        balanceDue,
        currency: inv.currency || "ETB",
        status: inv.status,
      };
    });

    // Compute per-supplier performance metrics from deliveries, rented equipment, and invoices
    const enrichedSuppliers = suppliers.map((s) => {
      const sNameNorm = (s.name || "").trim().toLowerCase();
      const sDeliveries = enrichedDeliveries.filter(
        (d) => d.supplierId === s.id || (sNameNorm && (d.supplierName || "").trim().toLowerCase() === sNameNorm)
      );
      const delivered = sDeliveries.filter((d) => d.deliveryStatus === "DELIVERED");
      const onTimeCount = delivered.filter((d) => d.isOnTime).length;
      const cleanCount = sDeliveries.filter((d) => !d.hasDiscrepancy).length;

      const onTimeRate = delivered.length > 0 ? Math.round((onTimeCount / delivered.length) * 100) : null;
      const cleanRate = sDeliveries.length > 0 ? Math.round((cleanCount / sDeliveries.length) * 100) : null;

      const sEquip = equipment.filter(
        (eq) => eq.supplierId === s.id || (sNameNorm && (eq.supplierName || "").trim().toLowerCase() === sNameNorm)
      );
      const sInvoices = enrichedInvoices.filter(
        (inv) => inv.supplierId === s.id || (sNameNorm && (inv.supplierName || "").trim().toLowerCase() === sNameNorm)
      );
      const totalInvoicedETB = sInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0);

      return {
        id: s.id,
        code: s.code,
        name: s.name,
        contactPerson: s.contactPerson,
        email: s.email,
        phone: s.phone,
        address: s.address,
        city: s.city,
        country: s.country,
        taxId: s.taxId,
        paymentTerms: s.paymentTerms,
        isActive: s.isActive,
        deliveriesCount: sDeliveries.length,
        deliveredCount: delivered.length,
        onTimeRate,
        cleanRate,
        rentedEquipmentCount: sEquip.length,
        totalInvoicedETB,
        deliveries: sDeliveries,
        rentedEquipment: sEquip,
        invoices: sInvoices,
      };
    });

    return {
      suppliers: enrichedSuppliers,
      deliveries: enrichedDeliveries,
      invoices: enrichedInvoices,
      projects,
    };
  },

  async reviewMaterialRequest(id, { status, reviewNotes, rejectionReason }, user) {
    const allowedStatuses = ["APPROVED", "REJECTED", "CHANGES_REQUESTED", "SENT_TO_PROCUREMENT"];
    if (!allowedStatuses.includes(status)) {
      const err = new Error("Invalid review status");
      err.status = 400;
      throw err;
    }

    const existing = await prisma.materialRequest.findUnique({
      where: { id },
      include: { project: { select: { projectName: true } } },
    });
    if (!existing) {
      const err = new Error("Material request not found");
      err.status = 404;
      throw err;
    }

    const prevHistory = Array.isArray(existing.approvalHistory) ? existing.approvalHistory : [];
    const newEntry = {
      action: status,
      by: user?.fullName || "General Manager",
      role: user?.role || "GENERAL_MANAGER",
      notes: reviewNotes || rejectionReason || "",
      timestamp: new Date().toISOString(),
    };

    const updated = await prisma.materialRequest.update({
      where: { id },
      data: {
        status,
        reviewedById: user?.id || null,
        reviewedAt: new Date(),
        reviewNotes: reviewNotes || existing.reviewNotes,
        rejectionReason: status === "REJECTED" ? rejectionReason || reviewNotes || "Rejected by General Manager" : existing.rejectionReason,
        approvalHistory: [...prevHistory, newEntry],
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        requestedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        items: true,
      },
    });

    if (user?.id) {
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: `GM_${status}_MATERIAL_REQUEST`,
          entityType: "MaterialRequest",
          entityId: id,
          metadata: {
            requestNumber: existing.requestNumber,
            project: existing.project?.projectName,
            notes: reviewNotes || rejectionReason || "",
          },
        },
      }).catch(() => {});
    }

    return updated;
  },

  async adjustMaterialStock(materialId, { quantity, movementType, notes, reference }, user) {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      const err = new Error("Quantity must be greater than zero");
      err.status = 400;
      throw err;
    }
    const validTypes = ["RECEIPT", "ISSUANCE", "ADJUSTMENT"];
    if (!validTypes.includes(movementType)) {
      const err = new Error("Invalid movement type");
      err.status = 400;
      throw err;
    }

    const material = await prisma.material.findUnique({ where: { id: materialId } });
    if (!material) {
      const err = new Error("Material not found");
      err.status = 404;
      throw err;
    }

    const current = Number(material.currentStock || 0);
    let nextStock = current;
    if (movementType === "RECEIPT") {
      nextStock = current + qty;
    } else if (movementType === "ISSUANCE") {
      if (current < qty) {
        const err = new Error(`Insufficient stock (${current} ${material.unit} available)`);
        err.status = 400;
        throw err;
      }
      nextStock = current - qty;
    } else {
      nextStock = qty;
    }

    const [updatedMaterial, movement] = await prisma.$transaction([
      prisma.material.update({
        where: { id: materialId },
        data: { currentStock: nextStock },
        include: { category: { select: { id: true, name: true } } },
      }),
      prisma.stockMovement.create({
        data: {
          materialId,
          movementType,
          quantity: qty,
          reference: reference || "GM-EXEC-ADJ",
          notes: notes || "Executive stock adjustment by General Manager",
          createdById: user?.id || null,
        },
      }),
    ]);

    return { material: updatedMaterial, movement };
  },

  async getWorkforceOverview() {
    const SYSTEM_ROLE_TRADES = [
      "GENERAL_MANAGER",
      "PROJECT_MANAGER",
      "HR_MANAGER",
      "SITE_ENGINEER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
      "SUPERVISOR",
      "SUPERVISER",
    ];

    const [employees, projects, attendances] = await Promise.all([
      prisma.employee.findMany({
        where: {
          trade: { notIn: SYSTEM_ROLE_TRADES },
        },
        orderBy: { fullName: "asc" },
        include: {
          assignedProject: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
            },
          },
          projectAssignments: {
            where: { status: "ACTIVE" },
            include: {
              project: {
                select: {
                  id: true,
                  projectName: true,
                  projectCode: true,
                  location: true,
                },
              },
            },
          },
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        orderBy: { projectName: "asc" },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          location: true,
          status: true,
          projectManager: { select: { id: true, fullName: true } },
          supervisor: { select: { id: true, fullName: true } },
          siteEngineer: { select: { id: true, fullName: true } },
        },
      }),
      prisma.attendance.findMany({
        orderBy: { date: "desc" },
        select: {
          id: true,
          employeeId: true,
          projectId: true,
          date: true,
          status: true,
          checkInTime: true,
          checkOutTime: true,
          workHours: true,
          overtimeHours: true,
          team: true,
          notes: true,
          approvalStatus: true,
          recordedBy: { select: { id: true, fullName: true } },
        },
      }),
    ]);

    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekAgoKey = weekAgo.toISOString().slice(0, 10);
    const monthPrefix = todayKey.slice(0, 7); // YYYY-MM

    // Aggregate attendance totals per employee (overall, today, weekly, monthly)
    const attByEmployee = new Map();
    for (const a of attendances) {
      if (!attByEmployee.has(a.employeeId)) {
        attByEmployee.set(a.employeeId, {
          totalDays: 0,
          presentDays: 0,
          lateDays: 0,
          halfDays: 0,
          absentDays: 0,
          leaveDays: 0,
          totalWorkHours: 0,
          totalOvertimeHours: 0,
          today: null,
          weekly: { present: 0, late: 0, halfDay: 0, absent: 0, total: 0, days: [] },
          monthly: { present: 0, late: 0, halfDay: 0, absent: 0, total: 0, hours: 0, overtime: 0 },
          lastDate: a.date,
          lastStatus: a.status,
          lastRecordedBy: a.recordedBy?.fullName || null,
          teams: new Set(),
          recentLogs: [],
        });
      }
      const stats = attByEmployee.get(a.employeeId);
      const dateKey = new Date(a.date).toISOString().slice(0, 10);

      stats.totalDays += 1;
      if (a.status === "PRESENT") stats.presentDays += 1;
      else if (a.status === "LATE") stats.lateDays += 1;
      else if (a.status === "HALF_DAY") stats.halfDays += 1;
      else if (a.status === "ABSENT") stats.absentDays += 1;
      else if (a.status === "ON_LEAVE") stats.leaveDays += 1;

      stats.totalWorkHours += Number(a.workHours || 0);
      stats.totalOvertimeHours += Number(a.overtimeHours || 0);
      if (a.team) stats.teams.add(a.team);

      const logEntry = {
        id: a.id,
        date: dateKey,
        status: a.status,
        checkInTime: a.checkInTime,
        checkOutTime: a.checkOutTime,
        workHours: Number(a.workHours || 0),
        overtimeHours: Number(a.overtimeHours || 0),
        team: a.team,
        notes: a.notes,
        approvalStatus: a.approvalStatus,
        projectId: a.projectId,
        recordedBy: a.recordedBy?.fullName || "Site Supervisor",
      };

      if (dateKey === todayKey && !stats.today) {
        stats.today = logEntry;
      }

      if (dateKey >= weekAgoKey && dateKey <= todayKey) {
        stats.weekly.total += 1;
        if (a.status === "PRESENT") stats.weekly.present += 1;
        else if (a.status === "LATE") stats.weekly.late += 1;
        else if (a.status === "HALF_DAY") stats.weekly.halfDay += 1;
        else if (a.status === "ABSENT") stats.weekly.absent += 1;
        stats.weekly.days.push(logEntry);
      }

      if (dateKey.startsWith(monthPrefix)) {
        stats.monthly.total += 1;
        if (a.status === "PRESENT") stats.monthly.present += 1;
        else if (a.status === "LATE") stats.monthly.late += 1;
        else if (a.status === "HALF_DAY") stats.monthly.halfDay += 1;
        else if (a.status === "ABSENT") stats.monthly.absent += 1;
        stats.monthly.hours += Number(a.workHours || 0);
        stats.monthly.overtime += Number(a.overtimeHours || 0);
      }

      if (stats.recentLogs.length < 45) {
        stats.recentLogs.push(logEntry);
      }
    }

    // Build enriched workers list + collect distinct sites per project
    const sitesByProject = new Map();
    const enrichedWorkers = employees.map((emp) => {
      const activeAssign = emp.projectAssignments?.[0];
      const projectId = emp.assignedProjectId || activeAssign?.projectId || null;
      const projectObj = emp.assignedProject || activeAssign?.project || null;
      const att = attByEmployee.get(emp.id);

      const siteName =
        emp.workTeam ||
        activeAssign?.workTeam ||
        (att && att.teams.size > 0 ? Array.from(att.teams)[0] : null) ||
        projectObj?.location ||
        "Main Site";

      if (projectId && siteName) {
        if (!sitesByProject.has(projectId)) sitesByProject.set(projectId, new Set());
        sitesByProject.get(projectId).add(siteName);
      }

      const totalDays = att?.totalDays || 0;
      const attendedWeighted =
        (att?.presentDays || 0) + (att?.lateDays || 0) + (att?.halfDays || 0) * 0.5;
      const attendanceRate = totalDays > 0 ? Math.round((attendedWeighted / totalDays) * 100) : 0;

      return {
        id: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        phone: emp.phone,
        email: emp.email,
        address: emp.address,
        nationalId: emp.nationalId,
        emergencyContactName: emp.emergencyContactName,
        emergencyContactPhone: emp.emergencyContactPhone,
        trade: emp.trade,
        employmentType: emp.employmentType,
        status: emp.status,
        dailyRate: emp.dailyRate ? Number(emp.dailyRate) : null,
        monthlySalary: emp.monthlySalary ? Number(emp.monthlySalary) : null,
        currency: emp.currency || "ETB",
        hireDate: emp.hireDate,
        workTeam: emp.workTeam,
        createdAt: emp.createdAt,
        projectId,
        projectName: projectObj?.projectName || "Unassigned",
        projectCode: projectObj?.projectCode || "",
        projectLocation: projectObj?.location || "",
        siteName,
        attendance: {
          totalDays,
          presentDays: att?.presentDays || 0,
          lateDays: att?.lateDays || 0,
          halfDays: att?.halfDays || 0,
          absentDays: att?.absentDays || 0,
          leaveDays: att?.leaveDays || 0,
          totalWorkHours: Math.round((att?.totalWorkHours || 0) * 10) / 10,
          totalOvertimeHours: Math.round((att?.totalOvertimeHours || 0) * 10) / 10,
          attendanceRate,
          today: att?.today || null,
          weekly: att?.weekly || { present: 0, late: 0, halfDay: 0, absent: 0, total: 0, days: [] },
          monthly: att?.monthly
            ? {
                ...att.monthly,
                hours: Math.round(att.monthly.hours * 10) / 10,
                overtime: Math.round(att.monthly.overtime * 10) / 10,
              }
            : { present: 0, late: 0, halfDay: 0, absent: 0, total: 0, hours: 0, overtime: 0 },
          lastDate: att?.lastDate || null,
          lastStatus: att?.lastStatus || null,
          lastRecordedBy: att?.lastRecordedBy || null,
          recentLogs: att?.recentLogs || [],
        },
      };
    });

    const enrichedProjects = projects.map((p) => {
      const siteSet = sitesByProject.get(p.id) || new Set();
      if (p.location) siteSet.add(p.location);
      return {
        ...p,
        sites: Array.from(siteSet).sort(),
      };
    });

    return {
      todayKey,
      workers: enrichedWorkers,
      projects: enrichedProjects,
    };
  },

  async getTasksOverview() {
    const now = new Date();
    const projects = await prisma.project.findMany({
      where: { archivedAt: null },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
        status: true,
        projectManager: { select: { id: true, fullName: true } },
        siteEngineer: { select: { id: true, fullName: true } },
      },
      orderBy: { projectName: "asc" },
    });

    const projectMap = new Map(projects.map((p) => [p.id, p]));

    const [tasks, milestones, progressReports] = await Promise.all([
      prisma.task.findMany({
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          milestone: { select: { id: true, milestoneName: true } },
          assignedTo: { select: { id: true, fullName: true } },
          progressUpdates: {
            orderBy: { createdAt: "desc" },
            take: 10,
            include: {
              submittedBy: { select: { id: true, fullName: true } },
            },
          },
        },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      }),
      prisma.milestone.findMany({
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
              siteEngineer: { select: { fullName: true } },
            },
          },
        },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      }),
      prisma.progressReport.findMany({
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          siteEngineer: { select: { id: true, fullName: true } },
          reviewedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const mappedProjects = projects.map((p) => ({
      id: p.id,
      projectName: p.projectName,
      projectCode: p.projectCode,
      siteName: p.location || "Main Site",
      status: p.status,
      projectManagerName: p.projectManager?.fullName || "Unassigned",
      siteEngineerName: p.siteEngineer?.fullName || "Unassigned",
    }));

    const mappedTasks = tasks.map((t) => {
      const proj = t.project || projectMap.get(t.projectId);
      const isOverdue = Boolean(
        t.dueDate &&
          new Date(t.dueDate) < now &&
          t.status !== "COMPLETED" &&
          t.status !== "CANCELLED"
      );
      const isDelayedOrBlocked = Boolean(
        isOverdue ||
          t.status === "DELAYED" ||
          t.status === "BLOCKED" ||
          t.status === "ON_HOLD" ||
          (t.issues && String(t.issues).trim().length > 0)
      );
      return {
        id: t.id,
        taskName: t.taskName,
        wbsCode: t.wbsCode || "",
        description: t.description || "",
        instructions: t.instructions || "",
        issues: t.issues || "",
        projectId: t.projectId,
        projectName: proj?.projectName || "Unknown Project",
        projectCode: proj?.projectCode || "",
        siteName: proj?.location || "Main Site",
        milestoneId: t.milestoneId,
        milestoneName: t.milestone?.milestoneName || "General",
        assignedToId: t.assignedToId,
        assignedToName: t.assignedTo?.fullName || "Unassigned",
        status: t.status,
        priority: t.priority,
        progressPercent: Number(t.progressPercent || 0),
        startDate: t.startDate,
        dueDate: t.dueDate,
        completedAt: t.completedAt,
        isOverdue,
        isDelayedOrBlocked,
        progressUpdates: (t.progressUpdates || []).map((u) => ({
          id: u.id,
          previousPercent: Number(u.previousPercent ?? u.previousProgress ?? 0),
          progressPercent: Number(u.progressPercent ?? u.newProgress ?? 0),
          notes: u.notes || "",
          issues: u.issues || "",
          submittedByName: u.submittedBy?.fullName || "Site Engineer",
          createdAt: u.createdAt,
        })),
      };
    });

    const mappedMilestones = milestones.map((m) => {
      const proj = m.project || projectMap.get(m.projectId);
      const isOverdue = Boolean(
        m.status === "DELAYED" ||
          (m.dueDate && new Date(m.dueDate) < now && m.status !== "COMPLETED")
      );
      return {
        id: m.id,
        milestoneName: m.milestoneName,
        description: m.description || "",
        completionCriteria: m.completionCriteria || "",
        projectId: m.projectId,
        projectName: proj?.projectName || "Unknown Project",
        projectCode: proj?.projectCode || "",
        siteName: proj?.location || "Main Site",
        assignedEngineerName: proj?.siteEngineer?.fullName || "Unassigned",
        weight: Number(m.weight || 0),
        dueDate: m.dueDate,
        progressPercent: Number(m.progressPercent || 0),
        status: m.status,
        verificationStatus: m.verificationStatus || "NONE",
        isOverdue,
      };
    });

    const mappedReports = progressReports.map((r) => {
      const proj = r.project || projectMap.get(r.projectId);
      return {
        id: r.id,
        reportNumber: r.id.slice(0, 8).toUpperCase(),
        reportType: "FIELD REPORT",
        reportTitle: r.reportTitle || "Progress Report",
        createdAt: r.createdAt,
        projectId: r.projectId,
        projectName: proj?.projectName || "Unknown Project",
        projectCode: proj?.projectCode || "",
        siteName: proj?.location || "Main Site",
        siteEngineerName: r.siteEngineer?.fullName || "Site Engineer",
        reviewedByName: r.reviewedBy?.fullName || null,
        reportedProgress: r.reportedProgress ?? "",
        workCompleted: r.workCompleted || "",
        issuesOrDelays: r.issuesOrDelays || "",
        reviewerNotes: r.reviewerNotes || "",
        reviewStatus: r.reviewStatus || "PENDING_REVIEW",
        reviewedAt: r.reviewedAt,
      };
    });

    return {
      projects: mappedProjects,
      tasks: mappedTasks,
      milestones: mappedMilestones,
      progressReports: mappedReports,
    };
  },

  async getFinanceOverview() {
    const [projects, budgets, expenses, adjustmentRequests, revisions, invoices, tasks] = await Promise.all([
      prisma.project.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          location: true,
          status: true,
          budget: true,
        },
        orderBy: { projectName: "asc" },
      }),
      prisma.projectBudget.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.projectExpense.findMany({
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
        },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.budgetAdjustmentRequest.findMany({
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          projectManager: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.budgetRevision.findMany({
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
        },
        orderBy: { revisionDate: "desc" },
      }),
      prisma.supplierInvoice.findMany({
        select: {
          id: true,
          projectId: true,
          totalAmount: true,
          paidAmount: true,
          status: true,
        },
      }),
      prisma.task.findMany({
        select: {
          projectId: true,
          progressPercent: true,
        },
      }),
    ]);

    const budgetByProject = new Map();
    for (const b of budgets) {
      if (!budgetByProject.has(b.projectId)) {
        budgetByProject.set(b.projectId, {
          originalBudget: 0,
          plannedBudget: 0,
          spentAmount: 0,
          contingencyReserve: 0,
          materialsBudget: 0,
          laborBudget: 0,
          equipmentBudget: 0,
        });
      }
      const agg = budgetByProject.get(b.projectId);
      const orig = Number(b.allocatedAmount || 0);
      const rev = b.revisedAmount != null ? Number(b.revisedAmount) : orig;
      agg.originalBudget += orig;
      agg.plannedBudget += rev;
      agg.spentAmount += Number(b.spentAmount || 0);
      agg.contingencyReserve += Number(b.contingencyReserve || 0);
      agg.materialsBudget += Number(b.materialsBudget || 0);
      agg.laborBudget += Number(b.laborBudget || 0);
      agg.equipmentBudget += Number(b.equipmentBudget || 0);
    }

    const revisionsByProject = new Map();
    for (const r of revisions) {
      revisionsByProject.set(r.projectId, (revisionsByProject.get(r.projectId) || 0) + 1);
    }

    const invoicesByProject = new Map();
    for (const inv of invoices) {
      const due = Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0));
      if (!invoicesByProject.has(inv.projectId)) {
        invoicesByProject.set(inv.projectId, { total: 0, paid: 0, due: 0 });
      }
      const bucket = invoicesByProject.get(inv.projectId);
      bucket.total += Number(inv.totalAmount || 0);
      bucket.paid += Number(inv.paidAmount || 0);
      bucket.due += due;
    }

    const progressByProject = new Map();
    for (const t of tasks) {
      if (!progressByProject.has(t.projectId)) {
        progressByProject.set(t.projectId, { sum: 0, count: 0 });
      }
      const p = progressByProject.get(t.projectId);
      p.sum += Number(t.progressPercent || 0);
      p.count += 1;
    }

    const expensesByProject = new Map();
    for (const e of expenses) {
      if (!expensesByProject.has(e.projectId)) {
        expensesByProject.set(e.projectId, {
          total: 0,
          paid: 0,
          unpaid: 0,
          pendingApproval: 0,
          materials: 0,
          labor: 0,
          equipment: 0,
          other: 0,
        });
      }
      const bucket = expensesByProject.get(e.projectId);
      const amt = Number(e.amount || 0);
      bucket.total += amt;

      const isPaid = e.paymentStatus === "PAID" || e.status === "PAID";
      if (isPaid) bucket.paid += amt;
      else bucket.unpaid += amt;

      if (e.approvalStatus === "PENDING") {
        bucket.pendingApproval += amt;
      }

      const cat = String(e.category || "").toUpperCase();
      if (cat.includes("MATERIAL")) bucket.materials += amt;
      else if (cat.includes("LABOR") || cat.includes("WAGE") || cat.includes("PAYROLL")) bucket.labor += amt;
      else if (cat.includes("EQUIPMENT") || cat.includes("MACHINE")) bucket.equipment += amt;
      else bucket.other += amt;
    }

    const projectHealth = projects.map((p) => {
      const b = budgetByProject.get(p.id);
      const exp = expensesByProject.get(p.id) || {
        total: 0,
        paid: 0,
        unpaid: 0,
        pendingApproval: 0,
        materials: 0,
        labor: 0,
        equipment: 0,
        other: 0,
      };
      const inv = invoicesByProject.get(p.id) || { total: 0, paid: 0, due: 0 };
      const prog = progressByProject.get(p.id);

      const originalBudget = b && b.originalBudget > 0 ? b.originalBudget : Number(p.budget || 0);
      const plannedBudget = b && b.plannedBudget > 0 ? b.plannedBudget : Number(p.budget || 0);
      const actualSpent = exp.total > 0 ? exp.total : Number(b?.spentAmount || 0);
      const remainingBudget = plannedBudget - actualSpent;
      const utilizationPct = plannedBudget > 0 ? Math.round((actualSpent / plannedBudget) * 100) : 0;
      const physicalProgressPct = prog && prog.count > 0 ? Math.round(prog.sum / prog.count) : 0;
      const varianceGap = utilizationPct - physicalProgressPct;

      return {
        projectId: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        siteName: p.location || "Main Site",
        status: p.status,
        originalBudget,
        plannedBudget,
        contingencyReserve: b?.contingencyReserve || 0,
        actualSpent,
        paidOutflow: exp.paid + inv.paid,
        unpaidPayables: exp.unpaid + inv.due,
        pendingApprovalAmount: exp.pendingApproval,
        remainingBudget,
        utilizationPct,
        physicalProgressPct,
        varianceGap,
        isBurnAheadOfProgress: varianceGap >= 25 && utilizationPct >= 30,
        isHighBurn: utilizationPct >= 85,
        isOverBudget: plannedBudget > 0 && actualSpent > plannedBudget,
        materialsBudget: b?.materialsBudget || 0,
        laborBudget: b?.laborBudget || 0,
        equipmentBudget: b?.equipmentBudget || 0,
        materialsSpent: exp.materials,
        laborSpent: exp.labor,
        equipmentSpent: exp.equipment,
        otherSpent: exp.other,
        revisionsCount: revisionsByProject.get(p.id) || 0,
      };
    });

    const mappedExpenses = expenses.map((e) => ({
      id: e.id,
      projectId: e.projectId,
      projectName: e.project?.projectName || "Unknown Project",
      projectCode: e.project?.projectCode || "",
      category: e.category || "Other",
      description: e.description || "",
      vendor: e.vendor || e.payee || "",
      amount: Number(e.amount || 0),
      expenseDate: e.expenseDate,
      status: e.status,
      approvalStatus: e.approvalStatus || "PENDING",
      paymentStatus: e.paymentStatus || "UNPAID",
    }));

    const mappedAdjustments = adjustmentRequests.map((req) => {
      const b = budgetByProject.get(req.projectId);
      const currentBudget = Number(req.currentBudget ?? b?.plannedBudget ?? 0);
      const requestedAmount = Number(req.requestedAmount || 0);
      return {
        id: req.id,
        requestNumber: req.requestNumber || req.id.slice(0, 8).toUpperCase(),
        projectId: req.projectId,
        projectName: req.project?.projectName || "Unknown Project",
        projectCode: req.project?.projectCode || "",
        requestedByName: req.projectManager?.fullName || "Project Manager",
        reviewedByName: req.reviewedByName || null,
        currentBudget,
        requestedAmount,
        newBudget: currentBudget + requestedAmount,
        reason: req.reason || "",
        status: req.status,
        reviewComment: req.reviewComment || "",
        reviewedAt: req.reviewedAt,
        createdAt: req.createdAt,
      };
    });

    const mappedRevisions = revisions.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      projectName: r.project?.projectName || "Unknown Project",
      projectCode: r.project?.projectCode || "",
      previousBudget: Number(r.previousBudget || 0),
      revisedBudget: Number(r.revisedBudget || 0),
      changeAmount: Number(r.changeAmount || 0),
      reason: r.reason || "",
      approvedByName: r.approvedByName || "General Manager",
      revisionDate: r.revisionDate,
    }));

    return {
      projects: projects.map((p) => ({
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        siteName: p.location || "Main Site",
        status: p.status,
      })),
      projectHealth,
      expenses: mappedExpenses,
      adjustmentRequests: mappedAdjustments,
      revisions: mappedRevisions,
    };
  },

  async reviewBudgetAdjustment(id, { status, reviewComment }, user) {
    const allowed = ["APPROVED", "REJECTED"];
    if (!allowed.includes(status)) {
      const err = new Error("Invalid adjustment review status");
      err.status = 400;
      throw err;
    }

    const existing = await prisma.budgetAdjustmentRequest.findUnique({
      where: { id },
      include: { project: { select: { id: true, projectName: true } } },
    });
    if (!existing) {
      const err = new Error("Budget adjustment request not found");
      err.status = 404;
      throw err;
    }

    const updated = await prisma.budgetAdjustmentRequest.update({
      where: { id },
      data: {
        status,
        reviewedById: user?.id || null,
        reviewedByName: user?.fullName || "General Manager",
        reviewedAt: new Date(),
        reviewComment: reviewComment ? String(reviewComment).trim() : existing.reviewComment,
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        projectManager: { select: { id: true, fullName: true } },
      },
    });

    if (status === "APPROVED" && existing.projectId && Number(existing.requestedAmount || 0) !== 0) {
      const existingBudget = await prisma.projectBudget.findFirst({
        where: { projectId: existing.projectId },
        orderBy: { createdAt: "desc" },
      });

      const prevBudget = Number(
        existingBudget?.revisedAmount ?? existingBudget?.allocatedAmount ?? existing.currentBudget ?? 0
      );
      const changeAmt = Number(existing.requestedAmount || 0);
      const nextBudget = prevBudget + changeAmt;

      if (existingBudget) {
        await prisma.projectBudget.update({
          where: { id: existingBudget.id },
          data: {
            revisedAmount: nextBudget,
            revisionReason: existing.reason,
          },
        });
      }

      await prisma.budgetRevision.create({
        data: {
          projectId: existing.projectId,
          previousBudget: prevBudget,
          revisedBudget: nextBudget,
          changeAmount: changeAmt,
          reason: existing.reason,
          approvedById: user?.id || null,
          approvedByName: user?.fullName || "General Manager",
          adjustmentRequestId: id,
        },
      });
    }

    if (user?.id) {
      await prisma.auditLog.create({
        data: {
          actorUserId: user.id,
          action: `BUDGET_ADJUSTMENT_${status}`,
          entityType: "BudgetAdjustmentRequest",
          entityId: id,
          details: {
            requestNumber: existing.requestNumber,
            projectName: existing.project?.projectName,
            requestedAmount: Number(existing.requestedAmount || 0),
            reviewComment: reviewComment || "",
          },
        },
      });
    }

    return updated;
  },

  async getReportsOverview() {
    const now = new Date();
    const [
      projects,
      tasks,
      milestones,
      budgets,
      expenses,
      employees,
      attendances,
      materials,
      deliveries,
      equipment,
      generatedReports,
    ] = await Promise.all([
      prisma.project.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          location: true,
          status: true,
          budget: true,
          projectManager: { select: { fullName: true } },
          siteEngineer: { select: { fullName: true } },
        },
        orderBy: { projectName: "asc" },
      }),
      prisma.task.findMany({
        select: { id: true, projectId: true, status: true, progressPercent: true, dueDate: true },
      }),
      prisma.milestone.findMany({
        select: { id: true, projectId: true, status: true },
      }),
      prisma.projectBudget.findMany({
        select: { projectId: true, allocatedAmount: true, revisedAmount: true, spentAmount: true },
      }),
      prisma.projectExpense.findMany({
        select: { projectId: true, amount: true },
      }),
      prisma.employee.findMany({
        select: { id: true, assignedProjectId: true, status: true },
      }),
      prisma.attendance.findMany({
        select: { employeeId: true, status: true },
      }),
      prisma.material.findMany({
        select: { id: true, currentStock: true, reorderLevel: true },
      }),
      prisma.materialDelivery.findMany({
        select: {
          id: true,
          projectId: true,
          deliveryStatus: true,
          expectedDeliveryDate: true,
          actualDeliveryDate: true,
          damagedQuantity: true,
          missingQuantity: true,
        },
      }),
      prisma.equipment.findMany({
        select: { id: true, projectId: true, status: true },
      }),
      prisma.generatedReport.findMany({
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          generatedBy: { select: { id: true, fullName: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const empProjectMap = new Map(employees.map((e) => [e.id, e.assignedProjectId]));

    // Aggregate per project
    const taskByProj = new Map();
    for (const t of tasks) {
      if (!taskByProj.has(t.projectId)) taskByProj.set(t.projectId, { sum: 0, count: 0, overdue: 0 });
      const b = taskByProj.get(t.projectId);
      b.sum += Number(t.progressPercent || 0);
      b.count += 1;
      if (t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED" && t.status !== "CANCELLED") {
        b.overdue += 1;
      }
    }

    const budgetByProj = new Map();
    for (const b of budgets) {
      const amt = Number(b.revisedAmount ?? b.allocatedAmount ?? 0);
      if (!budgetByProj.has(b.projectId)) budgetByProj.set(b.projectId, { planned: 0, spentFallback: 0 });
      const agg = budgetByProj.get(b.projectId);
      agg.planned += amt;
      agg.spentFallback += Number(b.spentAmount || 0);
    }

    const expByProj = new Map();
    for (const e of expenses) {
      expByProj.set(e.projectId, (expByProj.get(e.projectId) || 0) + Number(e.amount || 0));
    }

    const workersByProj = new Map();
    for (const e of employees) {
      if (!e.assignedProjectId) continue;
      workersByProj.set(e.assignedProjectId, (workersByProj.get(e.assignedProjectId) || 0) + 1);
    }

    const attByProj = new Map();
    for (const a of attendances) {
      const pid = empProjectMap.get(a.employeeId);
      if (!pid) continue;
      if (!attByProj.has(pid)) attByProj.set(pid, { attended: 0, total: 0 });
      const b = attByProj.get(pid);
      b.total += 1;
      if (a.status === "PRESENT" || a.status === "LATE") b.attended += 1;
      else if (a.status === "HALF_DAY") b.attended += 0.5;
    }

    let globalLowStockMaterials = 0;
    for (const m of materials) {
      const avail = Number(m.currentStock || 0);
      const reorder = Number(m.reorderLevel || 0);
      if (avail <= 0 || avail <= reorder) {
        globalLowStockMaterials += 1;
      }
    }

    const delivByProj = new Map();
    for (const d of deliveries) {
      if (!d.projectId) continue;
      if (!delivByProj.has(d.projectId)) delivByProj.set(d.projectId, { total: 0, onTime: 0, delivered: 0, issues: 0 });
      const b = delivByProj.get(d.projectId);
      b.total += 1;
      if (d.deliveryStatus === "DELIVERED") {
        b.delivered += 1;
        if (d.actualDeliveryDate && d.expectedDeliveryDate && new Date(d.actualDeliveryDate) <= new Date(d.expectedDeliveryDate)) {
          b.onTime += 1;
        }
      } else if (d.expectedDeliveryDate && new Date(d.expectedDeliveryDate) < now) {
        b.issues += 1;
      }
      if (Number(d.damagedQuantity || 0) > 0 || Number(d.missingQuantity || 0) > 0) {
        b.issues += 1;
      }
    }

    const equipByProj = new Map();
    for (const eq of equipment) {
      if (!eq.projectId) continue;
      if (!equipByProj.has(eq.projectId)) equipByProj.set(eq.projectId, { total: 0, operational: 0 });
      const b = equipByProj.get(eq.projectId);
      b.total += 1;
      if (eq.status !== "OUT_OF_SERVICE" && eq.status !== "MAINTENANCE") b.operational += 1;
    }

    const projectScorecard = projects.map((p) => {
      const t = taskByProj.get(p.id) || { sum: 0, count: 0, overdue: 0 };
      const b = budgetByProj.get(p.id);
      const spent = expByProj.get(p.id) || b?.spentFallback || 0;
      const planned = b && b.planned > 0 ? b.planned : Number(p.budget || 0);
      const scheduleProgressPct = t.count > 0 ? Math.round(t.sum / t.count) : 0;
      const budgetBurnPct = planned > 0 ? Math.round((spent / planned) * 100) : 0;

      const att = attByProj.get(p.id) || { attended: 0, total: 0 };
      const attendanceRatePct = att.total > 0 ? Math.round((att.attended / att.total) * 100) : 100;

      const lowStockCount = 0;
      const deliv = delivByProj.get(p.id) || { total: 0, onTime: 0, delivered: 0, issues: 0 };
      const onTimeDeliveryPct = deliv.delivered > 0 ? Math.round((deliv.onTime / deliv.delivered) * 100) : 100;

      const eq = equipByProj.get(p.id) || { total: 0, operational: 0 };
      const equipmentReadyPct = eq.total > 0 ? Math.round((eq.operational / eq.total) * 100) : 100;

      const totalBlockers = t.overdue + lowStockCount + deliv.issues;
      const burnGap = budgetBurnPct - scheduleProgressPct;

      let riskLevel = "HEALTHY";
      if (budgetBurnPct >= 85 || (burnGap >= 25 && budgetBurnPct >= 30) || totalBlockers >= 5) {
        riskLevel = "CRITICAL";
      } else if (t.overdue > 0 || lowStockCount > 0 || deliv.issues > 0 || burnGap >= 15) {
        riskLevel = "WATCH";
      }

      const budgetControlScore = Math.max(0, Math.min(100, 100 - Math.max(0, burnGap)));
      const healthScore = Math.round(
        scheduleProgressPct * 0.3 +
          budgetControlScore * 0.3 +
          attendanceRatePct * 0.2 +
          onTimeDeliveryPct * 0.2
      );

      return {
        projectId: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        siteName: p.location || "Main Site",
        status: p.status,
        projectManagerName: p.projectManager?.fullName || "Unassigned",
        siteEngineerName: p.siteEngineer?.fullName || "Unassigned",
        scheduleProgressPct,
        budgetPlanned: planned,
        budgetSpent: spent,
        budgetBurnPct,
        attendanceRatePct,
        onTimeDeliveryPct,
        equipmentReadyPct,
        workersCount: workersByProj.get(p.id) || 0,
        overdueTasks: t.overdue,
        lowStockCount,
        deliveryIssues: deliv.issues,
        totalBlockers,
        riskLevel,
        healthScore,
      };
    });

    const milestonesSummary = {
      total: milestones.length,
      completed: milestones.filter((m) => m.status === "COMPLETED").length,
      inProgress: milestones.filter((m) => m.status === "IN_PROGRESS").length,
      delayed: milestones.filter((m) => m.status === "DELAYED").length,
      upcoming: milestones.filter((m) => m.status === "UPCOMING").length,
    };

    const deliveredList = deliveries.filter((d) => d.deliveryStatus === "DELIVERED");
    const onTimeDelivered = deliveredList.filter(
      (d) => d.actualDeliveryDate && d.expectedDeliveryDate && new Date(d.actualDeliveryDate) <= new Date(d.expectedDeliveryDate)
    ).length;
    const cleanDelivered = deliveredList.filter(
      (d) => Number(d.damagedQuantity || 0) === 0 && Number(d.missingQuantity || 0) === 0
    ).length;

    const supplySummary = {
      totalDeliveries: deliveries.length,
      onTimeRatePct: deliveredList.length > 0 ? Math.round((onTimeDelivered / deliveredList.length) * 100) : 100,
      cleanRatePct: deliveredList.length > 0 ? Math.round((cleanDelivered / deliveredList.length) * 100) : 100,
      operationalEquipmentPct:
        equipment.length > 0
          ? Math.round(
              (equipment.filter((eq) => eq.status !== "OUT_OF_SERVICE" && eq.status !== "MAINTENANCE").length /
                equipment.length) *
                100
            )
          : 100,
    };

    const mappedGeneratedReports = generatedReports.map((r) => ({
      id: r.id,
      reportNumber: r.reportNumber,
      title: r.title,
      reportType: r.reportType,
      projectId: r.projectId,
      projectName: r.project?.projectName || "All Projects",
      projectCode: r.project?.projectCode || "",
      reportingPeriod: r.reportingPeriod || "",
      description: r.description || "",
      fileFormat: r.fileFormat || "PDF",
      generatedByName: r.generatedBy?.fullName || "System User",
      generatedByRole: r.generatedBy?.role?.name || r.generatedBy?.role || "MANAGER",
      summaryData: r.summaryData || null,
      createdAt: r.createdAt,
    }));

    return {
      projects: projects.map((p) => ({
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        siteName: p.location || "Main Site",
      })),
      globalLowStockMaterials,
      milestonesSummary,
      supplySummary,
      projectScorecard,
      generatedReports: mappedGeneratedReports,
    };
  },
};
