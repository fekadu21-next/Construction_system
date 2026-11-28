import { badRequest } from "../../services/shared/httpError.js";
import { MR_URGENCY } from "../../services/shared/materialRequests/constants.js";

const isBlank = (v) => typeof v !== "string" || !v.trim();

function assertUrgency({ urgency, priority }) {
  const value = urgency ?? priority;
  if (value !== undefined && !MR_URGENCY.includes(value)) {
    throw badRequest(`Invalid priority '${value}'. Allowed: ${MR_URGENCY.join(", ")}.`);
  }
}

// strict = a request being submitted; otherwise only validate fields that were sent
function assertItems(items, { strict }) {
  items.forEach((it, i) => {
    if ((strict || it.itemName !== undefined) && isBlank(it.itemName)) {
      throw badRequest(strict ? `Item at index ${i} requires an item name.` : `Item at index ${i} has an empty item name.`);
    }
    if (strict || it.quantity !== undefined) {
      const qty = Number(it.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw badRequest(`Item '${it.itemName || i}' must have a positive quantity.`);
      }
    }
    if (strict && isBlank(it.unit)) {
      throw badRequest(`Item '${it.itemName}' requires a unit of measurement.`);
    }
  });
}

export const validateCreateMaterialRequest = (req, _res, next) => {
  const body = req.body || {};

  if (isBlank(body.projectId)) throw badRequest("Project ID is required.");
  assertUrgency(body);

  // Drafts may be saved with minimal info
  if (body.isDraft === true || body.status === "DRAFT") return next();

  if (Array.isArray(body.items) && body.items.length > 0) {
    assertItems(body.items, { strict: true });
  } else if (isBlank(body.materialName) && isBlank(body.requestedMaterials)) {
    throw badRequest("Material name or structured items array is required.");
  }

  next();
};

export const validateUpdateMaterialRequest = (req, _res, next) => {
  const body = req.body || {};
  assertUrgency(body);
  if (Array.isArray(body.items)) assertItems(body.items, { strict: false });
  next();
};