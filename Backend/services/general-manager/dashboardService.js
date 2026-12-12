import prisma from "../../config/prisma.js";

export const dashboardService = {
  async getDashboardMetrics() {
    // 1. User counts
    const [totalUsers, activeUsers] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
    ]);

    // 2. Project counts by status in a single query
    const statusGroups = await prisma.project.groupBy({
      by: ["status"],
      _count: { id: true },
      where: { archivedAt: null },
    });

    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    let totalProjects = 0;
    for (const item of statusGroups) {
      if (item.status) {
        statusCounts[item.status] = item._count.id;
        totalProjects += item._count.id;
      }
    }

    // 3. Manager assignment count
    const projectsWithoutManager = await prisma.project.count({
      where: { archivedAt: null, projectManagerId: null },
    });
    const projectsWithManager = Math.max(0, totalProjects - projectsWithoutManager);

    // 4. Recent administrative activity
    const recentActivity = await prisma.auditLog.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        actor: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    return {
      totalUsers,
      activeUsers,
      totalProjects,
      projectsByStatus: statusCounts,
      projectsWithManager,
      projectsWithoutManager,
      recentActivity,
    };
  },

  async getAuditLogs({ page = 1, limit = 20, action = "", entityType = "", sortBy = "createdAt", sortOrder = "desc" }) {
    const skip = (page - 1) * limit;
    const where = {};

    if (action) {
      where.action = action;
    }

    if (entityType) {
      where.entityType = entityType;
    }

    const [logs, total] = await Promise.all([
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
            },
          },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { logs, total, page, limit };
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
};
