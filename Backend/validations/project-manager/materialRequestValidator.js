export const validateMaterialRequestDecision = (req, res, next) => {
  const { requestId } = req.params;
  if (!requestId || typeof requestId !== "string" || !requestId.trim()) {
    return res.status(400).json({
      success: false,
      message: "Valid requestId parameter is required",
    });
  }

  // If path is /reject, require non-empty rejection reason
  if (req.path.includes("reject")) {
    const { reviewNotes, rejectionReason, reason: bodyReason } = req.body || {};
    const reason = reviewNotes || rejectionReason || bodyReason;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required before rejecting a material request.",
      });
    }
  }

  next();
};
