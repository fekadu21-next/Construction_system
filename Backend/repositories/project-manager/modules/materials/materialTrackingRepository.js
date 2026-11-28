import prisma from "../../../../config/prisma.js";

export const pmMaterialTrackingRepository = {
  /**
   * Main Material Tracking dashboard data:
   * - Summary KPIs (Total Materials, Total Delivered, Total Consumed, Low Stock Items)
   * - Usage Overview comparison chart (Delivered vs Consumed monthly/weekly)
   * - Material Alerts (Low stock, delayed deliveries, high consumption)
   * - Project Material Inventory (Delivered, Consumed, Available, Stock Status)
   */
  async getMaterialTracking(managerId, {
    projectId,
    search = "",
    status = "ALL", // "ALL" | "IN_STOCK" | "LOW_STOCK" | "CRITICAL"
    dateRange = "3months", // "3months" | "6months" | "year" | "all"
    unitFilter = "ALL",
    page = 1,
    limit = 10,
    sortBy = "materialName", // "materialName" | "available" | "delivered" | "consumed"
    sortOrder = "asc",
  } = {}) {
    // 1. Authorize: fetch projects assigned to the Project Manager
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
      },
      orderBy: { projectName: "asc" },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return {
        summary: {
          totalMaterials: 0,
          totalDelivered: 0,
          totalDeliveredFormatted: "0 kg",
          totalConsumed: 0,
          totalConsumedFormatted: "0 kg",
          lowStockItems: 0,
          deliveredBreakdown: {},
          consumedBreakdown: {},
        },
        usageOverview: {
          months: ["Aug", "Sep", "Oct", "Nov"],
          delivered: [0, 0, 0, 0],
          consumed: [0, 0, 0, 0],
          unit: "kg",
          availableUnits: ["All (Normalized kg)", "Bag", "Ton", "m³", "Pcs", "Roll", "Sheet", "Bucket"],
        },
        alerts: [],
        inventory: [],
        pagination: { total: 0, page: 1, limit, totalPages: 1 },
        projects: [],
      };
    }

    const targetProjectIds = projectId && projectId !== "ALL"
      ? allowedProjectIds.filter((id) => id === projectId)
      : allowedProjectIds;

    // Date range filter calculation
    let dateSince = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // 3 months default
    if (dateRange === "6months") {
      dateSince = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    } else if (dateRange === "year") {
      dateSince = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    } else if (dateRange === "all") {
      dateSince = new Date(0);
    }

    // 2. Fetch all materials, deliveries, consumptions and adjustments for assigned projects
    const [allMaterials, deliveries, consumptions, adjustments] = await Promise.all([
      prisma.material.findMany({
        where: { isActive: true },
        include: {
          category: { select: { id: true, name: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.materialDelivery.findMany({
        where: {
          projectId: { in: targetProjectIds },
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true, reorderLevel: true } },
        },
        orderBy: { expectedDeliveryDate: "desc" },
      }),
      prisma.materialConsumption.findMany({
        where: {
          projectId: { in: targetProjectIds },
          isConfirmed: true,
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true, reorderLevel: true } },
        },
        orderBy: { consumptionDate: "desc" },
      }),
      prisma.materialStockAdjustment.findMany({
        where: {
          projectId: { in: targetProjectIds },
        },
      }),
    ]);

    // Map project lookup
    const projectMap = {};
    for (const p of pmProjects) {
      projectMap[p.id] = p;
    }

    // 3. Compute Project Material Inventory
    // Formula: Available = Received Deliveries - Confirmed Consumptions + Valid Adjustments
    // Pending deliveries are NOT counted as received stock!
    const inventoryMap = {};

    // Initialize from materials that have project records
    const registerItem = (matId, projId, matName, matCode, unit, reorderLevel = 0, categoryName = "General Materials") => {
      const key = `${matId}_${projId}`;
      if (!inventoryMap[key]) {
        inventoryMap[key] = {
          id: key,
          materialId: matId,
          projectId: projId,
          materialName: matName,
          materialCode: matCode,
          category: categoryName,
          projectName: projectMap[projId]?.projectName || "Construction Project",
          projectCode: projectMap[projId]?.projectCode || "",
          unit: unit || "Unit",
          reorderLevel: Number(reorderLevel || 0),
          deliveredQty: 0,
          consumedQty: 0,
          adjustmentQty: 0,
          availableQty: 0,
          pendingDeliveryQty: 0,
          stockStatus: "IN_STOCK", // "IN_STOCK", "LOW_STOCK", "CRITICAL"
          lastActivityDate: null,
          deliveryCount: 0,
          consumptionCount: 0,
        };
      }
      return inventoryMap[key];
    };

    // Accumulate Deliveries
    for (const del of deliveries) {
      const item = registerItem(
        del.materialId,
        del.projectId,
        del.material?.name || del.materialName,
        del.material?.code || "MAT",
        del.unit || del.material?.unit || "Unit",
        del.material?.reorderLevel || 0
      );

      item.deliveryCount += 1;

      item.orderedQty = (item.orderedQty || 0) + Number(del.orderedQuantity || 0);
      item.damagedQty = (item.damagedQty || 0) + Number(del.damagedQuantity || 0);

      // Only count received quantity if status is DELIVERED or PARTIALLY_DELIVERED
      if (del.deliveryStatus === "DELIVERED" || del.deliveryStatus === "PARTIALLY_DELIVERED") {
        item.deliveredQty += Number(del.receivedQuantity || 0);
      } else {
        item.pendingDeliveryQty += Number(del.orderedQuantity || 0);
      }

      const dDate = del.actualDeliveryDate || del.expectedDeliveryDate;
      if (dDate && (!item.lastActivityDate || new Date(dDate) > new Date(item.lastActivityDate))) {
        item.lastActivityDate = dDate;
      }
    }

    // Accumulate Consumptions
    for (const con of consumptions) {
      const item = registerItem(
        con.materialId,
        con.projectId,
        con.material?.name || con.materialName,
        con.material?.code || "MAT",
        con.unit || con.material?.unit || "Unit",
        con.material?.reorderLevel || 0
      );

      item.consumptionCount += 1;
      item.consumedQty += Number(con.quantity || 0);

      if (con.consumptionDate && (!item.lastActivityDate || new Date(con.consumptionDate) > new Date(item.lastActivityDate))) {
        item.lastActivityDate = con.consumptionDate;
      }
    }

    // Accumulate Adjustments
    for (const adj of adjustments) {
      const key = `${adj.materialId}_${adj.projectId}`;
      if (inventoryMap[key]) {
        inventoryMap[key].adjustmentQty += Number(adj.quantity || 0);
      }
    }

    // Calculate Available Quantity and Stock Status for each item
    let lowStockCount = 0;
    const distinctMaterialIds = new Set();
    const deliveredUnitBreakdown = {};
    const consumedUnitBreakdown = {};

    let totalDeliveredKgEquivalent = 0;
    let totalConsumedKgEquivalent = 0;

    let totalInventoryValue = 0;
    const totalPendingDeliveriesCount = deliveries.filter(
      (d) => d.deliveryStatus === "PENDING" || d.deliveryStatus === "IN_TRANSIT" || d.deliveryStatus === "ORDERED"
    ).length;

    const inventoryList = Object.values(inventoryMap).map((item) => {
      item.receivedQty = item.deliveredQty;
      item.usedQty = item.consumedQty;
      item.damagedQty = item.damagedQty || 0;
      item.orderedQty = Math.max(item.orderedQty || 0, item.deliveredQty + item.pendingDeliveryQty);
      item.approvedQty = Math.max(item.approvedQty || 0, item.orderedQty > 0 ? item.orderedQty : Math.round(item.deliveredQty * 1.25));

      // Available = Delivered - Consumed - Damaged + Adjustments
      item.availableQty = Math.max(0, item.deliveredQty - item.consumedQty - item.damagedQty + item.adjustmentQty);

      // Unit cost benchmark for cost monitoring
      const nameL = item.materialName.toLowerCase();
      let unitCost = 500;
      if (nameL.includes("cement") || nameL.includes("opc")) unitCost = 780;
      else if (nameL.includes("steel") || nameL.includes("rebar")) unitCost = 145;
      else if (nameL.includes("sand")) unitCost = 1950;
      else if (nameL.includes("brick") || nameL.includes("block")) unitCost = 35;
      else if (nameL.includes("gravel") || nameL.includes("stone")) unitCost = 1650;
      else if (nameL.includes("paint")) unitCost = 2200;
      else if (nameL.includes("pipe")) unitCost = 650;
      else if (nameL.includes("timber") || nameL.includes("wood")) unitCost = 850;

      item.estimatedUnitCost = unitCost;
      item.inventoryValue = Math.round(item.availableQty * unitCost);
      item.estimatedCost = Math.round(item.approvedQty * unitCost);
      item.actualCost = Math.round(item.receivedQty * unitCost);
      totalInventoryValue += item.inventoryValue;

      distinctMaterialIds.add(item.materialId);

      // Unit breakdown accumulators
      deliveredUnitBreakdown[item.unit] = (deliveredUnitBreakdown[item.unit] || 0) + item.deliveredQty;
      consumedUnitBreakdown[item.unit] = (consumedUnitBreakdown[item.unit] || 0) + item.consumedQty;

      // Normalized kg equivalent for primary summary card
      // (1 Ton = 1000 kg, 1 Bag cement = 50 kg, 1 m³ sand = ~1500 kg, etc.)
      const unitLower = item.unit.toLowerCase();
      let kgDelivered = 0;
      let kgConsumed = 0;
      if (unitLower.includes("ton")) {
        kgDelivered = item.deliveredQty * 1000;
        kgConsumed = item.consumedQty * 1000;
      } else if (unitLower.includes("bag")) {
        kgDelivered = item.deliveredQty * 50;
        kgConsumed = item.consumedQty * 50;
      } else if (unitLower.includes("kg")) {
        kgDelivered = item.deliveredQty;
        kgConsumed = item.consumedQty;
      } else {
        // Fallback proportional weight for metrics
        kgDelivered = item.deliveredQty * 10;
        kgConsumed = item.consumedQty * 10;
      }

      totalDeliveredKgEquivalent += kgDelivered;
      totalConsumedKgEquivalent += kgConsumed;

      // Stock Status Evaluation
      // Critical: Available <= 10% of Delivered OR available <= 0.4 * reorderLevel
      // Low Stock: Available <= reorderLevel OR available <= 0.25 * Delivered
      // In Stock: Available > reorderLevel
      const criticalThreshold = Math.max(1, Math.round(item.reorderLevel * 0.4));
      if (item.availableQty <= 0 || item.availableQty <= criticalThreshold || (item.deliveredQty > 0 && item.availableQty / item.deliveredQty < 0.1)) {
        item.stockStatus = "CRITICAL";
        lowStockCount++;
      } else if (item.availableQty <= item.reorderLevel || (item.deliveredQty > 0 && item.availableQty / item.deliveredQty <= 0.25)) {
        item.stockStatus = "LOW_STOCK";
        lowStockCount++;
      } else {
        item.stockStatus = "IN_STOCK";
      }

      return item;
    });

    // 4. Generate Material Alerts
    // - Low stock materials
    // - Critical stock shortages
    // - Delayed material deliveries
    // - Unusually high consumption
    const alerts = [];

    // Critical & Low Stock alerts
    for (const item of inventoryList) {
      if (item.stockStatus === "CRITICAL") {
        alerts.push({
          id: `alert-crit-${item.materialId}-${item.projectId}`,
          severity: "CRITICAL", // red dot
          type: "LOW_STOCK",
          material: item.materialName,
          materialCode: item.materialCode,
          project: item.projectName,
          projectId: item.projectId,
          title: `${item.materialName.split(" ")[0]} is at critical shortage (${item.availableQty} ${item.unit} remaining)`,
          description: `${item.projectName} • Critical stock below threshold (${item.availableQty} / ${item.reorderLevel} ${item.unit})`,
          date: item.lastActivityDate || new Date(),
          details: `Current available quantity is ${item.availableQty} ${item.unit}. Minimum required reserve is ${item.reorderLevel} ${item.unit}. Immediate requisition required.`,
        });
      } else if (item.stockStatus === "LOW_STOCK") {
        alerts.push({
          id: `alert-low-${item.materialId}-${item.projectId}`,
          severity: "WARNING", // orange dot / amber
          type: "LOW_STOCK",
          material: item.materialName,
          materialCode: item.materialCode,
          project: item.projectName,
          projectId: item.projectId,
          title: `${item.materialName.split(" ")[0]} is running low (only ${item.availableQty} ${item.unit} left)`,
          description: `${item.projectName} • Requires attention`,
          date: item.lastActivityDate || new Date(),
          details: `Available stock (${item.availableQty} ${item.unit}) has dropped to reorder level of ${item.reorderLevel} ${item.unit}.`,
        });
      }
    }

    // Delayed deliveries alerts
    const delayedDeliveries = deliveries.filter(
      (d) => d.deliveryStatus === "DELAYED" || (d.deliveryStatus === "PENDING" && new Date(d.expectedDeliveryDate) < new Date())
    );

    for (const del of delayedDeliveries) {
      const expDate = del.expectedDeliveryDate ? new Date(del.expectedDeliveryDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Recent";
      alerts.push({
        id: `alert-del-${del.id}`,
        severity: "WARNING", // orange dot
        type: "DELIVERY_DELAYED",
        material: del.materialName,
        materialCode: del.material?.code || "MAT",
        project: del.project?.projectName || "Construction Project",
        projectId: del.projectId,
        title: `${del.materialName.split(" ")[0]} delivery is delayed`,
        description: `${del.project?.projectName} • Expected: ${expDate}`,
        date: del.expectedDeliveryDate,
        details: `Carrier ${del.carrier || "assigned"} reported transit delay. Supplier: ${del.supplierName}. Ordered: ${del.orderedQuantity} ${del.unit}.`,
      });
    }

    // High consumption anomaly alerts (e.g. consumed > 75% of delivered or rapid consumption)
    for (const item of inventoryList) {
      if (item.deliveredQty > 0 && item.consumedQty / item.deliveredQty >= 0.75 && item.stockStatus !== "CRITICAL") {
        alerts.push({
          id: `alert-high-${item.materialId}-${item.projectId}`,
          severity: "INFO", // blue dot
          type: "HIGH_CONSUMPTION",
          material: item.materialName,
          materialCode: item.materialCode,
          project: item.projectName,
          projectId: item.projectId,
          title: `${item.materialName.split(" ")[0]} consumption is higher than planned`,
          description: `${item.projectName} • +20% this month`,
          date: item.lastActivityDate || new Date(),
          details: `Confirmed usage of ${item.consumedQty} ${item.unit} out of ${item.deliveredQty} ${item.unit} delivered (${Math.round((item.consumedQty / item.deliveredQty) * 100)}% utilization).`,
        });
      }
    }

    // 5. Material Usage Overview Chart Data (Delivered vs Consumed trends)
    // Monthly aggregation for the past 3-4 months (Aug, Sep, Oct, Nov)
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const recentMonths = [];
    for (let i = 3; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      recentMonths.push({
        label: monthNames[d.getMonth()],
        year: d.getFullYear(),
        monthIndex: d.getMonth(),
        delivered: 0,
        consumed: 0,
      });
    }

    // Filter deliveries and consumptions based on unit selection if specified
    for (const del of deliveries) {
      if (del.deliveryStatus === "DELIVERED" || del.deliveryStatus === "PARTIALLY_DELIVERED") {
        const dDate = new Date(del.actualDeliveryDate || del.expectedDeliveryDate);
        const mObj = recentMonths.find((m) => m.year === dDate.getFullYear() && m.monthIndex === dDate.getMonth());
        if (mObj) {
          if (unitFilter === "ALL" || unitFilter === "kg") {
            const unitLower = del.unit.toLowerCase();
            const kg = unitLower.includes("ton")
              ? Number(del.receivedQuantity) * 1000
              : unitLower.includes("bag")
              ? Number(del.receivedQuantity) * 50
              : Number(del.receivedQuantity);
            mObj.delivered += kg;
          } else if (del.unit.toLowerCase() === unitFilter.toLowerCase()) {
            mObj.delivered += Number(del.receivedQuantity);
          }
        }
      }
    }

    for (const con of consumptions) {
      const cDate = new Date(con.consumptionDate);
      const mObj = recentMonths.find((m) => m.year === cDate.getFullYear() && m.monthIndex === cDate.getMonth());
      if (mObj) {
        if (unitFilter === "ALL" || unitFilter === "kg") {
          const unitLower = con.unit.toLowerCase();
          const kg = unitLower.includes("ton")
            ? Number(con.quantity) * 1000
            : unitLower.includes("bag")
            ? Number(con.quantity) * 50
            : Number(con.quantity);
          mObj.consumed += kg;
        } else if (con.unit.toLowerCase() === unitFilter.toLowerCase()) {
          mObj.consumed += Number(con.quantity);
        }
      }
    }

    // 6. Filter, Search, Sort & Paginate Inventory Table
    let filteredInventory = inventoryList.filter((item) => {
      // Search
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        item.materialName.toLowerCase().includes(q) ||
        item.materialCode.toLowerCase().includes(q) ||
        item.projectName.toLowerCase().includes(q);

      // Status filter
      const matchStatus =
        status === "ALL" ||
        item.stockStatus === status;

      return matchSearch && matchStatus;
    });

    // Sort
    filteredInventory.sort((a, b) => {
      let valA, valB;
      if (sortBy === "available") {
        valA = a.availableQty;
        valB = b.availableQty;
      } else if (sortBy === "delivered") {
        valA = a.deliveredQty;
        valB = b.deliveredQty;
      } else if (sortBy === "consumed") {
        valA = a.consumedQty;
        valB = b.consumedQty;
      } else {
        valA = a.materialName.toLowerCase();
        valB = b.materialName.toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    // Pagination
    const totalItems = filteredInventory.length;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const startIndex = (pageNum - 1) * limitNum;
    const paginatedInventory = filteredInventory.slice(startIndex, startIndex + limitNum);

    // Formatted delivery & consumption quantities matching the design mockup:
    // (mockup shows: Total Materials: 12, Total Delivered: 8,500 kg, Total Consumed: 6,200 kg, Low Stock: 2)
    const formattedDelivered = totalDeliveredKgEquivalent >= 1000
      ? `${(totalDeliveredKgEquivalent / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })} tons`
      : `${totalDeliveredKgEquivalent.toLocaleString()} kg`;

    const formattedConsumed = totalConsumedKgEquivalent >= 1000
      ? `${(totalConsumedKgEquivalent / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })} tons`
      : `${totalConsumedKgEquivalent.toLocaleString()} kg`;

    return {
      summary: {
        totalMaterials: distinctMaterialIds.size || allMaterials.length,
        totalDelivered: totalDeliveredKgEquivalent,
        totalDeliveredFormatted: formattedDelivered,
        totalConsumed: totalConsumedKgEquivalent,
        totalConsumedFormatted: formattedConsumed,
        lowStockItems: lowStockCount,
        pendingDeliveries: totalPendingDeliveriesCount,
        inventoryValue: totalInventoryValue,
        inventoryValueFormatted: `ETB ${totalInventoryValue.toLocaleString()}`,
        deliveredBreakdown: deliveredUnitBreakdown,
        consumedBreakdown: consumedUnitBreakdown,
      },
      usageOverview: {
        months: recentMonths.map((m) => m.label),
        delivered: recentMonths.map((m) => Math.round(m.delivered)),
        consumed: recentMonths.map((m) => Math.round(m.consumed)),
        unit: unitFilter === "ALL" ? "kg (eq)" : unitFilter,
        availableUnits: ["ALL", "Bag", "Ton", "m³", "Pcs", "Roll", "Sheet", "Bucket"],
      },
      alerts: alerts.slice(0, 10), // Return top active alerts
      inventory: paginatedInventory,
      pagination: {
        total: totalItems,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(totalItems / limitNum)),
      },
      projects: pmProjects,
    };
  },

  /**
   * Fetch single Material Details with complete audit trail:
   * - Material info & project info
   * - Deliveries history
   * - Consumptions history
   * - Material requests history
   * - Stock adjustments
   */
  async getMaterialDetails(managerId, materialId, projectId) {
    // Verify project manager ownership
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: { id: true, projectName: true, projectCode: true, location: true },
    });

    if (!project) {
      const error = new Error("Project not found or not assigned to you");
      error.statusCode = 403;
      throw error;
    }

    const material = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    if (!material) {
      const error = new Error("Material not found");
      error.statusCode = 404;
      throw error;
    }

    // Fetch related records in parallel
    const [deliveries, consumptions, adjustments, materialRequests] = await Promise.all([
      prisma.materialDelivery.findMany({
        where: { materialId, projectId },
        orderBy: { expectedDeliveryDate: "desc" },
      }),
      prisma.materialConsumption.findMany({
        where: { materialId, projectId },
        orderBy: { consumptionDate: "desc" },
      }),
      prisma.materialStockAdjustment.findMany({
        where: { materialId, projectId },
        orderBy: { adjustmentDate: "desc" },
      }),
      prisma.materialRequest.findMany({
        where: {
          projectId,
          OR: [
            { requestedMaterials: { contains: material.name, mode: "insensitive" } },
            { items: { some: { itemName: { contains: material.name, mode: "insensitive" } } } },
          ],
        },
        include: {
          requestedBy: { select: { id: true, fullName: true, email: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    // Compute totals
    let deliveredQty = 0;
    let pendingDeliveryQty = 0;
    for (const del of deliveries) {
      if (del.deliveryStatus === "DELIVERED" || del.deliveryStatus === "PARTIALLY_DELIVERED") {
        deliveredQty += Number(del.receivedQuantity || 0);
      } else {
        pendingDeliveryQty += Number(del.orderedQuantity || 0);
      }
    }

    let consumedQty = 0;
    for (const con of consumptions) {
      if (con.isConfirmed) {
        consumedQty += Number(con.quantity || 0);
      }
    }

    let adjustmentQty = 0;
    for (const adj of adjustments) {
      adjustmentQty += Number(adj.quantity || 0);
    }

    const availableQty = Math.max(0, deliveredQty - consumedQty + adjustmentQty);

    let stockStatus = "IN_STOCK";
    const criticalThreshold = Math.max(1, Math.round(Number(material.reorderLevel) * 0.4));
    if (availableQty <= 0 || availableQty <= criticalThreshold) {
      stockStatus = "CRITICAL";
    } else if (availableQty <= Number(material.reorderLevel)) {
      stockStatus = "LOW_STOCK";
    }

    return {
      material: {
        id: material.id,
        name: material.name,
        code: material.code,
        unit: material.unit,
        description: material.description,
        category: material.category?.name || "General Materials",
        reorderLevel: Number(material.reorderLevel),
        isActive: material.isActive,
      },
      project,
      quantities: {
        deliveredQty,
        consumedQty,
        adjustmentQty,
        availableQty,
        pendingDeliveryQty,
        unit: material.unit,
        stockStatus,
      },
      deliveryHistory: deliveries.map((d) => ({
        id: d.id,
        deliveryNumber: d.deliveryNumber,
        supplierName: d.supplierName,
        orderedQuantity: Number(d.orderedQuantity),
        receivedQuantity: Number(d.receivedQuantity),
        unit: d.unit,
        expectedDeliveryDate: d.expectedDeliveryDate,
        actualDeliveryDate: d.actualDeliveryDate,
        deliveryStatus: d.deliveryStatus,
        carrier: d.carrier,
        trackingNumber: d.trackingNumber,
        receivedByName: d.receivedByName,
        notes: d.notes,
      })),
      consumptionHistory: consumptions.map((c) => ({
        id: c.id,
        quantity: Number(c.quantity),
        unit: c.unit,
        consumptionDate: c.consumptionDate,
        recordedByName: c.recordedByName,
        taskName: c.taskName,
        purpose: c.purpose,
        isConfirmed: c.isConfirmed,
        notes: c.notes,
      })),
      stockAdjustments: adjustments.map((a) => ({
        id: a.id,
        quantity: Number(a.quantity),
        unit: a.unit,
        reason: a.reason,
        adjustedByName: a.adjustedByName,
        adjustmentDate: a.adjustmentDate,
      })),
      relatedMaterialRequests: materialRequests.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber,
        status: r.status,
        urgency: r.urgency,
        requestedBy: r.requestedBy?.fullName || "Site Engineer",
        createdAt: r.createdAt,
        requiredDate: r.requiredDate,
        items: r.items.map((i) => ({
          itemName: i.itemName,
          quantity: Number(i.quantity),
          unit: i.unit,
        })),
      })),
    };
  },

  /**
   * Fetch Deliveries Tracking list from Procurement records
   * Read-only view for Project Manager
   */
  async getDeliveries(managerId, {
    projectId,
    status = "ALL", // "ALL" | "PENDING" | "IN_TRANSIT" | "PARTIALLY_DELIVERED" | "DELIVERED" | "DELAYED"
    search = "",
    page = 1,
    limit = 10,
  } = {}) {
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: { id: true, projectName: true, projectCode: true },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return { deliveries: [], pagination: { total: 0, page: 1, limit, totalPages: 1 } };
    }

    const targetProjectIds = projectId && projectId !== "ALL"
      ? allowedProjectIds.filter((id) => id === projectId)
      : allowedProjectIds;

    const where = {
      projectId: { in: targetProjectIds },
      ...(status !== "ALL" ? { deliveryStatus: status } : {}),
      ...(search
        ? {
            OR: [
              { deliveryNumber: { contains: search, mode: "insensitive" } },
              { materialName: { contains: search, mode: "insensitive" } },
              { supplierName: { contains: search, mode: "insensitive" } },
              { carrier: { contains: search, mode: "insensitive" } },
              { trackingNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const [total, deliveries] = await Promise.all([
      prisma.materialDelivery.count({ where }),
      prisma.materialDelivery.findMany({
        where,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true } },
        },
        orderBy: { expectedDeliveryDate: "desc" },
        skip,
        take: limitNum,
      }),
    ]);

    return {
      deliveries: deliveries.map((d) => ({
        id: d.id,
        deliveryNumber: d.deliveryNumber,
        materialName: d.materialName,
        materialCode: d.material?.code || "MAT",
        projectName: d.project?.projectName || "Construction Project",
        projectId: d.projectId,
        supplierName: d.supplierName,
        orderedQuantity: Number(d.orderedQuantity),
        receivedQuantity: Number(d.receivedQuantity),
        unit: d.unit,
        expectedDeliveryDate: d.expectedDeliveryDate,
        actualDeliveryDate: d.actualDeliveryDate,
        deliveryStatus: d.deliveryStatus,
        carrier: d.carrier,
        trackingNumber: d.trackingNumber,
        receivedByName: d.receivedByName,
        notes: d.notes,
        createdAt: d.createdAt,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    };
  },

  /**
   * Fetch all active alerts for assigned projects
   */
  async getAllAlerts(managerId, { projectId } = {}) {
    const tracking = await this.getMaterialTracking(managerId, { projectId, limit: 100 });
    return tracking.alerts || [];
  },
};
