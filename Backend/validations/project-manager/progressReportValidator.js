const fail = (res, message) => res.status(400).json({ success: false, message });

export const validateProgressReportReview = (req, res, next) => {
  const { reportId } = req.params;
  if (!reportId || typeof reportId !== "string" || !reportId.trim()) {
    return fail(res, "Valid reportId parameter is required.");
  }

  const body = req.body || {};
  const rawDecision = body.decision || body.status || body.reviewStatus;
  const decision = String(rawDecision || "").toUpperCase();
  if (!["APPROVED", "RETURNED", "REVIEWED", "FLAGGED"].includes(decision)) {
    return fail(res, "decision must be APPROVED or RETURNED.");
  }

  const notes = body.reviewerNotes ?? body.reviewNotes ?? body.correctionReason ?? body.reason;
  if (notes !== undefined && typeof notes !== "string") {
    return fail(res, "Review notes must be a string.");
  }
  if (["RETURNED", "FLAGGED"].includes(decision) && (!notes || !String(notes).trim())) {
    return fail(res, "A correction reason is required when returning a report.");
  }
  next();
};
