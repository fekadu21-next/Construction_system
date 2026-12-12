export const validateCreateSiteEngineerRequest = (req, res, next) => {
  const { projectId, numberOfEngineers, requiredSkills, reason } = req.body || {};

  if (!projectId || typeof projectId !== "string" || !projectId.trim()) {
    return res.status(400).json({
      success: false,
      message: "Valid projectId is required",
      field: "projectId",
    });
  }

  const parsedCount = Number(numberOfEngineers);
  if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 50) {
    return res.status(400).json({
      success: false,
      message: "Number of engineers required must be a whole number between 1 and 50",
      field: "numberOfEngineers",
    });
  }

  if (!requiredSkills || typeof requiredSkills !== "string" || !requiredSkills.trim()) {
    return res.status(400).json({
      success: false,
      message: "Required skills are required",
      field: "requiredSkills",
    });
  }

  if (!reason || typeof reason !== "string" || !reason.trim()) {
    return res.status(400).json({
      success: false,
      message: "Reason for the request is required",
      field: "reason",
    });
  }

  next();
};
