const fail = (res, message) => res.status(400).json({ success: false, message });

const isValidDate = (value) =>
  value === undefined ||
  value === null ||
  value === "" ||
  !Number.isNaN(new Date(value).getTime());

const isValidPercent = (value) => {
  if (value === undefined || value === null || value === "") return true;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 && numeric <= 100;
};

export const validateClarificationRequest = (req, res, next) => {
  const body = req.body || {};
  const question = body.question || body.message;
  if (!question || !String(question).trim()) {
    return fail(res, "A clarification question is required.");
  }
  next();
};

export const validateBlockerReason = (req, res, next) => {
  if (!req.body?.reason || !String(req.body.reason).trim()) {
    return fail(res, "A blocker reason is required.");
  }
  next();
};

export const validateCreateWorkLog = (req, res, next) => {
  const body = req.body || {};
  const saveAsDraft =
    body.saveAsDraft === true || String(body.status || "").toUpperCase() === "DRAFT";
  if (!body.workDate) return fail(res, "Work date is required.");
  if (!isValidDate(body.workDate)) return fail(res, "Work date is invalid.");
  if (!saveAsDraft && (!body.description || !String(body.description).trim())) {
    return fail(res, "Work description is required.");
  }
  if (!isValidPercent(body.reportedPercent)) {
    return fail(res, "Overall activity progress must be between 0 and 100.");
  }
  if (body.quantityCompleted !== undefined && body.quantityCompleted !== null && body.quantityCompleted !== "") {
    const quantity = Number(body.quantityCompleted);
    if (!Number.isFinite(quantity) || quantity < 0) {
      return fail(res, "Quantity completed must be zero or a positive number.");
    }
  }
  if (body.workersCount !== undefined && body.workersCount !== null && body.workersCount !== "") {
    const workers = Number(body.workersCount);
    if (!Number.isFinite(workers) || workers < 0) {
      return fail(res, "workersCount must be zero or a positive number.");
    }
  }
  if (body.photoUrls !== undefined && !Array.isArray(body.photoUrls)) {
    return fail(res, "photoUrls must be an array of links.");
  }
  next();
};

export const validateUpdateWorkLog = (req, res, next) => {
  const body = req.body || {};
  const saveAsDraft =
    body.saveAsDraft === true || String(body.status || "").toUpperCase() === "DRAFT";
  if (body.description !== undefined && !saveAsDraft && !String(body.description).trim()) {
    return fail(res, "Work description cannot be empty.");
  }
  if (!isValidDate(body.workDate)) return fail(res, "Work date is invalid.");
  if (!isValidPercent(body.reportedPercent)) {
    return fail(res, "Overall activity progress must be between 0 and 100.");
  }
  if (body.quantityCompleted !== undefined && body.quantityCompleted !== null && body.quantityCompleted !== "") {
    const quantity = Number(body.quantityCompleted);
    if (!Number.isFinite(quantity) || quantity < 0) {
      return fail(res, "Quantity completed must be zero or a positive number.");
    }
  }
  if (body.photoUrls !== undefined && !Array.isArray(body.photoUrls)) {
    return fail(res, "photoUrls must be an array of links.");
  }
  next();
};

export const validatePeriodNote = (req, res, next) => {
  const body = req.body || {};
  const periodType = String(body.periodType || "").toUpperCase();
  if (!["WEEKLY", "MONTHLY"].includes(periodType)) {
    return fail(res, "periodType must be WEEKLY or MONTHLY.");
  }
  if (!body.projectId) return fail(res, "projectId is required.");
  if (!body.notes || !String(body.notes).trim()) return fail(res, "Notes are required.");
  next();
};
