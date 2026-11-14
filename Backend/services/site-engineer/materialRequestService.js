import { seMaterialRequestRepository, seNotificationRepository } from "../../repositories/site-engineer/index.js";
import { seProjectService } from "./projectService.js";

export const seMaterialRequestService = {
  /**
   * Get material requests submitted by this engineer
   */
  async getMaterialRequests(engineerId, query) {
    return seMaterialRequestRepository.findRequests(engineerId, query);
  },

  /**
   * Get single material request detail
   */
  async getMaterialRequestById(requestId, engineerId) {
    const request = await seMaterialRequestRepository.findById(requestId, engineerId);
    if (!request) {
      const error = new Error("Material request not found or you are not authorized to view it.");
      error.statusCode = 404;
      throw error;
    }
    return request;
  },

  /**
   * Submit new material requisition (Draft or Pending)
   */
  async submitMaterialRequest(engineerId, data) {
    const project = await seProjectService.getProjectDetails(data.projectId, engineerId);

    const isDraft = data.isDraft === true || data.status === "DRAFT";
    const status = isDraft ? "DRAFT" : "PENDING";

    // Prepare items array
    let items = [];
    let requestedMaterialsSummary = "";

    if (data.items && Array.isArray(data.items) && data.items.length > 0) {
      items = data.items.map((it) => ({
        itemName: (it.itemName || "").trim(),
        quantity: Number(it.quantity) || 1,
        unit: (it.unit || "PCS").trim(),
        category: it.category ? it.category.trim() : null,
        materialId: it.materialId || null,
        estimatedUnitCost: it.estimatedUnitCost ? Number(it.estimatedUnitCost) : null,
      }));
      requestedMaterialsSummary = items.map((it) => `${it.quantity} ${it.unit} ${it.itemName}`).join(", ");
    } else if (data.requestedMaterials || data.materialName) {
      const name = (data.materialName || data.requestedMaterials || "").trim();
      const qty = Number(data.quantity) || 1;
      const unit = (data.unit || "Lot").trim();
      requestedMaterialsSummary = `${qty} ${unit} ${name}`;
      items = [
        {
          itemName: name,
          quantity: qty,
          unit: unit,
          category: data.category ? data.category.trim() : null,
          materialId: data.materialId || null,
          estimatedUnitCost: data.estimatedUnitCost ? Number(data.estimatedUnitCost) : (data.totalEstimatedCost ? Number(data.totalEstimatedCost) : null),
        },
      ];
    }

    const totalEstimatedCost = items.reduce((acc, it) => {
      if (it.estimatedUnitCost && it.quantity) {
        return acc + it.estimatedUnitCost * it.quantity;
      }
      return acc;
    }, 0);

    const requestNumber = `MR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const initialHistory = [
      {
        action: isDraft ? "DRAFT" : "SUBMITTED",
        actorName: "Site Engineer",
        actorId: engineerId,
        timestamp: new Date().toISOString(),
        notes: isDraft ? "Saved as draft" : "Requisition submitted for Project Manager approval",
      },
    ];

    const payload = {
      requestNumber,
      projectId: data.projectId,
      requestedById: engineerId,
      requestedMaterials: requestedMaterialsSummary,
      totalEstimatedCost: totalEstimatedCost > 0 ? totalEstimatedCost : (data.totalEstimatedCost ? Number(data.totalEstimatedCost) : null),
      urgency: data.urgency || data.priority || "NORMAL",
      status,
      category: data.category || (items[0]?.category || null),
      requiredDate: data.requiredDate ? new Date(data.requiredDate) : null,
      activityId: data.activityId || data.relatedActivity || null,
      milestoneId: data.milestoneId || data.relatedMilestone || null,
      justification: data.justification || data.reason ? (data.justification || data.reason).trim() : null,
      deliveryLocation: data.deliveryLocation ? data.deliveryLocation.trim() : null,
      attachments: Array.isArray(data.attachments) ? data.attachments : [],
      approvalHistory: initialHistory,
    };

    const createdRequest = await seMaterialRequestRepository.create(payload, items);

    // Notify PM if submitted (not draft) and PM assigned
    if (!isDraft && project.projectManagerId) {
      await seNotificationRepository.createNotification({
        recipientUserId: project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Material Request: ${requestNumber}`,
        message: `Site Engineer submitted requisition for '${requestedMaterialsSummary.slice(0, 50)}...' on ${project.projectName}.`,
        type: "WARNING",
        category: "MATERIAL_REQUESTS",
        link: "/project-manager/material-requests",
        isRead: false,
      }).catch((err) => console.warn("Failed to create PM notification for material request:", err.message));
    }

    return createdRequest;
  },

  /**
   * Update existing material requisition
   */
  async updateMaterialRequest(requestId, engineerId, data) {
    const existing = await seMaterialRequestRepository.findById(requestId, engineerId);
    if (!existing) {
      const error = new Error("Material request not found or you are not authorized to edit it.");
      error.statusCode = 404;
      throw error;
    }

    const editableStatuses = ["DRAFT", "PENDING", "CHANGES_REQUESTED"];
    if (!editableStatuses.includes(existing.status)) {
      const error = new Error(`Cannot edit request with status ${existing.status}. Only DRAFT, PENDING, or CHANGES_REQUESTED can be updated.`);
      error.statusCode = 400;
      throw error;
    }

    const isDraft = data.isDraft === true || data.status === "DRAFT";
    const newStatus = isDraft ? "DRAFT" : "PENDING";

    let items = [];
    let requestedMaterialsSummary = existing.requestedMaterials;

    if (data.items && Array.isArray(data.items) && data.items.length > 0) {
      items = data.items.map((it) => ({
        itemName: (it.itemName || "").trim(),
        quantity: Number(it.quantity) || 1,
        unit: (it.unit || "PCS").trim(),
        category: it.category ? it.category.trim() : null,
        materialId: it.materialId || null,
        estimatedUnitCost: it.estimatedUnitCost ? Number(it.estimatedUnitCost) : null,
      }));
      requestedMaterialsSummary = items.map((it) => `${it.quantity} ${it.unit} ${it.itemName}`).join(", ");
    } else if (data.materialName) {
      const name = data.materialName.trim();
      const qty = Number(data.quantity) || 1;
      const unit = (data.unit || "Lot").trim();
      requestedMaterialsSummary = `${qty} ${unit} ${name}`;
      items = [
        {
          itemName: name,
          quantity: qty,
          unit: unit,
          category: data.category ? data.category.trim() : null,
          materialId: data.materialId || null,
          estimatedUnitCost: data.estimatedUnitCost ? Number(data.estimatedUnitCost) : null,
        },
      ];
    }

    const totalEstimatedCost = items.length > 0
      ? items.reduce((acc, it) => (it.estimatedUnitCost && it.quantity ? acc + it.estimatedUnitCost * it.quantity : acc), 0)
      : existing.totalEstimatedCost;

    const prevHistory = Array.isArray(existing.approvalHistory) ? existing.approvalHistory : [];
    const historyEntry = {
      action: isDraft ? "DRAFT_UPDATED" : "RESUBMITTED",
      actorName: "Site Engineer",
      actorId: engineerId,
      timestamp: new Date().toISOString(),
      notes: isDraft ? "Draft updated by Site Engineer" : "Requisition updated and resubmitted for PM review",
    };

    const updatePayload = {
      status: newStatus,
      requestedMaterials: requestedMaterialsSummary,
      totalEstimatedCost: totalEstimatedCost > 0 ? totalEstimatedCost : existing.totalEstimatedCost,
      urgency: data.urgency || data.priority || existing.urgency,
      category: data.category !== undefined ? data.category : existing.category,
      requiredDate: data.requiredDate ? new Date(data.requiredDate) : existing.requiredDate,
      activityId: data.activityId !== undefined ? data.activityId : existing.activityId,
      milestoneId: data.milestoneId !== undefined ? data.milestoneId : existing.milestoneId,
      justification: data.justification || data.reason !== undefined ? (data.justification || data.reason) : existing.justification,
      deliveryLocation: data.deliveryLocation !== undefined ? data.deliveryLocation : existing.deliveryLocation,
      attachments: data.attachments || existing.attachments,
      approvalHistory: [...prevHistory, historyEntry],
    };

    const updated = await seMaterialRequestRepository.update(requestId, updatePayload, items);

    // If resubmitted from CHANGES_REQUESTED or DRAFT, notify PM
    if (newStatus === "PENDING" && existing.project?.projectManagerId) {
      await seNotificationRepository.createNotification({
        recipientUserId: existing.project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Material Request Updated: ${existing.requestNumber}`,
        message: `Site Engineer updated and resubmitted requisition for ${existing.project.projectName}.`,
        type: "INFO",
        category: "MATERIAL_REQUESTS",
        link: "/project-manager/material-requests",
        isRead: false,
      }).catch((err) => console.warn("Failed to notify PM on material request resubmit:", err.message));
    }

    return updated;
  },

  /**
   * Cancel material requisition
   */
  async cancelMaterialRequest(requestId, engineerId, data = {}) {
    const existing = await seMaterialRequestRepository.findById(requestId, engineerId);
    if (!existing) {
      const error = new Error("Material request not found or you are not authorized to cancel it.");
      error.statusCode = 404;
      throw error;
    }

    const cancellableStatuses = ["DRAFT", "PENDING", "CHANGES_REQUESTED"];
    if (!cancellableStatuses.includes(existing.status)) {
      const error = new Error(`Cannot cancel request with status ${existing.status}. Only DRAFT, PENDING, or CHANGES_REQUESTED requests can be cancelled.`);
      error.statusCode = 400;
      throw error;
    }

    return seMaterialRequestRepository.cancel(requestId, engineerId, data.reason || "Cancelled by Site Engineer");
  },
};
