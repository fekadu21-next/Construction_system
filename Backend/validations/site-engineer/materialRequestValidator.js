export const validateCreateMaterialRequest = (req, res, next) => {
  const { projectId, items, requestedMaterials, materialName, isDraft, status, urgency, priority } = req.body || {};

  if (!projectId || typeof projectId !== "string" || !projectId.trim()) {
    return res.status(400).json({
      success: false,
      message: "Project ID is required.",
    });
  }

  const effectiveUrgency = urgency || priority;
  if (effectiveUrgency !== undefined) {
    const allowedUrgency = ["LOW", "NORMAL", "MEDIUM", "HIGH", "CRITICAL"];
    if (!allowedUrgency.includes(effectiveUrgency)) {
      return res.status(400).json({
        success: false,
        message: `Invalid priority '${effectiveUrgency}'. Allowed: ${allowedUrgency.join(", ")}.`,
      });
    }
  }

  // If draft, can save with minimal info
  if (isDraft === true || status === "DRAFT") {
    return next();
  }

  // Support structured items array or single requestedMaterials/materialName description
  if (items && Array.isArray(items) && items.length > 0) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.itemName || typeof it.itemName !== "string" || !it.itemName.trim()) {
        return res.status(400).json({
          success: false,
          message: `Item at index ${i} requires an item name.`,
        });
      }
      const qty = Number(it.quantity);
      if (isNaN(qty) || qty <= 0) {
        return res.status(400).json({
          success: false,
          message: `Item '${it.itemName}' must have a positive quantity.`,
        });
      }
      if (!it.unit || typeof it.unit !== "string" || !it.unit.trim()) {
        return res.status(400).json({
          success: false,
          message: `Item '${it.itemName}' requires a unit of measurement.`,
        });
      }
    }
  } else if (
    (!materialName || typeof materialName !== "string" || !materialName.trim()) &&
    (!requestedMaterials || typeof requestedMaterials !== "string" || !requestedMaterials.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Material name or structured items array is required.",
    });
  }

  next();
};

export const validateUpdateMaterialRequest = (req, res, next) => {
  const { items, urgency, priority, isDraft, status } = req.body || {};

  const effectiveUrgency = urgency || priority;
  if (effectiveUrgency !== undefined) {
    const allowedUrgency = ["LOW", "NORMAL", "MEDIUM", "HIGH", "CRITICAL"];
    if (!allowedUrgency.includes(effectiveUrgency)) {
      return res.status(400).json({
        success: false,
        message: `Invalid priority '${effectiveUrgency}'. Allowed: ${allowedUrgency.join(", ")}.`,
      });
    }
  }

  if (items && Array.isArray(items)) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.itemName !== undefined && (!it.itemName || !it.itemName.trim())) {
        return res.status(400).json({
          success: false,
          message: `Item at index ${i} has an empty item name.`,
        });
      }
      if (it.quantity !== undefined) {
        const qty = Number(it.quantity);
        if (isNaN(qty) || qty <= 0) {
          return res.status(400).json({
            success: false,
            message: `Item '${it.itemName || i}' must have a positive quantity.`,
          });
        }
      }
    }
  }

  next();
};
