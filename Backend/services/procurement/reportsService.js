import prisma from "../../config/prisma.js";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const round1 = (value) => Math.round((Number(value) || 0) * 10) / 10;
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? round2(parsed) : 0;
};

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const DAY_MS = 86400000;

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}
function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function parseFilters(query = {}) {
  let from;
  let to;
  if (query.from) {
    from = new Date(query.from);
    if (Number.isNaN(from.getTime())) fail(400, "Invalid 'from' date");
    from = startOfDay(from);
  } else {
    from = startOfDay(new Date());
    from.setMonth(from.getMonth() - 12);
  }
  if (query.to) {
    to = new Date(query.to);
    if (Number.isNaN(to.getTime())) fail(400, "Invalid 'to' date");
    to = endOfDay(to);
  } else {
    to = new Date();
  }
  if (from > to) fail(400, "'from' date cannot be after 'to' date");

  return {
    from,
    to,
    projectId: query.projectId && query.projectId !== "ALL" ? String(query.projectId) : null,
    location: query.location && query.location !== "ALL" ? String(query.location) : null,
  };
}

async function resolveProjectIds(filters) {
  if (filters.projectId) return [filters.projectId];
  if (filters.location) {
    const rows = await prisma.project.findMany({
      where: { location: filters.location },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
  return null;
}

const projectWhere = (projectIds) => (projectIds ? { projectId: { in: projectIds } } : {});

function bucketMeta(from, to) {
  const months =
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()) + 1;
  const granularity = months > 24 ? "Q" : "M";
  const buckets = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to && buckets.length <= 40) {
    let key;
    let label;
    let start;
    let end;
    if (granularity === "M") {
      key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      label = cursor.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
      start = new Date(cursor);
      end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59, 999);
      cursor.setMonth(cursor.getMonth() + 1);
    } else {
      const q = Math.floor(cursor.getMonth() / 3);
      key = `${cursor.getFullYear()}-Q${q + 1}`;
      label = `${String(cursor.getFullYear()).slice(2)} Q${q + 1}`;
      start = new Date(cursor.getFullYear(), q * 3, 1);
      end = new Date(cursor.getFullYear(), q * 3 + 3, 0, 23, 59, 59, 999);
      cursor.setMonth(cursor.getMonth() + 3);
    }
    buckets.push({ key, label, start, end });
  }
  return { granularity, buckets };
}

const bucketKeyFor = (date, granularity) => {
  const d = new Date(date);
  if (granularity === "M") return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
};

async function resolveUnitCosts(projectIds) {
  const costs = new Map();
  const poLines = await prisma.purchaseOrderLine.findMany({
    where: {
      materialRequestItemId: { not: null },
      purchaseOrder: {
        status: { notIn: ["CANCELLED", "DRAFT"] },
        ...(projectIds ? { projectId: { in: projectIds } } : {}),
      },
    },
    orderBy: { createdAt: "desc" },
    select: { unitRateETB: true, materialRequestItemId: true },
    take: 3000,
  });
  if (poLines.length) {
    const itemIds = [...new Set(poLines.map((l) => l.materialRequestItemId).filter(Boolean))];
    const items = await prisma.materialRequestItem.findMany({
      where: { id: { in: itemIds } },
      select: { id: true, materialId: true },
    });
    const itemToMaterial = new Map(items.map((i) => [i.id, i.materialId]));
    for (const line of poLines) {
      const materialId = itemToMaterial.get(line.materialRequestItemId);
      const rate = toNumber(line.unitRateETB);
      if (materialId && rate > 0 && !costs.has(materialId)) {
        costs.set(materialId, { unitCost: rate, source: "PO" });
      }
    }
  }

  if (costs.size < 500) {
    const mvPrices = await prisma.stockMovement.findMany({
      where: {
        unitPrice: { not: null },
        ...(projectIds ? { projectId: { in: projectIds } } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: { materialId: true, unitPrice: true },
      take: 3000,
    });
    for (const mv of mvPrices) {
      const rate = toNumber(mv.unitPrice);
      if (mv.materialId && rate > 0 && !costs.has(mv.materialId)) {
        costs.set(mv.materialId, { unitCost: rate, source: "MOVEMENT" });
      }
    }
  }

  if (costs.size < 500) {
    const estimates = await prisma.materialRequestItem.findMany({
      where: { materialId: { not: null }, estimatedUnitCost: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { materialId: true, estimatedUnitCost: true },
      take: 3000,
    });
    for (const row of estimates) {
      const rate = toNumber(row.estimatedUnitCost);
      if (row.materialId && rate > 0 && !costs.has(row.materialId)) {
        costs.set(row.materialId, { unitCost: rate, source: "ESTIMATE" });
      }
    }
  }
  return costs;
}

const csvCell = (value) => {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (headers, rows) =>
  [headers.join(","), ...rows.map((row) => headers.map((h) => csvCell(row[h])).join(","))].join("\n") + "\n";

export const reportsService = {
  async getMeta() {
    const projects = await prisma.project.findMany({
      where: { archivedAt: null },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
        status: true,
        projectManager: { select: { fullName: true } },
        siteEngineer: { select: { fullName: true } },
      },
      orderBy: { projectName: "asc" },
    });
    const sites = [...new Set(projects.map((p) => p.location).filter(Boolean))].sort();
    return {
      projects: projects.map((p) => ({
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        status: p.status,
        projectManagerName: p.projectManager?.fullName || null,
        siteEngineerName: p.siteEngineer?.fullName || null,
      })),
      sites,
    };
  },

  async getMaterialReport(query = {}) {
    const filters = parseFilters(query);
    const projectIds = await resolveProjectIds(filters);
    const scopeWhere = projectWhere(projectIds);
    const { granularity, buckets } = bucketMeta(filters.from, filters.to);
    const bucketIndex = new Map(buckets.map((b, i) => [b.key, i]));

    const [materials, costs, movements, consumptions, deliveries, requests, materialPOs, lastMovements] =
      await Promise.all([
        prisma.material.findMany({
          where: { isActive: true },
          select: {
            id: true, code: true, name: true, unit: true, currentStock: true, reorderLevel: true, unitPrice: true, createdAt: true,
            category: { select: { name: true } },
          },
          take: 5000,
        }),
        resolveUnitCosts(projectIds),
        prisma.stockMovement.findMany({
          where: {
            createdAt: { gte: filters.from, lte: filters.to },
            movementType: { in: ["RECEIPT", "ISSUANCE", "RETURN"] },
            ...scopeWhere,
          },
          select: { materialId: true, projectId: true, movementType: true, quantity: true, unitPrice: true, totalCost: true, createdAt: true },
          take: 10000,
        }),
        prisma.materialConsumption.findMany({
          where: { consumptionDate: { gte: filters.from, lte: filters.to }, ...scopeWhere },
          select: { materialId: true, projectId: true, quantity: true, wastedQuantity: true, returnedQuantity: true },
          take: 10000,
        }),
        prisma.materialDelivery.findMany({
          where: {
            OR: [
              { expectedDeliveryDate: { gte: filters.from, lte: filters.to } },
              { actualDeliveryDate: { gte: filters.from, lte: filters.to } },
              { createdAt: { gte: filters.from, lte: filters.to } },
            ],
            ...scopeWhere,
          },
          select: {
            supplierName: true, orderedQuantity: true, acceptedQuantity: true, damagedQuantity: true,
            missingQuantity: true, expectedDeliveryDate: true, actualDeliveryDate: true, deliveryStatus: true, materialId: true,
          },
          take: 10000,
        }),
        prisma.materialRequest.findMany({
          where: { createdAt: { gte: filters.from, lte: filters.to }, ...scopeWhere },
          select: { id: true, projectId: true, status: true, urgency: true, createdAt: true, reviewedAt: true, updatedAt: true },
          take: 10000,
        }),
        prisma.purchaseOrder.findMany({
          where: { kind: "MATERIAL_PO", createdAt: { gte: filters.from, lte: filters.to }, ...scopeWhere },
          select: { totalETB: true, status: true, projectId: true, supplierName: true, createdAt: true },
        }),
        prisma.stockMovement.groupBy({
          by: ["materialId"],
          _max: { createdAt: true },
        }),
      ]);

    for (const m of materials) {
      const cataloguePrice = toNumber(m.unitPrice);
      if (cataloguePrice > 0) {
        const existing = costs.get(m.id);
        if (!existing || existing.source === "ESTIMATE") {
          costs.set(m.id, { unitCost: cataloguePrice, source: "CATALOGUE" });
        }
      }
    }

    const costOf = (materialId) => costs.get(materialId) || { unitCost: 0, source: "NONE" };

    // Warehouse valuation + stock health (current snapshot)
    let valuationETB = 0;
    let valuedCount = 0;
    let unvaluedCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    const categoryMap = new Map();
    for (const m of materials) {
      const stock = toNumber(m.currentStock);
      const { unitCost } = costOf(m.id);
      const value = round2(stock * unitCost);
      valuationETB += value;
      if (stock > 0 && unitCost > 0) valuedCount += 1;
      if (stock > 0 && unitCost <= 0) unvaluedCount += 1;
      if (stock <= 0) outOfStockCount += 1;
      else if (stock <= toNumber(m.reorderLevel)) lowStockCount += 1;
      const cat = m.category?.name || "Uncategorised";
      if (!categoryMap.has(cat)) categoryMap.set(cat, { category: cat, valueETB: 0, materials: 0, stockQty: 0 });
      const entry = categoryMap.get(cat);
      entry.valueETB = round2(entry.valueETB + value);
      entry.materials += 1;
      entry.stockQty = round2(entry.stockQty + Math.max(0, stock));
    }
    const categories = [...categoryMap.values()].sort((a, b) => b.valueETB - a.valueETB).slice(0, 8);

    // Movement aggregates + trend
    const trend = buckets.map((b) => ({ key: b.key, label: b.label, receiptsETB: 0, issuedETB: 0, returnsETB: 0 }));
    const perMaterial = new Map();
    const perProject = new Map();
    const ensureMaterial = (materialId) => {
      if (!perMaterial.has(materialId)) {
        perMaterial.set(materialId, { issuedQty: 0, receivedQty: 0, returnedQty: 0, usedQty: 0, wastedQty: 0 });
      }
      return perMaterial.get(materialId);
    };
    const ensureProject = (projectId) => {
      if (!projectId) return null;
      if (!perProject.has(projectId)) {
        perProject.set(projectId, {
          projectId, requests: 0, receivedETB: 0, issuedETB: 0, returnedETB: 0, usedETB: 0, wastedETB: 0,
        });
      }
      return perProject.get(projectId);
    };

    let issuedValue = 0;
    let receivedValue = 0;
    let returnedValue = 0;
    for (const mv of movements) {
      const qty = toNumber(mv.quantity);
      const mvUnitCost = toNumber(mv.unitPrice) || costOf(mv.materialId).unitCost;
      const value = toNumber(mv.totalCost) > 0 ? toNumber(mv.totalCost) : round2(qty * mvUnitCost);
      const idx = bucketIndex.get(bucketKeyFor(mv.createdAt, granularity));
      const mat = ensureMaterial(mv.materialId);
      const proj = ensureProject(mv.projectId);
      if (mv.movementType === "ISSUANCE") {
        mat.issuedQty = round2(mat.issuedQty + qty);
        issuedValue += value;
        if (idx !== undefined) trend[idx].issuedETB = round2(trend[idx].issuedETB + value);
        if (proj) proj.issuedETB = round2(proj.issuedETB + value);
      } else if (mv.movementType === "RECEIPT") {
        mat.receivedQty = round2(mat.receivedQty + qty);
        receivedValue += value;
        if (idx !== undefined) trend[idx].receiptsETB = round2(trend[idx].receiptsETB + value);
        if (proj) proj.receivedETB = round2(proj.receivedETB + value);
      } else if (mv.movementType === "RETURN") {
        mat.returnedQty = round2(mat.returnedQty + qty);
        returnedValue += value;
        if (idx !== undefined) trend[idx].returnsETB = round2(trend[idx].returnsETB + value);
        if (proj) proj.returnedETB = round2(proj.returnedETB + value);
      }
    }

    let usedQtyTotal = 0;
    let wastedQtyTotal = 0;
    let usedValue = 0;
    let wastedValue = 0;
    for (const c of consumptions) {
      const used = toNumber(c.quantity);
      const wasted = toNumber(c.wastedQuantity);
      const mat = ensureMaterial(c.materialId);
      mat.usedQty = round2(mat.usedQty + used);
      mat.wastedQty = round2(mat.wastedQty + wasted);
      usedQtyTotal = round2(usedQtyTotal + used);
      wastedQtyTotal = round2(wastedQtyTotal + wasted);
      const unitCost = costOf(c.materialId).unitCost;
      usedValue = round2(usedValue + used * unitCost);
      wastedValue = round2(wastedValue + wasted * unitCost);
      const proj = ensureProject(c.projectId);
      if (proj) {
        proj.usedETB = round2(proj.usedETB + used * unitCost);
        proj.wastedETB = round2(proj.wastedETB + wasted * unitCost);
      }
    }

    const projectRowsMap = new Map();
    const projectIdsSeen = new Set([
      ...[...perProject.keys()],
      ...requests.map((r) => r.projectId),
    ]);
    const projectMeta = projectIdsSeen.size
      ? await prisma.project.findMany({
          where: { id: { in: [...projectIdsSeen] } },
          select: { id: true, projectName: true, projectCode: true, location: true, projectManager: { select: { fullName: true } } },
        })
      : [];
    for (const p of projectMeta) projectRowsMap.set(p.id, p);
    for (const r of requests) {
      const proj = ensureProject(r.projectId);
      if (proj) proj.requests += 1;
    }
    const byProject = [...perProject.values()]
      .map((row) => {
        const meta = projectRowsMap.get(row.projectId);
        const denom = row.usedETB + row.wastedETB;
        return {
          ...row,
          projectName: meta?.projectName || "Project",
          projectCode: meta?.projectCode || "",
          location: meta?.location || "",
          projectManagerName: meta?.projectManager?.fullName || null,
          wastePct: denom > 0 ? round1((row.wastedETB / denom) * 100) : 0,
          atSiteETB: round2(Math.max(0, row.issuedETB - row.returnedETB - row.usedETB - row.wastedETB)),
        };
      })
      .sort((a, b) => b.issuedETB - a.issuedETB);

    // Velocity / dead stock
    const lastMovementByMaterial = new Map(lastMovements.map((r) => [r.materialId, r._max.createdAt]));
    const now = new Date();
    const velocityRows = materials.map((m) => {
      const agg = perMaterial.get(m.id) || { issuedQty: 0, receivedQty: 0, returnedQty: 0, usedQty: 0, wastedQty: 0 };
      const last = lastMovementByMaterial.get(m.id) || null;
      const reference = last || m.createdAt;
      const daysSince = Math.max(0, Math.floor((now - new Date(reference).getTime()) / DAY_MS));
      const stock = toNumber(m.currentStock);
      const { unitCost, source } = costOf(m.id);
      let velocityClass;
      if (!last && daysSince > 180 && stock > 0) velocityClass = "DEAD";
      else if (daysSince > 180 && stock > 0) velocityClass = "DEAD";
      else if (agg.issuedQty > 0 && daysSince <= 30) velocityClass = "FAST";
      else if (agg.issuedQty > 0 && daysSince <= 90) velocityClass = "ACTIVE";
      else if (stock > 0) velocityClass = "SLOW";
      else velocityClass = "DORMANT";
      return {
        materialId: m.id,
        code: m.code,
        name: m.name,
        unit: m.unit,
        category: m.category?.name || "Uncategorised",
        warehouseStock: stock,
        reorderLevel: toNumber(m.reorderLevel),
        unitCost,
        costSource: source,
        stockValueETB: round2(stock * unitCost),
        issuedQtyPeriod: agg.issuedQty,
        receivedQtyPeriod: agg.receivedQty,
        returnedQtyPeriod: agg.returnedQty,
        usedQtyPeriod: agg.usedQty,
        wastedQtyPeriod: agg.wastedQty,
        issuedValueETB: round2(agg.issuedQty * unitCost),
        lastMovementAt: last,
        daysSinceMovement: daysSince,
        velocityClass,
      };
    });
    const deadStock = velocityRows
      .filter((r) => r.velocityClass === "DEAD")
      .sort((a, b) => b.stockValueETB - a.stockValueETB);
    const velocityCounts = { FAST: 0, ACTIVE: 0, SLOW: 0, DEAD: 0, DORMANT: 0 };
    velocityRows.forEach((r) => { velocityCounts[r.velocityClass] += 1; });
    const topIssued = velocityRows
      .filter((r) => r.issuedQtyPeriod > 0)
      .sort((a, b) => b.issuedValueETB - a.issuedValueETB || b.issuedQtyPeriod - a.issuedQtyPeriod)
      .slice(0, 10);
    const topWasted = velocityRows.filter((r) => r.wastedQtyPeriod > 0).sort((a, b) => b.wastedQtyPeriod - a.wastedQtyPeriod).slice(0, 10);

    // Request funnel
    const byStatus = {};
    let reviewDaysTotal = 0;
    let reviewCount = 0;
    let fulfilDaysTotal = 0;
    let fulfilCount = 0;
    for (const r of requests) {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      if (r.reviewedAt) {
        reviewDaysTotal += (new Date(r.reviewedAt).getTime() - new Date(r.createdAt).getTime()) / DAY_MS;
        reviewCount += 1;
      }
      if (r.status === "FULFILLED") {
        fulfilDaysTotal += (new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime()) / DAY_MS;
        fulfilCount += 1;
      }
    }
    const approvedCount = ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING", "FULFILLED"].reduce((s, k) => s + (byStatus[k] || 0), 0);
    const funnel = {
      total: requests.length,
      byStatus,
      approvalRatePct: requests.length ? round1((approvedCount / requests.length) * 100) : 0,
      fulfilmentRatePct: requests.length ? round1(((byStatus.FULFILLED || 0) / requests.length) * 100) : 0,
      avgReviewDays: reviewCount ? round1(reviewDaysTotal / reviewCount) : null,
      avgFulfilDays: fulfilCount ? round1(fulfilDaysTotal / fulfilCount) : null,
    };

    // Deliveries cohort performance
    let deliveredCount = 0;
    let onTimeCount = 0;
    let acceptedQty = 0;
    let damagedQty = 0;
    let missingQty = 0;
    let delayTotal = 0;
    let delayCount = 0;
    let discrepancyCount = 0;
    for (const d of deliveries) {
      const damaged = toNumber(d.damagedQuantity);
      const missing = toNumber(d.missingQuantity);
      acceptedQty += toNumber(d.acceptedQuantity);
      damagedQty += damaged;
      missingQty += missing;
      if (damaged + missing > 0) discrepancyCount += 1;
      if (d.actualDeliveryDate) {
        deliveredCount += 1;
        if (d.expectedDeliveryDate) {
          const delay = (new Date(d.actualDeliveryDate).getTime() - new Date(d.expectedDeliveryDate).getTime()) / DAY_MS;
          delayTotal += delay;
          delayCount += 1;
          if (delay <= 0) onTimeCount += 1;
        } else {
          onTimeCount += 1;
        }
      }
    }
    const confirmedQty = acceptedQty + damagedQty + missingQty;
    const deliveryPerf = {
      cohort: deliveries.length,
      delivered: deliveredCount,
      onTimeRatePct: deliveredCount ? round1((onTimeCount / deliveredCount) * 100) : 0,
      rejectionPct: confirmedQty > 0 ? round1(((damagedQty + missingQty) / confirmedQty) * 100) : 0,
      discrepancyDeliveries: discrepancyCount,
      avgDelayDays: delayCount ? round1(delayTotal / delayCount) : null,
    };

    const poValue = round2(materialPOs.reduce((s, p) => s + toNumber(p.totalETB), 0));

    return {
      filters: { from: filters.from.toISOString(), to: filters.to.toISOString(), projectId: filters.projectId, location: filters.location, projectCount: projectIds ? projectIds.length : null },
      granularity,
      kpis: {
        valuationETB: round2(valuationETB),
        valuedMaterials: valuedCount,
        unvaluedMaterials: unvaluedCount,
        issuedValueETB: round2(issuedValue),
        receivedValueETB: round2(receivedValue),
        returnedValueETB: round2(returnedValue),
        poValueETB: poValue,
        usedValueETB: round2(usedValue),
        wastedValueETB: round2(wastedValue),
        wastePct: usedQtyTotal + wastedQtyTotal > 0 ? round1((wastedQtyTotal / (usedQtyTotal + wastedQtyTotal)) * 100) : 0,
        lowStockCount,
        outOfStockCount,
        deadStockValueETB: round2(deadStock.reduce((s, r) => s + r.stockValueETB, 0)),
        deadStockCount: deadStock.length,
      },
      stockHealth: { inStock: materials.filter((m) => toNumber(m.currentStock) > toNumber(m.reorderLevel)).length, lowStock: lowStockCount, outOfStock: outOfStockCount },
      categories,
      trend,
      byProject,
      velocity: { counts: velocityCounts, topIssued, deadStock: deadStock.slice(0, 15), topWasted },
      funnel,
      deliveryPerf,
      generatedAt: new Date().toISOString(),
    };
  },

  async getEquipmentReport(query = {}) {
    const filters = parseFilters(query);
    const projectIds = await resolveProjectIds(filters);
    const scopeWhere = projectWhere(projectIds);
    const { granularity, buckets } = bucketMeta(filters.from, filters.to);

    const fleet = await prisma.equipment.findMany({
      where: { ...(projectIds ? { projectId: { in: projectIds } } : {}) },
      select: {
        id: true, code: true, name: true, category: true, ownership: true, status: true,
        projectId: true, projectName: true, supplierName: true, condition: true,
        rentalRateDailyETB: true, internalCostPerDayETB: true, rentalStartDate: true, rentalEndDate: true,
        arrivalDate: true, createdAt: true, currentHourMeter: true, operatorName: true,
      },
      take: 5000,
    });

    const matrix = {};
    let deployed = 0;
    let yard = 0;
    let maintenance = 0;
    let returnedHistorical = 0;
    let dailyBurnRented = 0;
    const utilByProject = new Map();
    for (const u of fleet) {
      const key = `${u.ownership}|${u.status}`;
      matrix[key] = (matrix[key] || 0) + 1;
      const isDeployed = ["ON_SITE", "ASSIGNED"].includes(u.status);
      const isYard = ["AVAILABLE", "STANDBY"].includes(u.status);
      const isMaint = ["MAINTENANCE", "UNDER_MAINTENANCE"].includes(u.status);
      if (isDeployed) deployed += 1;
      if (isYard) yard += 1;
      if (isMaint) maintenance += 1;
      if (u.status === "RETURNED") returnedHistorical += 1;
      if (isDeployed && u.ownership === "RENTED") dailyBurnRented = round2(dailyBurnRented + toNumber(u.rentalRateDailyETB));
      if (u.projectId) {
        if (!utilByProject.has(u.projectId)) {
          utilByProject.set(u.projectId, { projectId: u.projectId, projectName: u.projectName || "Project", deployed: 0, yard: 0, maintenance: 0, total: 0 });
        }
        const row = utilByProject.get(u.projectId);
        row.total += 1;
        if (isDeployed) row.deployed += 1;
        if (isYard) row.yard += 1;
        if (isMaint) row.maintenance += 1;
      }
    }
    const deployable = deployed + yard + maintenance;
    const utilizationPct = deployable > 0 ? round1((deployed / deployable) * 100) : 0;
    const byProjectUtil = [...utilByProject.values()]
      .map((r) => ({ ...r, utilizationPct: r.total ? round1((r.deployed / r.total) * 100) : 0 }))
      .sort((a, b) => b.deployed - a.deployed);

    const [allocations, usageByProject, usageByUnit, maintenanceRows, equipmentPOs] = await Promise.all([
      prisma.equipmentAllocation.findMany({
        where: { startDate: { lte: filters.to }, endDate: { gte: filters.from }, ...scopeWhere },
        include: {
          equipment: { select: { id: true, code: true, name: true, ownership: true, category: true, supplierName: true, rentalRateDailyETB: true, internalCostPerDayETB: true } },
          project: { select: { projectName: true, projectCode: true } },
        },
        take: 5000,
      }),
      prisma.equipmentUsageLog.groupBy({
        by: ["projectId"],
        where: { activityDate: { gte: filters.from, lte: filters.to }, ...scopeWhere },
        _sum: { operatingHours: true, fuelConsumedLiters: true },
        _count: { _all: true },
      }),
      prisma.equipmentUsageLog.groupBy({
        by: ["equipmentId"],
        where: { activityDate: { gte: filters.from, lte: filters.to }, ...scopeWhere },
        _sum: { operatingHours: true, fuelConsumedLiters: true },
        _count: { _all: true },
      }),
      prisma.equipmentMaintenance.findMany({
        where: { reportDate: { gte: filters.from, lte: filters.to }, ...scopeWhere },
        select: { equipmentId: true, projectId: true, severity: true, status: true, downtimeHours: true, actualCost: true, estimatedCost: true, equipment: { select: { code: true, name: true, ownership: true } } },
        take: 5000,
      }),
      prisma.purchaseOrder.findMany({
        where: { kind: { in: ["EQUIPMENT_RENTAL", "EQUIPMENT_COMPANY"] }, createdAt: { gte: filters.from, lte: filters.to }, ...scopeWhere },
        select: { kind: true, status: true, totalETB: true, supplierName: true, projectId: true, createdAt: true },
      }),
    ]);

    // Accrual with monthly split
    const monthlyAccrual = new Map(buckets.map((b) => [b.key, { key: b.key, label: b.label, rentedETB: 0, companyETB: 0 }]));
    const byProjectAccrual = new Map();
    const bySupplier = new Map();
    const byCategory = new Map();
    let accrualRented = 0;
    let accrualCompany = 0;
    let dispatchesPeriod = 0;
    let dispatchesRented = 0;
    let dispatchesCompany = 0;

    const addTo = (map, key, make) => {
      if (!map.has(key)) map.set(key, make());
      return map.get(key);
    };

    for (const a of allocations) {
      const equipment = a.equipment;
      if (!equipment) continue;
      const isRented = equipment.ownership === "RENTED";
      const rate = isRented ? toNumber(equipment.rentalRateDailyETB) : toNumber(equipment.internalCostPerDayETB);
      const effectiveEnd = a.returnedAt && new Date(a.returnedAt) < new Date(a.endDate) ? new Date(a.returnedAt) : new Date(a.endDate);
      const overlapStart = new Date(Math.max(new Date(a.startDate).getTime(), filters.from.getTime()));
      const overlapEnd = new Date(Math.min(effectiveEnd.getTime(), filters.to.getTime()));
      const overlapDays = overlapEnd > overlapStart ? Math.ceil((overlapEnd - overlapStart) / DAY_MS) : 0;
      const value = round2(overlapDays * rate);

      if (new Date(a.startDate) >= filters.from && new Date(a.startDate) <= filters.to) {
        dispatchesPeriod += 1;
        if (isRented) dispatchesRented += 1; else dispatchesCompany += 1;
      }

      if (isRented) accrualRented = round2(accrualRented + value);
      else accrualCompany = round2(accrualCompany + value);

      const proj = addTo(byProjectAccrual, a.projectId, () => ({
        projectId: a.projectId,
        projectName: a.project?.projectName || "Project",
        rentedETB: 0, companyETB: 0, dispatches: 0,
      }));
      if (isRented) proj.rentedETB = round2(proj.rentedETB + value);
      else proj.companyETB = round2(proj.companyETB + value);
      if (new Date(a.startDate) >= filters.from && new Date(a.startDate) <= filters.to) proj.dispatches += 1;

      if (isRented) {
        const supplier = equipment.supplierName || "Unknown supplier";
        const sup = addTo(bySupplier, supplier, () => ({ supplierName: supplier, accruedETB: 0, deployments: 0 }));
        sup.accruedETB = round2(sup.accruedETB + value);
        sup.deployments += 1;
      }

      const cat = equipment.category || "OTHER";
      const catRow = addTo(byCategory, cat, () => ({ category: cat, rentedETB: 0, companyETB: 0 }));
      if (isRented) catRow.rentedETB = round2(catRow.rentedETB + value);
      else catRow.companyETB = round2(catRow.companyETB + value);

      for (const bucket of buckets) {
        const s = Math.max(overlapStart.getTime(), bucket.start.getTime());
        const e = Math.min(overlapEnd.getTime(), bucket.end.getTime());
        if (e > s) {
          const daysInBucket = Math.ceil((e - s) / DAY_MS);
          const bucketValue = round2(daysInBucket * rate);
          const target = monthlyAccrual.get(bucket.key);
          if (target) {
            if (isRented) target.rentedETB = round2(target.rentedETB + bucketValue);
            else target.companyETB = round2(target.companyETB + bucketValue);
          }
        }
      }
    }

    const hoursByProjectMap = new Map();
    let totalHours = 0;
    let totalFuel = 0;
    for (const row of usageByProject) {
      const hours = toNumber(row._sum.operatingHours);
      totalHours = round2(totalHours + hours);
      totalFuel = round2(totalFuel + toNumber(row._sum.fuelConsumedLiters));
      hoursByProjectMap.set(row.projectId, { hours, fuelLiters: toNumber(row._sum.fuelConsumedLiters), logDays: row._count._all });
    }

    const equipmentMeta = new Map(fleet.map((u) => [u.id, u]));
    const topUnits = [...usageByUnit]
      .sort((a, b) => toNumber(b._sum.operatingHours) - toNumber(a._sum.operatingHours))
      .slice(0, 10)
      .map((row) => {
        const unit = equipmentMeta.get(row.equipmentId);
        return {
          equipmentId: row.equipmentId,
          code: unit?.code || "—",
          name: unit?.name || "Equipment",
          ownership: unit?.ownership || null,
          hours: toNumber(row._sum.operatingHours),
          fuelLiters: toNumber(row._sum.fuelConsumedLiters),
          logDays: row._count._all,
        };
      });

    // Maintenance
    let downtimeTotal = 0;
    let maintenanceCost = 0;
    const bySeverity = {};
    const maintByUnit = new Map();
    const maintByProject = new Map();
    for (const m of maintenanceRows) {
      downtimeTotal = round2(downtimeTotal + toNumber(m.downtimeHours));
      maintenanceCost = round2(maintenanceCost + toNumber(m.actualCost ?? m.estimatedCost));
      bySeverity[m.severity] = (bySeverity[m.severity] || 0) + 1;
      if (!maintByUnit.has(m.equipmentId)) {
        maintByUnit.set(m.equipmentId, {
          equipmentId: m.equipmentId,
          code: m.equipment?.code || "—",
          name: m.equipment?.name || "Equipment",
          ownership: m.equipment?.ownership || null,
          reports: 0, downtimeHours: 0, costETB: 0,
        });
      }
      const unitRow = maintByUnit.get(m.equipmentId);
      unitRow.reports += 1;
      unitRow.downtimeHours = round2(unitRow.downtimeHours + toNumber(m.downtimeHours));
      unitRow.costETB = round2(unitRow.costETB + toNumber(m.actualCost ?? m.estimatedCost));
      maintByProject.set(m.projectId, (maintByProject.get(m.projectId) || 0) + 1);
    }
    const topMaintenanceUnits = [...maintByUnit.values()].sort((a, b) => b.downtimeHours - a.downtimeHours).slice(0, 10);

    // Equipment PO spend
    let poRentalETB = 0;
    let poCompanyETB = 0;
    const poByStatus = {};
    const poMonthly = new Map(buckets.map((b) => [b.key, { key: b.key, label: b.label, rentalETB: 0, companyETB: 0 }]));
    for (const po of equipmentPOs) {
      const total = toNumber(po.totalETB);
      poByStatus[po.status] = (poByStatus[po.status] || 0) + 1;
      const bucket = poMonthly.get(bucketKeyFor(po.createdAt, granularity));
      if (po.kind === "EQUIPMENT_RENTAL") {
        poRentalETB = round2(poRentalETB + total);
        if (bucket) bucket.rentalETB = round2(bucket.rentalETB + total);
      } else {
        poCompanyETB = round2(poCompanyETB + total);
        if (bucket) bucket.companyETB = round2(bucket.companyETB + total);
      }
    }

    // Merged by-project equipment table
    const mergedProjects = new Map();
    const ensureMerged = (projectId, projectName) => {
      if (!mergedProjects.has(projectId)) {
        mergedProjects.set(projectId, {
          projectId,
          projectName: projectName || "Project",
          deployedNow: 0, dispatches: 0, rentedAccrualETB: 0, companyAccrualETB: 0,
          operatingHours: 0, fuelLiters: 0, maintenanceReports: 0,
        });
      }
      return mergedProjects.get(projectId);
    };
    for (const row of byProjectUtil) {
      const merged = ensureMerged(row.projectId, row.projectName);
      merged.deployedNow = row.deployed;
    }
    for (const row of byProjectAccrual.values()) {
      const merged = ensureMerged(row.projectId, row.projectName);
      merged.rentedAccrualETB = row.rentedETB;
      merged.companyAccrualETB = row.companyETB;
      merged.dispatches = row.dispatches;
    }
    for (const [projectId, hours] of hoursByProjectMap) {
      const merged = ensureMerged(projectId);
      merged.operatingHours = hours.hours;
      merged.fuelLiters = hours.fuelLiters;
    }
    for (const [projectId, count] of maintByProject) {
      const merged = ensureMerged(projectId);
      merged.maintenanceReports = count;
    }
    const byProject = [...mergedProjects.values()]
      .map((r) => ({ ...r, totalAccrualETB: round2(r.rentedAccrualETB + r.companyAccrualETB) }))
      .sort((a, b) => b.totalAccrualETB - a.totalAccrualETB);

    return {
      filters: { from: filters.from.toISOString(), to: filters.to.toISOString(), projectId: filters.projectId, location: filters.location, projectCount: projectIds ? projectIds.length : null },
      granularity,
      kpis: {
        fleetTotal: fleet.length,
        deployed,
        yard,
        maintenance,
        returnedHistorical,
        utilizationPct,
        dailyRentalBurnETB: round2(dailyBurnRented),
        accrualRentedETB: round2(accrualRented),
        accrualCompanyETB: round2(accrualCompany),
        accrualTotalETB: round2(accrualRented + accrualCompany),
        dispatchesPeriod,
        dispatchesRented,
        dispatchesCompany,
        operatingHours: round2(totalHours),
        fuelLiters: round2(totalFuel),
        maintenanceReports: maintenanceRows.length,
        downtimeHours: round2(downtimeTotal),
        maintenanceCostETB: round2(maintenanceCost),
        poRentalETB: round2(poRentalETB),
        poCompanyETB: round2(poCompanyETB),
      },
      fleet: { matrix, byProjectUtil },
      accrual: {
        monthly: [...monthlyAccrual.values()],
        byProject: [...byProjectAccrual.values()].sort((a, b) => (b.rentedETB + b.companyETB) - (a.rentedETB + a.companyETB)),
        bySupplier: [...bySupplier.values()].sort((a, b) => b.accruedETB - a.accruedETB).slice(0, 15),
        byCategory: [...byCategory.values()].sort((a, b) => (b.rentedETB + b.companyETB) - (a.rentedETB + a.companyETB)),
      },
      poSpend: { rentalETB: round2(poRentalETB), companyETB: round2(poCompanyETB), byStatus: poByStatus, monthly: [...poMonthly.values()] },
      hours: { total: round2(totalHours), fuelLiters: round2(totalFuel), topUnits },
      maintenance: { reports: maintenanceRows.length, downtimeHours: round2(downtimeTotal), costETB: round2(maintenanceCost), bySeverity, topUnits: topMaintenanceUnits },
      byProject,
      generatedAt: new Date().toISOString(),
    };
  },

  async getSupplierScorecard(query = {}) {
    const filters = parseFilters(query);
    const projectIds = await resolveProjectIds(filters);
    const scopeWhere = projectWhere(projectIds);

    const [pos, deliveries, suppliers] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where: { createdAt: { gte: filters.from, lte: filters.to }, ...scopeWhere },
        select: { kind: true, status: true, totalETB: true, supplierName: true, supplierId: true },
        take: 10000,
      }),
      prisma.materialDelivery.findMany({
        where: { expectedDeliveryDate: { gte: filters.from, lte: filters.to }, ...scopeWhere },
        select: {
          supplierName: true, acceptedQuantity: true, damagedQuantity: true, missingQuantity: true,
          expectedDeliveryDate: true, actualDeliveryDate: true,
        },
        take: 10000,
      }),
      prisma.supplier.findMany({ select: { id: true, name: true, code: true } }),
    ]);

    const supplierNameById = new Map(suppliers.map((s) => [s.id, s.name]));
    const rows = new Map();
    const ensure = (name) => {
      const key = String(name || "Unknown supplier").trim().toLowerCase() || "unknown supplier";
      if (!rows.has(key)) {
        rows.set(key, {
          supplierName: String(name || "").trim() || "Unknown supplier",
          orders: 0, orderValueETB: 0, materialOrders: 0, rentalOrders: 0, companyOrders: 0,
          deliveredOrders: 0,
          deliveries: 0, deliveredCount: 0, onTimeCount: 0,
          acceptedQty: 0, damagedQty: 0, missingQty: 0, delayTotal: 0, delayCount: 0,
        });
      }
      return rows.get(key);
    };

    for (const po of pos) {
      if (po.status === "CANCELLED") continue;
      const name = po.supplierName || (po.supplierId ? supplierNameById.get(po.supplierId) : null) || "Unknown supplier";
      const row = ensure(name);
      row.orders += 1;
      row.orderValueETB = round2(row.orderValueETB + toNumber(po.totalETB));
      if (po.kind === "MATERIAL_PO") row.materialOrders += 1;
      else if (po.kind === "EQUIPMENT_RENTAL") row.rentalOrders += 1;
      else if (po.kind === "EQUIPMENT_COMPANY") row.companyOrders += 1;
      if (["DELIVERED", "PARTIALLY_DELIVERED", "CLOSED"].includes(po.status)) row.deliveredOrders += 1;
    }

    for (const d of deliveries) {
      const row = ensure(d.supplierName);
      row.deliveries += 1;
      row.acceptedQty = round2(row.acceptedQty + toNumber(d.acceptedQuantity));
      row.damagedQty = round2(row.damagedQty + toNumber(d.damagedQuantity));
      row.missingQty = round2(row.missingQty + toNumber(d.missingQuantity));
      if (d.actualDeliveryDate) {
        row.deliveredCount += 1;
        const delay = (new Date(d.actualDeliveryDate).getTime() - new Date(d.expectedDeliveryDate).getTime()) / DAY_MS;
        row.delayTotal += delay;
        row.delayCount += 1;
        if (delay <= 0) row.onTimeCount += 1;
      }
    }

    const scorecard = [...rows.values()]
      .map((row) => {
        const confirmed = row.acceptedQty + row.damagedQty + row.missingQty;
        const onTimePct = row.deliveredCount ? round1((row.onTimeCount / row.deliveredCount) * 100) : 0;
        const rejectionPct = confirmed > 0 ? round1(((row.damagedQty + row.missingQty) / confirmed) * 100) : 0;
        const deliveredRatePct = row.orders ? round1((row.deliveredOrders / row.orders) * 100) : 0;
        const score = Math.round(
          (row.deliveredCount ? onTimePct : deliveredRatePct) * 0.5 +
            (100 - rejectionPct) * 0.3 +
            deliveredRatePct * 0.2
        );
        return {
          supplierName: row.supplierName,
          orders: row.orders,
          orderValueETB: round2(row.orderValueETB),
          materialOrders: row.materialOrders,
          rentalOrders: row.rentalOrders,
          companyOrders: row.companyOrders,
          hasMaterial: row.materialOrders > 0 || row.deliveries > 0,
          hasRental: row.rentalOrders > 0,
          deliveries: row.deliveries,
          deliveredRatePct,
          onTimePct,
          rejectionPct,
          avgDelayDays: row.delayCount ? round1(row.delayTotal / row.delayCount) : null,
          score: Math.max(0, Math.min(100, score)),
        };
      })
      .sort((a, b) => b.score - a.score || b.orderValueETB - a.orderValueETB);

    return {
      filters: { from: filters.from.toISOString(), to: filters.to.toISOString(), projectId: filters.projectId, location: filters.location },
      suppliers: scorecard,
      generatedAt: new Date().toISOString(),
    };
  },

  async exportCsv(section, query = {}) {
    const stamp = new Date().toISOString().slice(0, 10);
    if (section === "materials") {
      const report = await this.getMaterialReport(query);
      const headers1 = ["Project", "Code", "Location", "PM", "Material requests", "Received ETB", "Issued ETB", "Used ETB", "Wasted ETB", "Waste %", "At site ETB"];
      const rows1 = report.byProject.map((r) => ({
        Project: r.projectName, Code: r.projectCode, Location: r.location, PM: r.projectManagerName || "",
        "Material requests": r.requests, "Received ETB": r.receivedETB, "Issued ETB": r.issuedETB,
        "Used ETB": r.usedETB, "Wasted ETB": r.wastedETB, "Waste %": r.wastePct, "At site ETB": r.atSiteETB,
      }));
      const headers2 = ["Material", "Code", "Category", "Unit", "Warehouse stock", "Unit cost ETB", "Cost source", "Stock value ETB", "Issued qty period", "Received qty period", "Wasted qty period", "Last movement", "Velocity"];
      const allVelocity = [...report.velocity.topIssued, ...report.velocity.deadStock, ...report.velocity.topWasted];
      const seen = new Set();
      const rows2 = [];
      for (const r of allVelocity) {
        if (seen.has(r.materialId)) continue;
        seen.add(r.materialId);
        rows2.push({
          Material: r.name, Code: r.code, Category: r.category, Unit: r.unit,
          "Warehouse stock": r.warehouseStock, "Unit cost ETB": r.unitCost, "Cost source": r.costSource,
          "Stock value ETB": r.stockValueETB, "Issued qty period": r.issuedQtyPeriod,
          "Received qty period": r.receivedQtyPeriod, "Wasted qty period": r.wastedQtyPeriod,
          "Last movement": r.lastMovementAt ? new Date(r.lastMovementAt).toISOString().slice(0, 10) : "",
          Velocity: r.velocityClass,
        });
      }
      const csv =
        `Procurement Materials Report,${stamp}\n` +
        `Warehouse valuation ETB,${report.kpis.valuationETB}\n\n` +
        toCsv(headers1, rows1) +
        "\n" +
        toCsv(headers2, rows2);
      return { filename: `procurement-materials-${stamp}.csv`, csv };
    }

    if (section === "equipment") {
      const report = await this.getEquipmentReport(query);
      const headers = ["Project", "Deployed now", "Dispatches in period", "Rental accrual ETB", "Company internal ETB", "Operating hours", "Fuel litres", "Maintenance reports"];
      const rows = report.byProject.map((r) => ({
        Project: r.projectName,
        "Deployed now": r.deployedNow,
        "Dispatches in period": r.dispatches,
        "Rental accrual ETB": r.rentedAccrualETB,
        "Company internal ETB": r.companyAccrualETB,
        "Operating hours": r.operatingHours,
        "Fuel litres": r.fuelLiters,
        "Maintenance reports": r.maintenanceReports,
      }));
      const headers2 = ["Supplier", "Accrued rental ETB", "Deployments"];
      const rows2 = report.accrual.bySupplier.map((r) => ({ Supplier: r.supplierName, "Accrued rental ETB": r.accruedETB, Deployments: r.deployments }));
      const headers3 = ["Category", "Rented ETB", "Company ETB"];
      const rows3 = report.accrual.byCategory.map((r) => ({ Category: r.category, "Rented ETB": r.rentedETB, "Company ETB": r.companyETB }));
      const csv =
        `Procurement Equipment Report,${stamp}\n` +
        `Fleet utilisation %,${report.kpis.utilizationPct}\nDaily rental burn ETB,${report.kpis.dailyRentalBurnETB}\n\n` +
        toCsv(headers, rows) +
        "\n" +
        toCsv(headers2, rows2) +
        "\n" +
        toCsv(headers3, rows3);
      return { filename: `procurement-equipment-${stamp}.csv`, csv };
    }

    if (section === "suppliers") {
      const report = await this.getSupplierScorecard(query);
      const headers = ["Supplier", "Orders", "Order value ETB", "Material orders", "Rental orders", "Delivered %", "On-time %", "Rejection %", "Avg delay days", "Score /100"];
      const rows = report.suppliers.map((s) => ({
        Supplier: s.supplierName, Orders: s.orders, "Order value ETB": s.orderValueETB,
        "Material orders": s.materialOrders, "Rental orders": s.rentalOrders,
        "Delivered %": s.deliveredRatePct, "On-time %": s.onTimePct, "Rejection %": s.rejectionPct,
        "Avg delay days": s.avgDelayDays ?? "", "Score /100": s.score,
      }));
      return { filename: `procurement-suppliers-${stamp}.csv`, csv: toCsv(headers, rows) };
    }

    fail(400, "Export section must be materials, equipment or suppliers");
  },
};
