const fail = (res, message) => res.status(400).json({ success: false, message });

const isValidDate = (value) =>
  value !== undefined &&
  value !== null &&
  value !== "" &&
  !Number.isNaN(new Date(value).getTime());

const isValidPercent = (value) => {
  if (value === undefined || value === null || value === "") return true;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 && numeric <= 100;
};

export const validateCreateProgressReport = (req, res, next) => {
  const body = req.body || {};
  const reportType = String(body.reportType || body.periodType || "").toUpperCase();

  if (!body.projectId || typeof body.projectId !== "string" || !body.projectId.trim()) {
    return fail(res, "Project is required.");
  }
  if (!["WEEKLY", "MONTHLY"].includes(reportType)) {
    return fail(res, "reportType must be WEEKLY or MONTHLY.");
  }
  const referenceDate = body.periodStart || body.date;
  if (!referenceDate) return fail(res, "Reporting period date is required.");
  if (!isValidDate(referenceDate)) return fail(res, "Reporting period date is invalid.");

  if (!isValidPercent(body.reportedProgress)) {
    return fail(res, "Progress percentage must be between 0 and 100.");
  }
  if (body.workCompleted !== undefined && typeof body.workCompleted !== "string") {
    return fail(res, "workCompleted must be text.");
  }
  if (body.issuesOrDelays !== undefined && body.issuesOrDelays !== null && typeof body.issuesOrDelays !== "string") {
    return fail(res, "issuesOrDelays must be text.");
  }
  if (body.nextPeriodPlans !== undefined && body.nextPeriodPlans !== null && typeof body.nextPeriodPlans !== "string") {
    return fail(res, "nextPeriodPlans must be text.");
  }
  if (body.attachmentUrls !== undefined && !Array.isArray(body.attachmentUrls)) {
    return fail(res, "attachmentUrls must be an array of links.");
  }
  next();
};

export const validateUpdateProgressReport = (req, res, next) => {
  const body = req.body || {};
  if (body.projectId !== undefined && (typeof body.projectId !== "string" || !body.projectId.trim())) {
    return fail(res, "Project is required.");
  }
  if (body.reportType !== undefined && !["WEEKLY", "MONTHLY"].includes(String(body.reportType).toUpperCase())) {
    return fail(res, "reportType must be WEEKLY or MONTHLY.");
  }
  if (body.periodStart !== undefined && body.periodStart !== null && body.periodStart !== "" && !isValidDate(body.periodStart)) {
    return fail(res, "Reporting period date is invalid.");
  }
  if (!isValidPercent(body.reportedProgress)) {
    return fail(res, "Progress percentage must be between 0 and 100.");
  }
  if (body.attachmentUrls !== undefined && !Array.isArray(body.attachmentUrls)) {
    return fail(res, "attachmentUrls must be an array of links.");
  }
  next();
};
