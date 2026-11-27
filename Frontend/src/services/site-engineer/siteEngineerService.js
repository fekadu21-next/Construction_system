import api from "../api.js";

export const siteEngineerService = {
  /**
   * Fetch complete Site Engineer dashboard overview
   * GET /api/site-engineer/dashboard
   */
  async getDashboardOverview() {
    try {
      const response = await api.get("/api/site-engineer/dashboard");
      if (response.data && response.data.success) {
        return {
          success: true,
          data: response.data.data,
          isLive: true,
        };
      }
    } catch (apiError) {
      console.warn("Site Engineer dashboard API fetch failed:", apiError?.message);
    }

    return {
      success: false,
      error: "Unable to load dashboard data. Please check backend connection.",
    };
  },

  /**
   * Fetch assigned projects
   * GET /api/site-engineer/projects
   */
  async getProjects(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/projects", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      console.error("Get projects error:", error);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load projects",
      };
    }
  },

  async getAssignedProjects(params = {}) {
    return this.getProjects(params);
  },

  /**
   * Fetch single project details
   * GET /api/site-engineer/projects/:projectId
   */
  async getProjectById(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/projects/${projectId}`);
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load project details",
      };
    }
  },

  /**
   * Fetch eligible workers assigned to project
   * GET /api/site-engineer/projects/:projectId/workers
   */
  async getProjectWorkers(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/projects/${projectId}/workers`);
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load project workers",
      };
    }
  },

  /**
   * Fetch assigned tasks
   * GET /api/site-engineer/tasks
   */
  async getTasks(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/tasks", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load tasks",
      };
    }
  },

  /**
   * Update task progress & status
   * PATCH /api/site-engineer/tasks/:taskId/progress
   */
  async updateTaskProgress(taskId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/tasks/${taskId}/progress`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update task progress",
      };
    }
  },

  /**
   * Accept an assigned activity
   * PATCH /api/site-engineer/tasks/:taskId/accept
   */
  async acceptActivity(taskId) {
    try {
      const response = await api.patch(`/api/site-engineer/tasks/${taskId}/accept`);
      return {
        success: true,
        data: response.data?.data,
        message: response.data?.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to accept activity",
      };
    }
  },

  /**
   * Reject an assigned activity with reason
   * PATCH /api/site-engineer/tasks/:taskId/reject
   */
  async rejectActivity(taskId, reason) {
    try {
      const response = await api.patch(`/api/site-engineer/tasks/${taskId}/reject`, { reason });
      return {
        success: true,
        data: response.data?.data,
        message: response.data?.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to reject activity",
      };
    }
  },

  /**
   * Start an accepted activity (records actual start date)
   * PATCH /api/site-engineer/tasks/:taskId/start
   */
  async startActivity(taskId) {
    try {
      const response = await api.patch(`/api/site-engineer/tasks/${taskId}/start`);
      return {
        success: true,
        data: response.data?.data,
        message: response.data?.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to start activity",
      };
    }
  },

  /**
   * Continue work on revision requested activity
   * PATCH /api/site-engineer/tasks/:taskId/continue
   */
  async continueActivity(taskId) {
    try {
      const response = await api.patch(`/api/site-engineer/tasks/${taskId}/continue`);
      return {
        success: true,
        data: response.data?.data,
        message: response.data?.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to resume activity work",
      };
    }
  },

  /**
   * Fetch daily site activities
   * GET /api/site-engineer/activities
   */
  
  /**
   * Get progress history audit trail for a task
   * GET /api/site-engineer/tasks/:taskId/history
   */
  async getTaskProgressHistory(taskId) {
    try {
      const response = await api.get(`/api/site-engineer/tasks/${taskId}/history`);
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load progress history",
      };
    }
  },

  /**
   * Get project schedule activities for dropdown
   * GET /api/site-engineer/projects/:projectId/schedule-activities
   */
  async getScheduleActivities(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/projects/${projectId}/schedule-activities`);
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load schedule activities",
      };
    }
  },

  /**
   * Get assigned tasks for a specific project
   * GET /api/site-engineer/projects/:projectId/tasks
   */
  async getProjectTasks(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/projects/${projectId}/tasks`);
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load project tasks",
      };
    }
  },

  /**
   * Get single daily site activity
   * GET /api/site-engineer/activities/:activityId
   */
  async getActivityById(activityId) {
    try {
      const response = await api.get(`/api/site-engineer/activities/${activityId}`);
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load activity details",
      };
    }
  },

  /**
   * Update daily site activity
   * PATCH /api/site-engineer/activities/:activityId
   */
  async updateActivity(activityId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/activities/${activityId}`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update daily activity",
      };
    }
  },

  async getActivities(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/activities", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load activities",
      };
    }
  },

  /**
   * Create daily site activity
   * POST /api/site-engineer/activities
   */
  async createActivity(payload) {
    try {
      const response = await api.post("/api/site-engineer/activities", payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to record daily site activity",
      };
    }
  },

  /**
   * Fetch attendance records
   * GET /api/site-engineer/attendance
   */
  async getAttendance(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/attendance", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load attendance records",
      };
    }
  },

  /**
   * Record attendance
   * POST /api/site-engineer/attendance
   */
  async recordAttendance(payload) {
    try {
      const response = await api.post("/api/site-engineer/attendance", payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        statusCode: error.response?.status,
        error: error.response?.data?.message || "Failed to record attendance",
      };
    }
  },

  /**
   * Correct attendance record
   * PATCH /api/site-engineer/attendance/:attendanceId
   */
  async updateAttendance(attendanceId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/attendance/${attendanceId}`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update attendance record",
      };
    }
  },

  /**
   * Fetch progress reports
   * GET /api/site-engineer/progress-reports
   */
  async getProgressReports(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/progress-reports", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load progress reports",
      };
    }
  },

  /**
   * Auto-generate synthesized summary from daily activities and task progress
   * GET /api/site-engineer/progress-reports/summary
   */
  async getProgressReportSummary(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/progress-reports/summary", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to generate report summary from site records",
      };
    }
  },

  /**
   * Submit progress report
   * POST /api/site-engineer/progress-reports
   */
  async submitProgressReport(payload) {
    try {
      const response = await api.post("/api/site-engineer/progress-reports", payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to submit progress report",
      };
    }
  },

  /**
   * Fetch material requests
   * GET /api/site-engineer/material-requests
   */
  async getMaterialRequests(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/material-requests", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load material requests",
      };
    }
  },

  /**
   * Submit material request
   * POST /api/site-engineer/material-requests
   */
  async submitMaterialRequest(payload) {
    try {
      const response = await api.post("/api/site-engineer/material-requests", payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to submit material request",
      };
    }
  },

  /**
   * Get single material request detail
   * GET /api/site-engineer/material-requests/:requestId
   */
  async getMaterialRequestById(requestId) {
    try {
      const response = await api.get(`/api/site-engineer/material-requests/${requestId}`);
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load material request details",
      };
    }
  },

  /**
   * Update material request
   * PUT /api/site-engineer/material-requests/:requestId
   */
  async updateMaterialRequest(requestId, payload) {
    try {
      const response = await api.put(`/api/site-engineer/material-requests/${requestId}`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update material request",
      };
    }
  },

  /**
   * Cancel material request
   * PATCH /api/site-engineer/material-requests/:requestId/cancel
   */
  async cancelMaterialRequest(requestId, payload = {}) {
    try {
      const response = await api.patch(`/api/site-engineer/material-requests/${requestId}/cancel`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to cancel material request",
      };
    }
  },

  /**
   * Fetch site inventory summary and items
   * GET /api/site-engineer/material-tracking
   */
  async getMaterialTrackingInventory(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/material-tracking", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load material tracking inventory",
      };
    }
  },

  /**
   * Fetch expected / physical deliveries
   * GET /api/site-engineer/material-tracking/deliveries
   */
  async getMaterialDeliveries(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/material-tracking/deliveries", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load material deliveries",
      };
    }
  },

  /**
   * Confirm physical delivery at site
   * POST /api/site-engineer/material-tracking/deliveries/:deliveryId/confirm
   */
  async confirmMaterialDelivery(deliveryId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/material-tracking/deliveries/${deliveryId}/confirm`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to confirm material delivery",
      };
    }
  },

  /**
   * Record material consumption
   * POST /api/site-engineer/material-tracking/consumptions
   */
  async recordMaterialConsumption(payload) {
    try {
      const response = await api.post("/api/site-engineer/material-tracking/consumptions", payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to record material consumption",
      };
    }
  },

  /**
   * Fetch material consumptions
   * GET /api/site-engineer/material-tracking/consumptions
   */
  async getMaterialConsumptions(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/material-tracking/consumptions", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load consumptions",
      };
    }
  },

  /**
   * Fetch material transactions history
   * GET /api/site-engineer/material-tracking/transactions
   */
  async getMaterialTransactions(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/material-tracking/transactions", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load material transactions",
      };
    }
  },

  /**
   * Fetch notifications
   * GET /api/site-engineer/notifications
   */
  async getNotifications(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/notifications", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load notifications",
      };
    }
  },

  /**
   * Mark notification as read
   * PATCH /api/site-engineer/notifications/:id/read
   */
  async markNotificationRead(id) {
    try {
      const response = await api.patch(`/api/site-engineer/notifications/${id}/read`);
      return { success: true, data: response.data };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Mark all notifications as read
   * PATCH /api/site-engineer/notifications/mark-all-read
   */
  async markAllNotificationsRead() {
    try {
      const response = await api.patch("/api/site-engineer/notifications/mark-all-read");
      return { success: true, data: response.data };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },
  /**
   * Report milestone completion for PM verification
   * POST /api/site-engineer/milestones/:milestoneId/report-completion
   */
  async reportMilestoneCompletion(milestoneId, payload = {}) {
    try {
      const response = await api.post(`/api/site-engineer/milestones/${milestoneId}/report-completion`, payload);
      return { success: true, data: response.data.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message || "Failed to report milestone completion",
      };
    }
  },

  /**
   * Get historical progress audit trail for a task
   * GET /api/site-engineer/tasks/:taskId/progress
   */
  async getTaskProgressHistory(taskId) {
    try {
      const response = await api.get(`/api/site-engineer/tasks/${taskId}/progress`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message || "Failed to fetch task progress history",
      };
    }
  },

  // ==========================================
  // EQUIPMENT MANAGEMENT API
  // ==========================================
  async getEquipmentOverview(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/equipment", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment inventory" };
    }
  },

  async getEquipmentDetails(equipmentId) {
    try {
      const response = await api.get(`/api/site-engineer/equipment/${equipmentId}`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment details" };
    }
  },

  async getEquipmentRequests(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/equipment/requests", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment requests" };
    }
  },

  async createEquipmentRequest(payload) {
    try {
      const response = await api.post("/api/site-engineer/equipment/requests", payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to submit equipment request" };
    }
  },

  async updateEquipmentRequest(requestId, payload) {
    try {
      const response = await api.put(`/api/site-engineer/equipment/requests/${requestId}`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to update equipment request" };
    }
  },

  async cancelEquipmentRequest(requestId) {
    try {
      const response = await api.patch(`/api/site-engineer/equipment/requests/${requestId}/cancel`);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to cancel equipment request" };
    }
  },

  async confirmEquipmentArrival(equipmentId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/equipment/${equipmentId}/confirm-arrival`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to confirm equipment arrival" };
    }
  },

  async recordEquipmentUsage(equipmentId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/equipment/${equipmentId}/usage`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to record equipment usage" };
    }
  },

  async reportEquipmentBreakdown(equipmentId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/equipment/${equipmentId}/maintenance`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to report equipment breakdown" };
    }
  },

  async confirmEquipmentReturn(equipmentId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/equipment/${equipmentId}/confirm-return`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to confirm equipment return" };
    }
  },

  async getEquipmentUsageHistory(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/equipment/usage-history", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment usage history" };
    }
  },

  // ── Phase 4: Report Generation ──

  async generateReport(payload) {
    try {
      const response = await api.post("/api/site-engineer/reports/generate", payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to generate report" };
    }
  },

  // ── Phase 4 & 6: Quality & Safety ──

  async getQualityAndSafety(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/quality-safety/${projectId}`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch quality & safety data" };
    }
  },

  async createInspection(projectId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/quality-safety/${projectId}/inspections`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to create inspection" };
    }
  },

  async reportIssue(projectId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/quality-safety/${projectId}/issues`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to report issue" };
    }
  },

  // ── Phase 6: Project Handover ──

  async getHandoverOverview(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/handover/${projectId}`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch handover overview" };
    }
  },

  async uploadHandoverDocument(projectId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/handover/${projectId}/documents`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to upload handover document" };
    }
  },
};

export default siteEngineerService;
