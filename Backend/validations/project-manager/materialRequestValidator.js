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
    const { reviewNotes, rejectionReason, reason: bodyReason, notes } = req.body || {};
    const reason = reviewNotes || rejectionReason || bodyReason || notes;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required before rejecting a material request.",
      });
    }
  }

  // If path is /request-changes, require non-empty review notes / comments
  if (req.path.includes("request-changes")) {
    const { reviewNotes, notes, reason } = req.body || {};
    const comment = reviewNotes || notes || reason;
    if (!comment || !comment.trim()) {
      return res.status(400).json({
        success: false,
        message: "Comments are required when requesting changes on a material request.",
      });
    }
  }

  // If path is /partial-approve, check items if provided
  if (req.path.includes("partial-approve")) {
    const { approvedItems, items } = req.body || {};
    const targetItems = approvedItems || items;
    if (targetItems && Array.isArray(targetItems)) {
      for (const it of targetItems) {
        if (it.approvedQuantity !== undefined && Number(it.approvedQuantity) < 0) {
          return res.status(400).json({
            success: false,
            message: "Approved quantity cannot be negative.",
          });
        }
      }
    }
  }

  next();
};
