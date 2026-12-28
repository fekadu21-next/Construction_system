import { pmActivityService } from "../../services/project-manager/index.js";

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error("PM activity controller error:", error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Schedule operation failed.",
    });
  }
};

export const pmActivityController = {
  getActivities: handle(async (req, res) => {
    const activities = await pmActivityService.getActivities(req.userId, req.query);
    res.json({ success: true, data: activities });
  }),

  getAssignees: handle(async (req, res) => {
    const data = await pmActivityService.getAssignees(req.userId, req.query);
    res.json({ success: true, data });
  }),

  getActivityById: handle(async (req, res) => {
    const activity = await pmActivityService.getActivityById(req.userId, req.params.activityId);
    res.json({ success: true, data: activity });
  }),

  createActivity: handle(async (req, res) => {
    const activity = await pmActivityService.createActivity(req.userId, req.body);
    res.status(201).json({
      success: true,
      message: "Activity created successfully.",
      data: activity,
    });
  }),

  updateActivity: handle(async (req, res) => {
    const activity = await pmActivityService.updateActivity(req.userId, req.params.activityId, req.body);
    res.json({
      success: true,
      message: "Activity updated successfully.",
      data: activity,
    });
  }),

  cancelActivity: handle(async (req, res) => {
    const activity = await pmActivityService.cancelActivity(
      req.userId,
      req.params.activityId,
      req.body?.reason
    );
    res.json({
      success: true,
      message: "Activity cancelled.",
      data: activity,
    });
  }),

  deleteActivity: handle(async (req, res) => {
    const result = await pmActivityService.deleteActivity(req.userId, req.params.activityId);
    res.json({
      success: true,
      message: "Activity deleted.",
      data: result,
    });
  }),

  reviewWorkLog: handle(async (req, res) => {
    const result = await pmActivityService.reviewWorkLog(req.userId, req.params.logId, req.body);
    res.json({
      success: true,
      message:
        String(req.body?.decision).toUpperCase() === "APPROVED"
          ? "Work log approved."
          : "Work log returned for correction.",
      data: result,
    });
  }),

  verifyCompletion: handle(async (req, res) => {
    const activity = await pmActivityService.verifyCompletion(
      req.userId,
      req.params.activityId,
      req.body
    );
    res.json({
      success: true,
      message: "Activity completion verified.",
      data: activity,
    });
  }),

  respondClarification: handle(async (req, res) => {
    const body = { ...(req.body || {}) };
    if (req.params.clarificationId) body.clarificationId = req.params.clarificationId;
    const activity = await pmActivityService.respondClarification(
      req.userId,
      req.params.activityId,
      body
    );
    res.json({
      success: true,
      message: "Clarification response sent.",
      data: activity,
    });
  }),

  getWorkLogs: handle(async (req, res) => {
    const logs = await pmActivityService.getWorkLogs(req.userId, req.query);
    res.json({ success: true, data: logs });
  }),

  getWorkReports: handle(async (req, res) => {
    const reports = await pmActivityService.getWorkReports(req.userId, req.query);
    res.json({ success: true, data: reports });
  }),
};
