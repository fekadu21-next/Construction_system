import prisma from "../../config/prisma.js";
import { pmMaterialManagementRepository as repo } from "../../repositories/project-manager/materialManagementRepository.js";
import { materialStockService } from "../materialStockService.js";
import { notificationService } from "../notificationService.js";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toNumber = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return round2(parsed);
};

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const DECIDABLE_STATUSES = ["PENDING", "PARTIALLY_APPROVED", "CHANGES_REQUESTED"];

const normalizeProjectFilter = (value) => {
  const raw = String(value || "").trim();
  if (!raw || raw.toUpperCase() === "ALL") return "";
  return raw;
};

const normalizeActivityFilter = (value) => String(value || "").trim();

const mapRequest = (request) => ({
  id: request.id,
  requestNumber: request.requestNumber,
  projectId: request.projectId || null,
  projectName: request.projectName || null,
  projectCode: request.projectCode || null,
  activityId: request.activityId || null,
  activityTitle: request.activityTitle || null,
  status: request.status,
  urgency: request.urgency,
  justification: request.justification,
  reviewNotes: request.reviewNotes,
  rejectionReason: request.rejectionReason,
  requiredDate: request.requiredDate || null,
  requestedByName: request.requestedByName,
  createdAt: request.createdAt,
  items: (request.items || []).map((item) => ({
    id: item.id,
    itemName: item.itemName,
    quantity: toNumber(item.quantity),
    unit: item.unit,
    approvedQuantity: item.approvedQuantity === null ? null : toNumber(item.approvedQuantity),
    materialId: item.materialId || null,
  })),
});

export const pmMaterialManagementService = {
  async loadProjectSnapshot(project, { tab = "", historyLimit = 80 } = {}) {
    const projectMeta = {
      projectId: project.id,
      projectName: project.projectName || "Project",
      projectCode: project.projectCode || "",
      currency: project.currency || "ETB",
    };

    const activeTab = String(tab || "").trim().toLowerCase();
    const safeHistoryLimit = Math.min(Math.max(Number(historyLimit) || 80, 10), 200);
    const needAllocations = !activeTab || activeTab === "planning" || activeTab === "allocate";
    const needHistory = !activeTab || activeTab === "stock";
    const needDeliveries = !activeTab || activeTab === "stock" || activeTab === "requests";

    const [planRows, allocationRows, stock, history, requests, deliveryRows] = await Promise.all([
      repo.findPlanItems(project.id),
      needAllocations ? repo.findAllocations(project.id) : Promise.resolve([]),
      materialStockService.getProjectStock(project.id),
      needHistory ? materialStockService.getProjectHistory(project.id, { limit: safeHistoryLimit }) : Promise.resolve([]),
      repo.findPendingProjectRequests(project.id),
      !needDeliveries ? Promise.resolve([]) :
      prisma.$queryRaw`
        SELECT d.id,
               d."deliveryNumber",
               d."materialId",
               COALESCE(m.name, d."materialName") AS "materialName",
               COALESCE(m.code, '') AS "materialCode",
               d.unit,
               d."supplierName",
               d."orderedQuantity",
               d."receivedQuantity",
               d."acceptedQuantity",
               COALESCE(d."damagedQuantity", 0) AS "damagedQuantity",
               COALESCE(d."missingQuantity", 0) AS "missingQuantity",
               d."receivedCondition",
               d."deliveryStatus",
               d."inspectionStatus",
               d."inspectionNotes",
               d."discrepancyReason",
               d."receivedByName",
               d."actualDeliveryDate",
               d."expectedDeliveryDate",
               d."purchaseOrderId",
               po."orderNumber" AS "poNumber",
               COALESCE(poi."unitPrice", m."unitPrice", 0) AS "unitPrice"
        FROM material_deliveries d
        LEFT JOIN materials m ON m.id = d."materialId"
        LEFT JOIN purchase_orders po ON po.id = d."purchaseOrderId"
        LEFT JOIN LATERAL (
          SELECT COALESCE(NULLIF(pol."unitRateETB", 0), NULLIF(mri."estimatedUnitCost", 0))::float AS "unitPrice"
          FROM purchase_order_lines pol
          LEFT JOIN material_request_items mri ON mri.id = pol."materialRequestItemId"
          WHERE pol."purchaseOrderId" = d."purchaseOrderId"
            AND (
              (d."materialId" IS NOT NULL AND mri."materialId" = d."materialId")
              OR LOWER(TRIM(pol."itemName")) = LOWER(TRIM(COALESCE(d."materialName", m.name, '')))
            )
          ORDER BY CASE WHEN mri."materialId" = d."materialId" THEN 0 ELSE 1 END
          LIMIT 1
        ) poi ON true
        WHERE d."projectId" = ${project.id}
        ORDER BY d."expectedDeliveryDate" DESC
      `.catch(() => []),
    ]);

    const deliveries = deliveryRows.map((d) => {
      const ordered = toNumber(d.orderedQuantity);
      const unitPrice = toNumber(d.unitPrice);
      return {
        ...projectMeta,
        ...d,
        orderedQuantity: ordered,
        receivedQuantity: toNumber(d.receivedQuantity),
        acceptedQuantity: toNumber(d.acceptedQuantity),
        damagedQuantity: toNumber(d.damagedQuantity),
        missingQuantity: toNumber(d.missingQuantity),
        unitPrice,
        deliveryCost: round2(ordered * unitPrice),
      };
    });

    const planning = planRows.map((row) => {
      const planned = toNumber(row.plannedQuantity);
      const allocated = toNumber(row.allocatedQuantity);
      const approved = toNumber(row.approvedAdditionalQuantity);
      return {
        ...projectMeta,
        id: row.id,
        materialId: row.materialId || null,
        materialName: row.catalogueName || row.name,
        materialCode: row.materialCode || "",
        unit: row.unit,
        plannedQuantity: planned,
        allocatedQuantity: allocated,
        approvedAdditionalQuantity: approved,
        estimatedUnitRate: toNumber(row.estimatedUnitRate),
        estimatedTotalCost: toNumber(row.estimatedTotalCost),
        unallocatedQuantity: round2(Math.max(0, planned - allocated - approved)),
        linked: Boolean(row.materialId),
        notes: row.notes,
        version: row.version,
        createdAt: row.createdAt,
      };
    });

    const allocations = allocationRows.map((row) => {
      const plannedQty = toNumber(row.plannedQuantity);
      const additionalQty = toNumber(row.approvedAdditionalQuantity);
      const totalApproved = round2(plannedQty + additionalQty);
      const used = toNumber(row.usedQuantity);
      return {
        ...projectMeta,
        id: row.id,
        activityId: row.activityId,
        activityTitle: row.activityTitle || "Activity",
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        plannedQuantity: plannedQty,
        approvedAdditionalQuantity: additionalQty,
        totalApproved,
        used,
        remaining: round2(Math.max(0, totalApproved - used)),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt || row.createdAt,
      };
    });

    const mappedStock = stock.map((row) => ({ ...projectMeta, ...row }));
    const mappedHistory = history.map((row) => ({ ...projectMeta, ...row }));
    const mappedRequests = requests.map((request) => mapRequest({ ...projectMeta, ...request }));

    return {
      project,
      projectMeta,
      planning,
      allocations,
      stock: mappedStock,
      history: mappedHistory,
      requests: mappedRequests,
      deliveries,
      raw: { planRows, stock },
    };
  },

  /**
   * One payload for the Manage Materials page: planning, history and stock.
   * Stock is read-only for the Project Manager.
   * Omitting projectId (or passing ALL) aggregates every managed project.
   */
  async getOverview(managerId, { projectId, activityId, tab, historyLimit } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");

    const projects = await repo.findManagedProjects(managerId);
    const requestedProjectId = normalizeProjectFilter(projectId);
    const requestedActivityId = normalizeActivityFilter(activityId);

    let targetProjects = projects;
    let project = null;
    if (requestedProjectId) {
      project = projects.find((item) => item.id === requestedProjectId) || null;
      if (!project) fail(403, "Project not found or not assigned to you");
      targetProjects = [project];
    }

    if (!targetProjects.length) {
      return {
        projects,
        project: null,
        summary: {
          planLines: 0,
          unlinkedLines: 0,
          activityAllocations: 0,
          pendingRequests: 0,
          stockLines: 0,
          deliveriesCount: 0,
          projectBudget: 0,
          plannedMaterialBudget: 0,
          totalReceivedValue: 0,
          lowStockCount: 0,
          actualExpenditure: 0,
          remainingBudget: 0,
          currency: "ETB",
        },
        planning: [],
        allocations: [],
        stock: [],
        history: [],
        requests: [],
        deliveries: [],
      };
    }

    const snapshots = await Promise.all(
      targetProjects.map((item) => this.loadProjectSnapshot(item, { tab, historyLimit }))
    );
    const aggregate = !requestedProjectId;

    let planning = snapshots.flatMap((snap) => snap.planning);
    let allocations = snapshots.flatMap((snap) => snap.allocations);
    let stock = snapshots.flatMap((snap) => snap.stock);
    let history = snapshots.flatMap((snap) => snap.history);
    let requests = snapshots.flatMap((snap) => snap.requests);
    let deliveries = snapshots.flatMap((snap) => snap.deliveries);

    if (requestedActivityId) {
      const activityAllocations = allocations.filter((row) => row.activityId === requestedActivityId);
      const materialKeys = new Set(
        activityAllocations.map((row) => `${row.projectId}::${row.materialId}`)
      );
      allocations = activityAllocations;
      planning = planning.filter((row) => materialKeys.has(`${row.projectId}::${row.materialId}`));
      stock = stock.filter((row) => materialKeys.has(`${row.projectId}::${row.materialId}`));
      history = history.filter(
        (row) =>
          row.activityId === requestedActivityId ||
          materialKeys.has(`${row.projectId}::${row.materialId}`)
      );
      requests = requests.filter((row) => row.activityId === requestedActivityId);
      deliveries = deliveries.filter((row) =>
        materialKeys.has(`${row.projectId}::${row.materialId}`)
      );
    }

    const plannedMaterialBudget = aggregate
      ? round2(snapshots.reduce((sum, snap) => {
          const planTotal = round2(
            snap.raw.planRows.reduce((acc, row) => acc + toNumber(row.estimatedTotalCost), 0)
          );
          return sum + (planTotal || (snap.project.budget == null ? 0 : toNumber(snap.project.budget)));
        }, 0))
      : round2(
          snapshots[0].raw.planRows.reduce((acc, row) => acc + toNumber(row.estimatedTotalCost), 0)
        ) ||
        (project.budget === null || project.budget === undefined ? 0 : toNumber(project.budget));

    const totalReceivedValue = round2(stock.reduce((sum, row) => sum + toNumber(row.receivedCost), 0));
    const lowStockCount = stock.filter(
      (row) => row.stockStatus === "Low stock" || row.stockStatus === "Out of stock"
    ).length;
    const actualExpenditure = round2(stock.reduce((sum, row) => sum + toNumber(row.usageCost), 0));
    const projectBudget = aggregate
      ? round2(snapshots.reduce((sum, snap) => sum + toNumber(snap.project.budget), 0))
      : project.budget === null || project.budget === undefined
        ? null
        : toNumber(project.budget);

    const currency =
      (project && project.currency) || projects[0]?.currency || "ETB";

    return {
      projects,
      project: aggregate ? null : project,
      summary: {
        planLines: planning.length,
        unlinkedLines: planning.filter((line) => !line.linked).length,
        activityAllocations: allocations.length,
        pendingRequests: requests.length,
        stockLines: stock.length,
        deliveriesCount: deliveries.length,
        projectBudget,
        plannedMaterialBudget,
        totalReceivedValue,
        lowStockCount,
        actualExpenditure,
        remainingBudget: round2(plannedMaterialBudget - actualExpenditure),
        currency,
      },
      planning,
      allocations,
      stock,
      history,
      requests,
      deliveries,
    };
  },

  async listProjectRequests(managerId, projectId, activityId) {
    const requestedProjectId = normalizeProjectFilter(projectId);
    const requestedActivityId = normalizeActivityFilter(activityId);
    const projects = await repo.findManagedProjects(managerId);

    let targetProjects = projects;
    if (requestedProjectId) {
      const project = projects.find((item) => item.id === requestedProjectId) || null;
      if (!project) fail(403, "Project not found or not assigned to you");
      targetProjects = [project];
    }

    const results = await Promise.all(
      targetProjects.map(async (project) => {
        const rows = await repo.findProjectRequests(project.id);
        return rows.map((request) =>
          mapRequest({
            projectId: project.id,
            projectName: project.projectName,
            projectCode: project.projectCode,
            ...request,
          })
        );
      })
    );

    let requests = results.flat();
    if (requestedActivityId) {
      requests = requests.filter((request) => request.activityId === requestedActivityId);
    }
    return requests;
  },

  async listCatalogue() {
    return materialStockService.listCatalogue();
  },

  async getPlanOptions(managerId, projectId) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.findPlanItems(project.id);
    return rows
      .filter((row) => row.materialId && row.status === "ACTIVE")
      .map((row) => {
        const planned = toNumber(row.plannedQuantity);
        const allocated = toNumber(row.allocatedQuantity);
        const approved = toNumber(row.approvedAdditionalQuantity);
        return {
          planItemId: row.id,
          materialId: row.materialId,
          materialName: row.catalogueName || row.name,
          unit: row.unit,
          plannedQuantity: planned,
          availableToAllocate: round2(Math.max(0, planned - allocated - approved)),
        };
      });
  },

  async createPlanItem(managerId, { projectId, materialId, materialName, unit, plannedQuantity, notes, estimatedUnitRate, estimatedTotalCost }) {
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const quantity = toNumber(plannedQuantity);
    if (quantity <= 0) fail(400, "Planned quantity must be greater than zero");

    const name = materialName ? materialName.trim() : "";
    const materialUnit = unit ? unit.trim() : "";

    let material;
    if (materialId) {
      material = await repo.findMaterial(materialId);
      if (!material) fail(404, "Material not found in the catalogue");
    } else {
      if (name.length < 2) fail(400, "Enter a material name with at least 2 characters");
      if (!materialUnit) fail(400, "Enter the unit for this material");

      material = await repo.findMaterialByNameUnit(name, materialUnit);
      if (!material) {
        material = await repo.createMaterial({ name, unit: materialUnit, createdById: managerId });
      }
    }

    const existing = await repo.findActivePlanItemByMaterial(project.id, material.id);
    if (existing) fail(400, "This material is already in the project plan. Revise the existing line instead.");

    const item = await repo.insertPlanItem({
      projectId: project.id,
      materialId: material.id,
      name: material.name,
      unit: material.unit,
      plannedQuantity: quantity,
      notes: notes ? notes.trim() : null,
      createdById: managerId,
      estimatedUnitRate: estimatedUnitRate === undefined || estimatedUnitRate === null ? 0 : toNumber(estimatedUnitRate),
      estimatedTotalCost:
        estimatedTotalCost === undefined || estimatedTotalCost === null
          ? round2(quantity * toNumber(estimatedUnitRate))
          : toNumber(estimatedTotalCost),
    });

    return { ...item, materialName: material.name, materialCode: material.code };
  },

  async updatePlanItem(managerId, planItemId, { plannedQuantity, materialId, notes, reason, estimatedUnitRate, estimatedTotalCost }) {
    const item = await repo.findPlanItem(planItemId);
    if (!item) fail(404, "Plan line not found");
    if (item.status !== "ACTIVE") fail(400, "Archived plan lines cannot be edited");

    const project = await repo.findManagedProject(managerId, item.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    const totals = item.materialId
      ? await repo.sumAllocatedForMaterial(item.projectId, item.materialId)
      : { allocated: 0, approved: 0 };
    const committed = round2(toNumber(totals.allocated) + toNumber(totals.approved));

    const fields = {};
    let revisionEntry = null;

    if (materialId && materialId !== item.materialId) {
      if (item.materialId) fail(400, "This plan line is already linked to a catalogue material");
      if (committed > 0) fail(400, "Unlink or finish existing activity allocations before changing the material");

      const material = await repo.findMaterial(materialId);
      if (!material) fail(404, "Material not found in the catalogue");
      const duplicate = await repo.findActivePlanItemByMaterial(item.projectId, material.id);
      if (duplicate && duplicate.id !== item.id) {
        fail(400, "This material is already in the project plan");
      }
      fields.materialId = material.id;
      fields.name = material.name;
      fields.unit = material.unit;
      revisionEntry = {
        previousMaterialId: item.materialId || null,
        materialId: material.id,
        reason: reason || "Linked plan line to catalogue material",
        at: new Date().toISOString(),
        by: managerId,
      };
    }

if (plannedQuantity !== undefined && plannedQuantity !== null && plannedQuantity !== "") {
      const quantity = toNumber(plannedQuantity);
      if (quantity <= 0) fail(400, "Planned quantity must be greater than zero");
      if (quantity < committed) {
        fail(400, `Planned quantity cannot be below ${committed} ${item.unit}, which is already allocated or approved`);
      }
      if (quantity !== toNumber(item.plannedQuantity)) {
        revisionEntry = {
          previousQuantity: toNumber(item.plannedQuantity),
          plannedQuantity: quantity,
          reason: reason || "Plan quantity revised",
          at: new Date().toISOString(),
          by: managerId,
        };
        fields.plannedQuantity = quantity;
      }
    }

    if (estimatedUnitRate !== undefined || estimatedTotalCost !== undefined) {
      const quantity = toNumber(item.plannedQuantity);
      const unitRate =
        estimatedUnitRate === undefined || estimatedUnitRate === null
          ? toNumber(item.estimatedUnitRate)
          : toNumber(estimatedUnitRate);
      const totalCost =
        estimatedTotalCost === undefined || estimatedTotalCost === null
          ? round2(quantity * unitRate)
          : toNumber(estimatedTotalCost);
      fields.estimatedUnitRate = unitRate;
      fields.estimatedTotalCost = totalCost;
    }

    if (notes !== undefined) fields.notes = notes ? notes.trim() : null;

    if (!revisionEntry && Object.keys(fields).length === 0) fail(400, "Nothing to update");

    return repo.updatePlanItem(item.id, { ...fields, revisionEntry });
  },

  async archivePlanItem(managerId, planItemId) {
    const item = await repo.findPlanItem(planItemId);
    if (!item) fail(404, "Plan line not found");

    const project = await repo.findManagedProject(managerId, item.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    if (item.materialId) {
      const totals = await repo.sumAllocatedForMaterial(item.projectId, item.materialId);
      const committed = round2(toNumber(totals.allocated) + toNumber(totals.approved));
      if (committed > 0) fail(400, "Cannot remove a plan line that already has activity allocations");
    }

    await repo.archivePlanItem(item.id);
    return { id: item.id, archived: true };
  },

  async getActivityMaterials(managerId, activityId) {
    const activity = await repo.findActivity(activityId);
    if (!activity) fail(404, "Activity not found");

    const project = await repo.findManagedProject(managerId, activity.projectId);
    if (!project) fail(403, "Activity does not belong to your project");

    const [allocations, usage, planRows, requests] = await Promise.all([
      repo.allocationsForActivity(activityId),
      materialStockService.getActivityUsageTotals(activityId),
      repo.findPlanItems(activity.projectId),
      repo.findActivityRequests(activityId),
    ]);

    const materials = allocations.map((row) => {
      const consumption = usage[row.materialId] || { used: 0, wasted: 0, returned: 0 };
      const planned = toNumber(row.plannedQuantity);
      const approved = toNumber(row.approvedAdditionalQuantity);
      return {
        allocationId: row.id,
        activityId,
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        plannedQuantity: planned,
        approvedAdditionalQuantity: approved,
        totalApproved: round2(planned + approved),
        used: toNumber(consumption.used),
        wasted: toNumber(consumption.wasted),
        returned: toNumber(consumption.returned),
        remaining: round2(Math.max(0, planned + approved - consumption.used - consumption.wasted)),
      };
    });

    const allocatedMaterialIds = new Set(allocations.map((row) => row.materialId));
    const planOptions = planRows
      .filter((row) => row.materialId && row.status === "ACTIVE")
      .map((row) => {
        const planned = toNumber(row.plannedQuantity);
        const allocated = toNumber(row.allocatedQuantity);
        const approved = toNumber(row.approvedAdditionalQuantity);
        return {
          planItemId: row.id,
          materialId: row.materialId,
          materialName: row.catalogueName || row.name,
          unit: row.unit,
          plannedQuantity: planned,
          availableToAllocate: round2(Math.max(0, planned - allocated - approved)),
          alreadyAllocatedHere: allocatedMaterialIds.has(row.materialId),
        };
      });

    return {
      activity: { id: activity.id, title: activity.title, projectId: activity.projectId, projectName: project.projectName },
      materials,
      planOptions,
      requests: requests.map(mapRequest),
    };
  },

  async allocateMaterial(managerId, activityId, { materialId, quantity, notes }) {
    const activity = await repo.findActivity(activityId);
    if (!activity) fail(404, "Activity not found");

    const project = await repo.findManagedProject(managerId, activity.projectId);
    if (!project) fail(403, "Activity does not belong to your project");

    const planItem = await repo.findActivePlanItemByMaterial(activity.projectId, materialId);
    if (!planItem) fail(400, "Material is not in this project's approved material plan");

    const qty = toNumber(quantity);
    if (qty <= 0) fail(400, "Allocation quantity must be greater than zero");

    const totals = await repo.sumAllocatedForMaterial(activity.projectId, materialId);
    const committed = round2(toNumber(totals.allocated) + toNumber(totals.approved));
    const planned = toNumber(planItem.plannedQuantity);

    if (committed + qty > planned) {
      fail(
        400,
        `Allocation exceeds the planned quantity. Planned ${planned} ${planItem.unit}, already committed ${committed} ${planItem.unit}. Revise the plan first.`
      );
    }

    await repo.upsertAllocation({
      projectId: activity.projectId,
      activityId,
      materialId,
      plannedQuantity: qty,
      createdById: managerId,
    });

    await repo.createAuditLog({
      actorUserId: managerId,
      action: "MATERIAL_ALLOCATED",
      entityId: activityId,
      details: {
        projectId: activity.projectId,
        activityId,
        materialId,
        materialName: planItem.name,
        quantity: qty,
        unit: planItem.unit,
        notes: notes ? String(notes).trim() : null,
      },
    });

    return this.getActivityMaterials(managerId, activityId);
  },

  async updateAllocation(managerId, allocationId, { quantity } = {}) {
    const allocation = await repo.findAllocationById(allocationId);
    if (!allocation) fail(404, "Allocation not found");

    const project = await repo.findManagedProject(managerId, allocation.projectId);
    if (!project) fail(403, "Allocation does not belong to your project");

    const qty = toNumber(quantity);
    if (qty <= 0) fail(400, "Allocation quantity must be greater than zero. Use Release to remove unused allocation.");

    const used = await repo.countActivityConsumption(allocation.activityId, allocation.materialId);
    const additional = toNumber(allocation.approvedAdditionalQuantity);
    if (qty + additional < used) {
      fail(400, `Cannot reduce allocation below already used quantity (${used}).`);
    }

    const planItem = await repo.findActivePlanItemByMaterial(allocation.projectId, allocation.materialId);
    if (planItem) {
      const totals = await repo.sumAllocatedForMaterial(allocation.projectId, allocation.materialId);
      const otherCommitted = round2(
        toNumber(totals.allocated) + toNumber(totals.approved) - toNumber(allocation.plannedQuantity) - additional
      );
      if (otherCommitted + qty + additional > toNumber(planItem.plannedQuantity)) {
        fail(
          400,
          `Allocation exceeds the planned quantity (${toNumber(planItem.plannedQuantity)} ${planItem.unit}).`
        );
      }
    }

    await repo.updateAllocationQuantity(allocationId, qty);
    await repo.createAuditLog({
      actorUserId: managerId,
      action: "MATERIAL_ALLOCATION_UPDATED",
      entityId: allocationId,
      details: {
        projectId: allocation.projectId,
        activityId: allocation.activityId,
        materialId: allocation.materialId,
        previousQuantity: toNumber(allocation.plannedQuantity),
        newQuantity: qty,
      },
    });

    return this.getActivityMaterials(managerId, allocation.activityId);
  },

  async removeAllocation(managerId, allocationId) {
    const allocation = await repo.findAllocationById(allocationId);
    if (!allocation) fail(404, "Allocation not found");

    const project = await repo.findManagedProject(managerId, allocation.projectId);
    if (!project) fail(403, "Allocation does not belong to your project");

    const used = await repo.countActivityConsumption(allocation.activityId, allocation.materialId);
    if (used > 0) fail(400, "This material has already been recorded as used and cannot be removed");

    if (toNumber(allocation.approvedAdditionalQuantity) > 0) {
      fail(400, "Additional quantities were approved for this material; reverse the requests before removing it");
    }

    await repo.deleteAllocation(allocationId);
    return this.getActivityMaterials(managerId, allocation.activityId);
  },

  async decideRequest(managerId, requestId, { decision, reviewNotes, items } = {}) {
    if (!["APPROVED", "REJECTED"].includes(decision)) fail(400, "Decision must be APPROVED or REJECTED");

    const request = await repo.findRequest(requestId);
    if (!request) fail(404, "Material request not found");

    const project = await repo.findManagedProject(managerId, request.projectId);
    if (!project) fail(403, "Request does not belong to your project");

    if (!DECIDABLE_STATUSES.includes(request.status)) {
      fail(400, `Request is already ${request.status.toLowerCase().replace(/_/g, " ")}`);
    }

    if (decision === "REJECTED") {
      const notes = (reviewNotes || "").trim();
      await prisma.$transaction(async (tx) => {
        await repo.decideRequest(
          {
            requestId,
            decision,
            managerId,
            reviewNotes: notes || null,
            rejectionReason: notes || "Rejected by project manager",
            historyEntry: {
              decision: "REJECTED",
              notes: notes || null,
              at: new Date().toISOString(),
              by: managerId,
            },
          },
          tx
        );
        await repo.createAuditLog(
          {
            actorUserId: managerId,
            action: "MATERIAL_REQUEST_REJECTED",
            entityId: requestId,
            details: { requestNumber: request.requestNumber, projectId: request.projectId, notes: notes || null },
          },
          tx
        );
      });

      await this.notifyDecision(request, "REJECTED", notes);
      return mapRequest(await repo.findRequest(requestId));
    }

    if (!request.items.length) fail(400, "Request has no items to approve");

    const provided = new Map();
    for (const entry of items || []) {
      const key = entry.id || entry.itemId;
      if (key) provided.set(key, entry);
    }

    const approvals = request.items.map((item) => {
      const override = provided.get(item.id);
      const approvedQuantity = override ? toNumber(override.approvedQuantity) : toNumber(item.quantity);
      if (approvedQuantity < 0) fail(400, `Approved quantity for "${item.itemName}" cannot be negative`);
      if (approvedQuantity > toNumber(item.quantity)) {
        fail(400, `Approved quantity for "${item.itemName}" cannot exceed the requested ${toNumber(item.quantity)} ${item.unit}`);
      }
      return {
        item,
        approvedQuantity,
        materialId: override?.materialId || item.materialId || null,
      };
    });

    if (approvals.every((entry) => entry.approvedQuantity === 0)) {
      fail(400, "Approve at least one item, or reject the request");
    }

    const isPartial = approvals.some((entry) => entry.approvedQuantity < toNumber(entry.item.quantity));
    const finalStatus = isPartial ? "PARTIALLY_APPROVED" : "APPROVED";

    await prisma.$transaction(async (tx) => {
      for (const entry of approvals) {
        if (entry.approvedQuantity <= 0) continue;

        let materialId = entry.materialId;
        if (!materialId) {
          let material = await repo.findMaterialByNameUnit(entry.item.itemName, entry.item.unit, tx);
          if (!material) {
            material = await repo.createMaterial(
              { name: entry.item.itemName, unit: entry.item.unit, createdById: managerId },
              tx
            );
          }
          materialId = material.id;
          await repo.updateRequestItemMaterial(entry.item.id, materialId, tx);
        }

        let planItem = await repo.findActivePlanItemByMaterial(request.projectId, materialId, tx);
        if (!planItem) {
          planItem = await repo.insertPlanItem(
            {
              projectId: request.projectId,
              materialId,
              name: entry.item.itemName,
              unit: entry.item.unit,
              plannedQuantity: entry.approvedQuantity,
              notes: `Created from approved material request ${request.requestNumber}`,
              createdById: managerId,
            },
            tx
          );
        }

        if (request.activityId) {
          const totals = await repo.sumAllocatedForMaterial(request.projectId, materialId, tx);
          const committed = round2(toNumber(totals.allocated) + toNumber(totals.approved));
          if (committed + entry.approvedQuantity > toNumber(planItem.plannedQuantity)) {
            fail(
              400,
              `Approving ${entry.approvedQuantity} ${entry.item.unit} of "${entry.item.itemName}" exceeds the planned ${toNumber(planItem.plannedQuantity)} ${planItem.unit}. Revise the project plan first.`
            );
          }
        }

        await repo.updateRequestItemApproved(entry.item.id, entry.approvedQuantity, tx);

        if (request.activityId) {
          await repo.upsertAllocation(
            {
              projectId: request.projectId,
              activityId: request.activityId,
              materialId,
              plannedQuantity: 0,
              approvedAdditionalQuantity: entry.approvedQuantity,
              createdById: managerId,
            },
            tx
          );
        }
      }

      await repo.decideRequest(
        {
          requestId,
          decision: finalStatus,
          managerId,
          reviewNotes: (reviewNotes || "").trim() || null,
          rejectionReason: null,
          historyEntry: {
            decision: finalStatus,
            notes: (reviewNotes || "").trim() || null,
            items: approvals.map((entry) => ({
              itemId: entry.item.id,
              itemName: entry.item.itemName,
              requested: toNumber(entry.item.quantity),
              approved: entry.approvedQuantity,
            })),
            at: new Date().toISOString(),
            by: managerId,
          },
        },
        tx
      );

      await repo.createAuditLog(
        {
          actorUserId: managerId,
          action: "MATERIAL_REQUEST_APPROVED",
          entityId: requestId,
          details: {
            requestNumber: request.requestNumber,
            projectId: request.projectId,
            activityId: request.activityId,
            status: finalStatus,
            items: approvals.map((entry) => ({
              itemName: entry.item.itemName,
              requested: toNumber(entry.item.quantity),
              approved: entry.approvedQuantity,
            })),
          },
        },
        tx
      );
    });

    await this.notifyDecision(request, finalStatus, reviewNotes);

    try {
      const project = await prisma.project.findUnique({
        where: { id: request.projectId },
        select: { projectName: true, location: true },
      });
      await notificationService.createNotification({
        recipientRole: "PROCUREMENT_OFFICER",
        title: `Material request ready for procurement: ${request.requestNumber}`,
        message: `Project Manager ${finalStatus === "PARTIALLY_APPROVED" ? "partially approved" : "approved"} ${request.requestNumber} on ${project?.projectName || "a project"}: ${approvals
          .filter((entry) => entry.approvedQuantity > 0)
          .map((entry) => `${entry.approvedQuantity} ${entry.item.unit} ${entry.item.itemName}`)
          .join(", ")}. Issue from warehouse stock or raise a purchase order in Material & Equipment Requests.`,
        type: "INFO",
        category: "MATERIAL_REQUESTS",
        link: "/procurement/material-requests",
        projectId: request.projectId,
        location: project?.location || null,
        checkpoint: "newApprovedMaterialRequests",
      });
    } catch (error) {
      console.warn("Failed to notify Procurement of approved material request:", error.message);
    }

    return mapRequest(await repo.findRequest(requestId));
  },

  async notifyDecision(request, decision, notes) {
    try {
      let recipients = [];

      if (request.activityId) {
        recipients = await prisma.$queryRaw`
          SELECT DISTINCT "siteEngineerId" AS id
          FROM activity_assignees
          WHERE "activityId" = ${request.activityId} AND "isActive" = true
        `;
      } else {
        recipients = await prisma.$queryRaw`
          SELECT DISTINCT "siteEngineerId" AS id
          FROM project_site_engineers
          WHERE "projectId" = ${request.projectId}
        `;
      }

      const approved = decision !== "REJECTED";
      const title = `${approved ? "Material request approved" : "Material request rejected"}: ${request.requestNumber}`;
      const message = notes
        ? `Project Manager ${approved ? "approved" : "rejected"} ${request.requestNumber}. Note: ${notes}`
        : `Project Manager ${approved ? "approved" : "rejected"} ${request.requestNumber}.`;

      await Promise.all(
        recipients
          .filter((row) => row.id)
          .map((row) =>
            notificationService.createNotification({
              recipientUserId: row.id,
              recipientRole: "SITE_ENGINEER",
              title,
              message,
              type: approved ? "SUCCESS" : "WARNING",
              category: "MATERIAL_REQUESTS",
              link: "/site-engineer/material-tracking",
              projectId: request.projectId,
              checkpoint: approved ? "newApprovedMaterialRequests" : "materialRequestUpdates",
            })
          )
      );
    } catch (error) {
      console.warn("Material decision notification failed:", error.message);
    }
  },
};
