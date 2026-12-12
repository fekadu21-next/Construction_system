import { pmMilestoneService } from "../../services/project-manager/index.js";

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error("PM milestone controller error:", error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Milestone operation failed.",
    });
  }
};

export const pmMilestoneController = {
  getMilestones: handle(async (req, res) => {
    const milestones = await pmMilestoneService.getProjectMilestones(
      req.params.projectId,
      req.userId
    );
    res.json({ success: true, data: milestones });
  }),

  getScheduleMilestones: handle(async (req, res) => {
    const milestones = await pmMilestoneService.getScheduleMilestones(req.userId, req.query);
    res.json({ success: true, data: milestones });
  }),

  createMilestone: handle(async (req, res) => {
    const milestone = await pmMilestoneService.createMilestone(req.userId, req.body);
    res.status(201).json({
      success: true,
      message: "Milestone created successfully.",
      data: milestone,
    });
  }),

  updateMilestone: handle(async (req, res) => {
    const updated = await pmMilestoneService.updateMilestone(
      req.params.milestoneId,
      req.body,
      req.userId
    );
    res.json({
      success: true,
      message: "Milestone updated successfully.",
      data: updated,
    });
  }),

  deleteMilestone: handle(async (req, res) => {
    const result = await pmMilestoneService.deleteMilestone(req.params.milestoneId, req.userId);
    res.json({
      success: true,
      message: "Milestone deleted.",
      data: result,
    });
  }),
};
