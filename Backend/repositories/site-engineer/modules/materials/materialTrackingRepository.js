import prisma from "../../../../config/prisma.js";
import { seProjectRepository } from "../projects/projectRepository.js";

export const seMaterialTrackingRepository = {
  /**
   * Get Site Inventory Summary and Items for Site Engineer
   */
  async getInventory(engineerId, { projectId, search = "", status = "ALL", page = 1, limit = 15 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 15));

    // Get assigned projects
    const assignedProjects = await prisma.project.findMany({
      where: seProjectRepository.getAssignmentFilter(engineerId),
      select: { id: true, projectName: true, projectCode: true },
      orderBy: { projectName: "asc" },
    });

    const assignedProjectIds = assignedProjects.map((p) => p.id);
    if (assignedProjectIds.length === 0) {
      return {
        summary: {
          totalMaterials: 0,
          availableStock: 0,
          lowStock: 0,
          pendingDeliveries: 0,
        },
        inventory: [],
        projects: [],
        total: 0,
        page: 1,
        limit: limitNum,
        totalPages: 1,
      };
    }

    const targetProjectIds = projectId && projectId !== "ALL"
      ? assignedProjectIds.filter((id) => id === projectId)
      : assignedProjectIds;

    // Fetch deliveries, consumptions, stock adjustments, and all active materials
    const [deliveries, consumptions, adjustments, allMaterials] = await Promise.all([
      prisma.materialDelivery.findMany({
        where: { projectId: { in: targetProjectIds } },
        include: {
          material: {
            select: { id: true, name: true, code: true, unit: true, reorderLevel: true, category: { select: { name: true } } },
          },
          project: { select: { id: true, projectName: true, projectCode: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.materialConsumption.findMany({
        where: { projectId: { in: targetProjectIds }, isConfirmed: true },
        include: {
          material: {
            select: { id: true, name: true, code: true, unit: true, reorderLevel: true, category: { select: { name: true } } },
          },
          project: { select: { id: true, projectName: true, projectCode: true } },
        },
        orderBy: { consumptionDate: "desc" },
      }),
      prisma.materialStockAdjustment.findMany({
        where: { projectId: { in: targetProjectIds } },
      }),
      prisma.material.findMany({
        where: { isActive: true },
        include: { category: { select: { name: true } } },
      }),
    ]);

    // Build inventory map: key is materialId_projectId
    const inventoryMap = {};

    const registerItem = (matId, projId, matName, matCode, unit, reorderLevel = 0, categoryName = "General") => {
      const key = `${matId}_${projId}`;
      if (!inventoryMap[key]) {
        const proj = assignedProjects.find((p) => p.id === projId);
        inventoryMap[key] = {
          id: key,
          materialId: matId,
          projectId: projId,
          projectName: proj?.projectName || "Site Project",
          projectCode: proj?.projectCode || "",
          materialName: matName,
          materialCode: matCode,
          unit: unit || "Unit",
          category: categoryName,
          reorderLevel: Number(reorderLevel || 0),
          receivedQuantity: 0,
          usedQuantity: 0,
          damagedQuantity: 0,
          adjustmentQuantity: 0,
          availableQuantity: 0,
          pendingDeliveries: 0,
          status: "IN_STOCK",
          lastUpdated: null,
        };
      }
      return inventoryMap[key];
    };

    // Accumulate Deliveries
    let totalPendingDeliveriesCount = 0;
    for (const del of deliveries) {
      const isDelivered = del.deliveryStatus === "DELIVERED" || del.deliveryStatus === "PARTIALLY_DELIVERED";
      if (!isDelivered && (del.deliveryStatus === "PENDING" || del.deliveryStatus === "IN_TRANSIT" || del.deliveryStatus === "ORDERED")) {
        totalPendingDeliveriesCount += 1;
      }

      const item = registerItem(
        del.materialId,
        del.projectId,
        del.material?.name || del.materialName,
        del.material?.code || "MAT",
        del.unit || del.material?.unit || "Unit",
        del.material?.reorderLevel || 0,
        del.material?.category?.name || "General"
      );

      if (isDelivered) {
        item.receivedQuantity += Number(del.receivedQuantity || 0);
        item.damagedQuantity += Number(del.damagedQuantity || 0);
      } else {
        item.pendingDeliveries += Number(del.orderedQuantity || 0);
      }

      const dDate = del.actualDeliveryDate || del.expectedDeliveryDate;
      if (dDate && (!item.lastUpdated || new Date(dDate) > new Date(item.lastUpdated))) {
        item.lastUpdated = dDate;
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
        con.material?.reorderLevel || 0,
        con.material?.category?.name || "General"
      );

      item.usedQuantity += Number(con.quantity || 0);

      if (con.consumptionDate && (!item.lastUpdated || new Date(con.consumptionDate) > new Date(item.lastUpdated))) {
        item.lastUpdated = con.consumptionDate;
      }
    }

    // Accumulate Adjustments
    for (const adj of adjustments) {
      const key = `${adj.materialId}_${adj.projectId}`;
      if (inventoryMap[key]) {
        inventoryMap[key].adjustmentQuantity += Number(adj.quantity || 0);
      }
    }

    // Also include materials from catalog that exist in projects or have records
    for (const m of allMaterials) {
      for (const pId of targetProjectIds) {
        const key = `${m.id}_${pId}`;
        if (!inventoryMap[key]) {
          registerItem(
            m.id,
            pId,
            m.name,
            m.code,
            m.unit,
            m.reorderLevel,
            m.category?.name || "General"
          );
        }
      }
    }

    // Compute Available Stock and Status
    let totalMaterialsCount = 0;
    let lowStockCount = 0;
    let availableMaterialsCount = 0;

    let items = Object.values(inventoryMap).map((it) => {
      // available = received - used - damaged + adjustments
      const avail = Math.max(0, it.receivedQuantity - it.usedQuantity - it.damagedQuantity + it.adjustmentQuantity);
      it.availableQuantity = Math.round(avail * 100) / 100;

      if (it.availableQuantity === 0 && it.receivedQuantity === 0) {
        it.status = "NOT_STOCKED";
      } else if (it.availableQuantity === 0) {
        it.status = "OUT_OF_STOCK";
        lowStockCount += 1;
      } else if (it.availableQuantity <= it.reorderLevel) {
        it.status = "LOW_STOCK";
        lowStockCount += 1;
        availableMaterialsCount += 1;
      } else {
        it.status = "IN_STOCK";
        availableMaterialsCount += 1;
      }

      if (it.receivedQuantity > 0 || it.usedQuantity > 0 || it.availableQuantity > 0 || it.pendingDeliveries > 0) {
        totalMaterialsCount += 1;
      }

      return it;
    });

    // Apply filters
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.materialName.toLowerCase().includes(q) ||
          i.materialCode.toLowerCase().includes(q) ||
          i.projectName.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      );
    }

    if (status && status !== "ALL") {
      items = items.filter((i) => i.status === status);
    }

    // Sort by material name
    items.sort((a, b) => a.materialName.localeCompare(b.materialName));

    const total = items.length;
    const paginatedItems = items.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return {
      summary: {
        totalMaterials: totalMaterialsCount,
        availableStock: availableMaterialsCount,
        lowStock: lowStockCount,
        pendingDeliveries: totalPendingDeliveriesCount,
      },
      inventory: paginatedItems,
      projects: assignedProjects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  /**
   * Get Deliveries list for Site Engineer assigned projects
   */
  async getDeliveries(engineerId, { projectId, status, search, page = 1, limit = 20 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const assignedProjects = await prisma.project.findMany({
      where: seProjectRepository.getAssignmentFilter(engineerId),
      select: { id: true, projectName: true, projectCode: true },
    });
    const assignedProjectIds = assignedProjects.map((p) => p.id);

    const where = {
      projectId: projectId && projectId !== "ALL" ? projectId : { in: assignedProjectIds },
    };

    if (status && status !== "ALL") {
      where.deliveryStatus = status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { deliveryNumber: { contains: q, mode: "insensitive" } },
        { materialName: { contains: q, mode: "insensitive" } },
        { supplierName: { contains: q, mode: "insensitive" } },
        { carrier: { contains: q, mode: "insensitive" } },
        { trackingNumber: { contains: q, mode: "insensitive" } },
      ];
    }

    const [deliveries, total] = await Promise.all([
      prisma.materialDelivery.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { expectedDeliveryDate: "desc" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true } },
        },
      }),
      prisma.materialDelivery.count({ where }),
    ]);

    return {
      deliveries,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  /**
   * Confirm Physical Delivery by Site Engineer
   */
  async confirmDelivery(engineerId, deliveryId, data) {
    return prisma.$transaction(async (tx) => {
      const delivery = await tx.materialDelivery.findUnique({
        where: { id: deliveryId },
        include: {
          project: true,
          material: true,
        },
      });

      if (!delivery) {
        const err = new Error("Delivery record not found.");
        err.statusCode = 404;
        throw err;
      }

      // Check if project is assigned to engineer
      const isAssigned = await tx.project.findFirst({
        where: {
          id: delivery.projectId,
          ...seProjectRepository.getAssignmentFilter(engineerId),
        },
        select: { id: true },
      });

      if (!isAssigned) {
        const err = new Error("You are not authorized to confirm deliveries for this project.");
        err.statusCode = 403;
        throw err;
      }

      // Prevent duplicate delivery records
      if (delivery.deliveryStatus === "DELIVERED") {
        const err = new Error("This delivery has already been confirmed as delivered. Duplicate confirmation is prevented.");
        err.statusCode = 400;
        throw err;
      }

      const receivedQty = Number(data.receivedQuantity);
      if (isNaN(receivedQty) || receivedQty < 0) {
        const err = new Error("Received quantity must be a non-negative number.");
        err.statusCode = 400;
        throw err;
      }

      const damagedQty = Number(data.damagedQuantity || 0);
      const missingQty = Number(data.missingQuantity || 0);

      const orderedQty = Number(delivery.orderedQuantity);
      const finalStatus = receivedQty >= orderedQty ? "DELIVERED" : "PARTIALLY_DELIVERED";

      const engineer = await tx.user.findUnique({
        where: { id: engineerId },
        select: { id: true, fullName: true },
      });

      const updatedDelivery = await tx.materialDelivery.update({
        where: { id: deliveryId },
        data: {
          receivedQuantity: receivedQty,
          damagedQuantity: damagedQty,
          missingQuantity: missingQty,
          actualDeliveryDate: data.actualDeliveryDate ? new Date(data.actualDeliveryDate) : new Date(),
          deliveryStatus: finalStatus,
          discrepancyReason: data.discrepancyReason || null,
          notes: data.notes || delivery.notes,
          receivedById: engineerId,
          receivedByName: engineer?.fullName || "Site Engineer",
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true } },
        },
      });

      // Update material currentStock (accepted usable quantity = receivedQty - damagedQty)
      const usableQty = Math.max(0, receivedQty - damagedQty);
      if (usableQty > 0) {
        await tx.material.update({
          where: { id: delivery.materialId },
          data: {
            currentStock: {
              increment: usableQty,
            },
          },
        });
      }

      // Record damage stock adjustment if damaged items present
      if (damagedQty > 0) {
        await tx.materialStockAdjustment.create({
          data: {
            materialId: delivery.materialId,
            projectId: delivery.projectId,
            quantity: -damagedQty,
            unit: delivery.unit,
            reason: data.discrepancyReason || `Damaged upon delivery (${delivery.deliveryNumber})`,
            adjustedById: engineerId,
            adjustedByName: engineer?.fullName || "Site Engineer",
          },
        });
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          actorUserId: engineerId,
          action: "MATERIAL_DELIVERY_CONFIRMED",
          entityType: "MaterialDelivery",
          entityId: deliveryId,
          details: {
            deliveryNumber: delivery.deliveryNumber,
            materialName: delivery.materialName,
            orderedQuantity: orderedQty,
            receivedQuantity: receivedQty,
            damagedQuantity: damagedQty,
            missingQuantity: missingQty,
            status: finalStatus,
          },
        },
      });

      return updatedDelivery;
    });
  },

  /**
   * Record Material Consumption by Site Engineer
   */
  async recordConsumption(engineerId, data) {
    return prisma.$transaction(async (tx) => {
      // 1. Assignment check
      const isAssigned = await tx.project.findFirst({
        where: {
          id: data.projectId,
          ...seProjectRepository.getAssignmentFilter(engineerId),
        },
        select: { id: true },
      });

      if (!isAssigned) {
        const err = new Error("You are not authorized to log material consumption for this project.");
        err.statusCode = 403;
        throw err;
      }

      // 2. Fetch material
      const material = await tx.material.findUnique({
        where: { id: data.materialId },
      });

      if (!material) {
        const err = new Error("Material not found.");
        err.statusCode = 404;
        throw err;
      }

      const qty = Number(data.quantity);
      if (isNaN(qty) || qty <= 0) {
        const err = new Error("Consumption quantity must be greater than zero.");
        err.statusCode = 400;
        throw err;
      }

      // 3. Compute current available stock for this material on this project
      const [deliveries, consumptions, adjustments] = await Promise.all([
        tx.materialDelivery.findMany({
          where: {
            projectId: data.projectId,
            materialId: data.materialId,
            deliveryStatus: { in: ["DELIVERED", "PARTIALLY_DELIVERED"] },
          },
          select: { receivedQuantity: true, damagedQuantity: true },
        }),
        tx.materialConsumption.findMany({
          where: {
            projectId: data.projectId,
            materialId: data.materialId,
            isConfirmed: true,
          },
          select: { quantity: true },
        }),
        tx.materialStockAdjustment.findMany({
          where: {
            projectId: data.projectId,
            materialId: data.materialId,
          },
          select: { quantity: true },
        }),
      ]);

      const totalReceived = deliveries.reduce((acc, d) => acc + Number(d.receivedQuantity || 0), 0);
      const totalDamaged = deliveries.reduce((acc, d) => acc + Number(d.damagedQuantity || 0), 0);
      const totalConsumed = consumptions.reduce((acc, c) => acc + Number(c.quantity || 0), 0);
      const totalAdjustments = adjustments.reduce((acc, a) => acc + Number(a.quantity || 0), 0);

      const availableStock = Math.max(0, totalReceived - totalConsumed - totalDamaged + totalAdjustments);

      // Prevent consumption exceeding available stock
      if (qty > availableStock) {
        const err = new Error(
          `Cannot record consumption of ${qty} ${data.unit || material.unit}. Available stock is only ${availableStock.toFixed(2)} ${material.unit}.`
        );
        err.statusCode = 400;
        throw err;
      }

      const engineer = await tx.user.findUnique({
        where: { id: engineerId },
        select: { id: true, fullName: true },
      });

      // 4. Create MaterialConsumption record
      const consumption = await tx.materialConsumption.create({
        data: {
          materialId: data.materialId,
          projectId: data.projectId,
          materialName: material.name,
          quantity: qty,
          unit: data.unit || material.unit,
          consumptionDate: data.consumptionDate ? new Date(data.consumptionDate) : new Date(),
          recordedById: engineerId,
          recordedByName: engineer?.fullName || "Site Engineer",
          activityId: data.activityId || null,
          taskId: data.taskId || null,
          taskName: data.taskName || null,
          purpose: data.purpose || data.description || "Daily construction work",
          notes: data.notes || null,
          isConfirmed: true,
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true } },
        },
      });

      // 5. Decrement material currentStock
      await tx.material.update({
        where: { id: data.materialId },
        data: {
          currentStock: {
            decrement: qty,
          },
        },
      });

      // 6. Audit log
      await tx.auditLog.create({
        data: {
          actorUserId: engineerId,
          action: "MATERIAL_CONSUMPTION_RECORDED",
          entityType: "MaterialConsumption",
          entityId: consumption.id,
          details: {
            projectId: data.projectId,
            materialId: data.materialId,
            materialName: material.name,
            quantity: qty,
            availableBefore: availableStock,
            availableAfter: availableStock - qty,
          },
        },
      });

      return consumption;
    });
  },

  /**
   * Get Consumptions List
   */
  async getConsumptions(engineerId, { projectId, materialId, page = 1, limit = 20 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const assignedProjects = await prisma.project.findMany({
      where: seProjectRepository.getAssignmentFilter(engineerId),
      select: { id: true },
    });
    const assignedProjectIds = assignedProjects.map((p) => p.id);

    const where = {
      projectId: projectId && projectId !== "ALL" ? projectId : { in: assignedProjectIds },
      ...(materialId && materialId !== "ALL" ? { materialId } : {}),
    };

    const [consumptions, total] = await Promise.all([
      prisma.materialConsumption.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { consumptionDate: "desc" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, code: true, unit: true } },
        },
      }),
      prisma.materialConsumption.count({ where }),
    ]);

    return {
      consumptions,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },

  /**
   * Get Unified Transaction History (Deliveries, Consumptions, Damage Adjustments)
   */
  async getTransactions(engineerId, { projectId, materialId, page = 1, limit = 25 } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));

    const assignedProjects = await prisma.project.findMany({
      where: seProjectRepository.getAssignmentFilter(engineerId),
      select: { id: true, projectName: true, projectCode: true },
    });
    const assignedProjectIds = assignedProjects.map((p) => p.id);

    const targetProjectIds = projectId && projectId !== "ALL"
      ? assignedProjectIds.filter((id) => id === projectId)
      : assignedProjectIds;

    const [deliveries, consumptions, adjustments] = await Promise.all([
      prisma.materialDelivery.findMany({
        where: {
          projectId: { in: targetProjectIds },
          deliveryStatus: { in: ["DELIVERED", "PARTIALLY_DELIVERED"] },
          ...(materialId && materialId !== "ALL" ? { materialId } : {}),
        },
        include: {
          project: { select: { projectName: true, projectCode: true } },
          material: { select: { name: true, code: true, unit: true } },
        },
        orderBy: { actualDeliveryDate: "desc" },
        take: 100,
      }),
      prisma.materialConsumption.findMany({
        where: {
          projectId: { in: targetProjectIds },
          ...(materialId && materialId !== "ALL" ? { materialId } : {}),
        },
        include: {
          project: { select: { projectName: true, projectCode: true } },
          material: { select: { name: true, code: true, unit: true } },
        },
        orderBy: { consumptionDate: "desc" },
        take: 100,
      }),
      prisma.materialStockAdjustment.findMany({
        where: {
          projectId: { in: targetProjectIds },
          ...(materialId && materialId !== "ALL" ? { materialId } : {}),
        },
        include: {
          project: { select: { projectName: true, projectCode: true } },
          material: { select: { name: true, code: true, unit: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    // Unify transactions
    const transactions = [];

    for (const d of deliveries) {
      transactions.push({
        id: `del-${d.id}`,
        type: "DELIVERY",
        materialName: d.materialName,
        materialCode: d.material?.code || "MAT",
        projectName: d.project.projectName,
        quantity: `+${d.receivedQuantity}`,
        numericQuantity: Number(d.receivedQuantity),
        unit: d.unit,
        date: d.actualDeliveryDate || d.expectedDeliveryDate,
        recordedBy: d.receivedByName || "Site Engineer",
        details: `Delivered by ${d.supplierName} (${d.deliveryNumber})`,
        status: d.deliveryStatus,
      });

      if (Number(d.damagedQuantity) > 0) {
        transactions.push({
          id: `dmg-${d.id}`,
          type: "DAMAGE",
          materialName: d.materialName,
          materialCode: d.material?.code || "MAT",
          projectName: d.project.projectName,
          quantity: `-${d.damagedQuantity}`,
          numericQuantity: -Number(d.damagedQuantity),
          unit: d.unit,
          date: d.actualDeliveryDate || d.expectedDeliveryDate,
          recordedBy: d.receivedByName || "Site Engineer",
          details: `Damaged during transit/unloading: ${d.discrepancyReason || "Damaged goods reported"}`,
          status: "DAMAGED",
        });
      }
    }

    for (const c of consumptions) {
      transactions.push({
        id: `con-${c.id}`,
        type: "CONSUMPTION",
        materialName: c.materialName,
        materialCode: c.material?.code || "MAT",
        projectName: c.project.projectName,
        quantity: `-${c.quantity}`,
        numericQuantity: -Number(c.quantity),
        unit: c.unit,
        date: c.consumptionDate,
        recordedBy: c.recordedByName || "Site Engineer",
        details: c.purpose || c.notes || "Site construction activity",
        status: "CONSUMED",
      });
    }

    for (const a of adjustments) {
      transactions.push({
        id: `adj-${a.id}`,
        type: "ADJUSTMENT",
        materialName: a.material?.name || "Material",
        materialCode: a.material?.code || "MAT",
        projectName: a.project?.projectName || "Site",
        quantity: Number(a.quantity) >= 0 ? `+${a.quantity}` : `${a.quantity}`,
        numericQuantity: Number(a.quantity),
        unit: a.unit || a.material?.unit || "Unit",
        date: a.adjustmentDate || a.createdAt,
        recordedBy: a.adjustedByName || "Supervisor / System",
        details: a.reason || "Manual stock adjustment",
        status: "ADJUSTED",
      });
    }

    // Sort descending by date
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    const total = transactions.length;
    const paginated = transactions.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return {
      transactions: paginated,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  },
};
