import { seScheduleService } from "../../services/site-engineer/index.js";

const handleError = (res, error) =>
  res.status(error.statusCode || 500).json({ success: false, message: error.message });

export const seScheduleController = {
  async getSiteDiary(req, res) {
    try {
      const data = await seScheduleService.getSiteDiary(req.userId);
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getMyActivities(req, res) {
    try {
      const data = await seScheduleService.getMyActivities(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getActivityById(req, res) {
    try {
      const data = await seScheduleService.getActivityById(req.userId, req.params.activityId);
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async acceptActivity(req, res) {
    try {
      const data = await seScheduleService.acceptActivity(req.userId, req.params.activityId);
      res.json({ success: true, message: "Assignment accepted.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async requestClarification(req, res) {
    try {
      const data = await seScheduleService.requestClarification(
        req.userId,
        req.params.activityId,
        req.body
      );
      res.json({ success: true, message: "Clarification request sent.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async resolveClarification(req, res) {
    try {
      const data = await seScheduleService.resolveClarification(
        req.userId,
        req.params.activityId,
        req.params.clarificationId
      );
      res.json({ success: true, message: "Clarification marked as resolved.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async reopenClarification(req, res) {
    try {
      const data = await seScheduleService.reopenClarification(
        req.userId,
        req.params.activityId,
        req.params.clarificationId,
        req.body?.note
      );
      res.json({ success: true, message: "Clarification reopened.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async startActivity(req, res) {
    try {
      const data = await seScheduleService.startActivity(req.userId, req.params.activityId);
      res.json({ success: true, message: "Activity started.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async reportBlocker(req, res) {
    try {
      const data = await seScheduleService.reportBlocker(
        req.userId,
        req.params.activityId,
        req.body.reason
      );
      res.json({ success: true, message: "Blocker reported.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async submitForReview(req, res) {
    try {
      const data = await seScheduleService.submitForReview(req.userId, req.params.activityId);
      res.json({ success: true, message: "Activity submitted for review.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async createWorkLog(req, res) {
    try {
      const data = await seScheduleService.createWorkLog(
        req.userId,
        req.params.activityId,
        req.body
      );
      const isDraft = data?.log?.status === "DRAFT";
      res.status(201).json({
        success: true,
        message: isDraft ? "Draft work log saved." : "Work log submitted for review.",
        data,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getMyWorkLogs(req, res) {
    try {
      const data = await seScheduleService.getMyWorkLogs(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async updateWorkLog(req, res) {
    try {
      const data = await seScheduleService.updateWorkLog(req.userId, req.params.logId, req.body);
      const isDraft = data?.status === "DRAFT";
      res.json({
        success: true,
        message: isDraft ? "Draft work log saved." : "Work log updated and submitted.",
        data,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async submitWorkLog(req, res) {
    try {
      const data = await seScheduleService.submitWorkLog(req.userId, req.params.logId, req.body);
      res.json({ success: true, message: "Work log submitted to Project Manager.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async deleteWorkLog(req, res) {
    try {
      const data = await seScheduleService.deleteWorkLog(req.userId, req.params.logId);
      res.json({ success: true, message: "Work log deleted.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getReports(req, res) {
    try {
      const data = await seScheduleService.getReports(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async savePeriodNote(req, res) {
    try {
      const data = await seScheduleService.savePeriodNote(req.userId, req.body);
      res.json({ success: true, message: "Period notes saved.", data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getProjectSchedule(req, res) {
    try {
      const data = await seScheduleService.getProjectSchedule(
        req.params.projectId,
        req.userId
      );
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },
};
