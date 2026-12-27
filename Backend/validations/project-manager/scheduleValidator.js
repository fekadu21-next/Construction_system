const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

const fail = (res, message) =>
  res.status(400).json({ success: false, message });

const isValidDate = (value) =>
  value === undefined ||
  value === null ||
  value === "" ||
  !Number.isNaN(new Date(value).getTime());

export const validateCreateMilestone = (req, res, next) => {
  const { projectId, milestoneName, dueDate, plannedStartDate } = req.body || {};
  if (!projectId) return fail(res, "projectId is required.");
  if (!milestoneName || !String(milestoneName).trim()) return fail(res, "Milestone name is required.");
  if (!dueDate) return fail(res, "Target completion date is required.");
  if (!isValidDate(dueDate) || !isValidDate(plannedStartDate)) {
    return fail(res, "Milestone dates must be valid.");
  }
  next();
};

export const validateMilestoneUpdate = (req, res, next) => {
  const { milestoneName, dueDate, plannedStartDate } = req.body || {};
  if (milestoneName !== undefined && !String(milestoneName).trim()) {
    return fail(res, "Milestone name cannot be empty.");
  }
  if (!isValidDate(dueDate) || !isValidDate(plannedStartDate)) {
    return fail(res, "Milestone dates must be valid.");
  }
  next();
};

export const validateCreateActivity = (req, res, next) => {
  const body = req.body || {};
  const saveAsDraft = Boolean(body.saveAsDraft);

  if (!body.projectId) return fail(res, "projectId is required.");
  if (!body.milestoneId) return fail(res, "Every activity must belong to a milestone.");
  if (!body.title || !String(body.title).trim()) return fail(res, "Activity title is required.");
  if (body.priority !== undefined && !PRIORITIES.includes(String(body.priority).toUpperCase())) {
    return fail(res, "Invalid activity priority.");
  }

  const isMeasurable = body.isMeasurable !== false;
  if (isMeasurable) {
    const qty = Number(body.plannedQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return fail(res, "Planned quantity must be greater than zero for measurable activities.");
    }
    if (!body.quantityUnit || !String(body.quantityUnit).trim()) {
      return fail(res, "Quantity unit is required for measurable activities.");
    }
  }

  if (!isValidDate(body.plannedStartDate) || !isValidDate(body.plannedEndDate)) {
    return fail(res, "Activity dates must be valid.");
  }

  if (body.assigneeIds !== undefined && !Array.isArray(body.assigneeIds)) {
    return fail(res, "assigneeIds must be an array.");
  }
  if (!saveAsDraft) {
    if (!Array.isArray(body.assigneeIds) || body.assigneeIds.length === 0) {
      return fail(res, "Assign at least one Site Engineer.");
    }
    if (!body.leadAssigneeId) return fail(res, "A Lead Site Engineer is required.");
  }
  if (body.dependencyIds !== undefined && !Array.isArray(body.dependencyIds)) {
    return fail(res, "dependencyIds must be an array.");
  }
  if (body.materialAllocations !== undefined && !Array.isArray(body.materialAllocations)) {
    return fail(res, "materialAllocations must be an array.");
  }
  if (body.equipmentAllocations !== undefined && !Array.isArray(body.equipmentAllocations)) {
    return fail(res, "equipmentAllocations must be an array.");
  }
  if (body.workforceAllocations !== undefined && !Array.isArray(body.workforceAllocations)) {
    return fail(res, "workforceAllocations must be an array.");
  }

  next();
};

export const validateUpdateActivity = (req, res, next) => {
  const body = req.body || {};
  if (body.title !== undefined && !String(body.title).trim()) {
    return fail(res, "Activity title cannot be empty.");
  }
  if (body.priority !== undefined && !PRIORITIES.includes(String(body.priority).toUpperCase())) {
    return fail(res, "Invalid activity priority.");
  }
  if (body.assigneeIds !== undefined && !Array.isArray(body.assigneeIds)) {
    return fail(res, "assigneeIds must be an array.");
  }
  if (body.dependencyIds !== undefined && !Array.isArray(body.dependencyIds)) {
    return fail(res, "dependencyIds must be an array.");
  }
  if (!isValidDate(body.plannedStartDate) || !isValidDate(body.plannedEndDate)) {
    return fail(res, "Activity dates must be valid.");
  }
  next();
};

export const validateCancelActivity = (req, res, next) => {
  if (!req.body?.reason || !String(req.body.reason).trim()) {
    return fail(res, "A cancellation reason is required.");
  }
  next();
};

export const validateWorkLogReview = (req, res, next) => {
  const { decision, reviewNotes } = req.body || {};
  if (!["APPROVED", "RETURNED"].includes(String(decision || "").toUpperCase())) {
    return fail(res, "decision must be APPROVED or RETURNED.");
  }
  if (String(decision).toUpperCase() === "RETURNED" && (!reviewNotes || !String(reviewNotes).trim())) {
    return fail(res, "Review notes are required when returning a work log.");
  }
  next();
};

export const validateClarificationResponse = (req, res, next) => {
  const { siteEngineerId, response } = req.body || {};
  if (!siteEngineerId) return fail(res, "siteEngineerId is required.");
  if (!response || !String(response).trim()) return fail(res, "A clarification response is required.");
  next();
};
