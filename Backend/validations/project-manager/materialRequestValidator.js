import { badRequest } from "../../services/shared/httpError.js";

/**
 * Shape-only validation shared by approve / partial-approve / request-changes / reject.
 * Business rules (notes required, status allowed...) live in the service.
 */
export const validateMaterialRequestDecision = (req, _res, next) => {
  const { requestId } = req.params;
  if (typeof requestId !== "string" || !requestId.trim()) {
    throw badRequest("Valid requestId parameter is required");
  }

  const items = req.body?.approvedItems ?? req.body?.items;
  if (Array.isArray(items)) {
    for (const it of items) {
      if (it.approvedQuantity !== undefined) {
        const qty = Number(it.approvedQuantity);
        if (!Number.isFinite(qty) || qty < 0) throw badRequest("Approved quantity must be a non-negative number.");
      }
    }
  }

  next();
};