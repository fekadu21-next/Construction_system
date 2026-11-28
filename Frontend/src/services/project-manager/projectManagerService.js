import api from "../api.js";
import { unwrap } from "../helpers.js";
export const projectManagerService = {
  /**
   * Fetch complete Project Manager dashboard overview
   * Connects to backend API: GET /api/project-manager/dashboard
   */
// project-manager service
getDashboardOverview: (projectId) =>
  unwrap(
    api.get("/api/project-manager/dashboard", { params: projectId ? { projectId } : undefined }),
    "Failed to load the project manager dashboard."
  ),

  /**
   * Approve a material request
   * Calls: PATCH /api/project-manager/material-requests/:id/approve
   */
  async approveMaterialRequest(requestId, notes = "") {
    try {
      const response = await api.patch(`/api/project-manager/material-requests/${requestId}/approve`, {
        reviewNotes: notes,
      });
      return {
        success: true,
        message: response.data?.message || "Material request approved successfully.",
        data: response.data?.data,
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to approve material request.",
      };
    }
  },

  /**
   * Reject a material request
   * Calls: PATCH /api/project-manager/material-requests/:id/reject
   */
  async rejectMaterialRequest(requestId, reason = "") {
    try {
      const response = await api.patch(`/api/project-manager/material-requests/${requestId}/reject`, {
        reviewNotes: reason,
        reason,
      });
      return {
        success: true,
        message: response.data?.message || "Material request rejected.",
        data: response.data?.data,
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to reject material request.",
      };
    }
  },

  /**
   * Partially approve a material request
   * Calls: PATCH /api/project-manager/material-requests/:id/partial-approve
   */
  async partiallyApproveMaterialRequest(requestId, { approvedItems, notes = "" }) {
    try {
      const response = await api.patch(`/api/project-manager/material-requests/${requestId}/partial-approve`, {
        approvedItems,
        reviewNotes: notes,
      });
      return {
        success: true,
        message: response.data?.message || "Material request partially approved.",
        data: response.data?.data,
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to partially approve material request.",
      };
    }
  },

  /**
   * Request changes on a material request
   * Calls: PATCH /api/project-manager/material-requests/:id/request-changes
   */
  async requestChangesMaterialRequest(requestId, notes = "") {
    try {
      const response = await api.patch(`/api/project-manager/material-requests/${requestId}/request-changes`, {
        reviewNotes: notes,
      });
      return {
        success: true,
        message: response.data?.message || "Changes requested on material request.",
        data: response.data?.data,
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to request changes on material request.",
      };
    }
  },

  /**
   * Get single material request by ID
   * Calls: GET /api/project-manager/material-requests/:id
   */
  async getMaterialRequestById(requestId) {
    try {
      const response = await api.get(`/api/project-manager/material-requests/${requestId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to fetch material request details",
      };
    }
  },

  /**
   * Get list of assigned projects
   * Calls: GET /api/project-manager/projects
   */
  async getProjects(params = {}) {
    try {
      const response = await api.get("/api/project-manager/projects", { params });
      return response.data;
    } catch (err) {
      console.warn("API getProjects failed:", err.message);
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to load projects",
        data: { projects: [], total: 0 },
      };
    }
  },

  getMyProjects(params = {}) {
    return this.getProjects(params);
  },

  /**
   * Get single project details
   * Calls: GET /api/project-manager/projects/:id
   */
  async getProjectById(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load project details",
      };
    }
  },

  /**
   * Get milestones for a specific project
   * Calls: GET /api/project-manager/projects/:id/milestones
   */
  async getProjectMilestones(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/milestones`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load project milestones",
      };
    }
  },

  /**
   * Update milestone progress/status
   * Calls: PATCH /api/project-manager/milestones/:id
   */
  async updateMilestone(milestoneId, data) {
    try {
      const response = await api.patch(`/api/project-manager/milestones/${milestoneId}`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to update milestone",
      };
    }
  },

  /**
   * Get list of material requests
   * Calls: GET /api/project-manager/material-requests
   */
  async getMaterialRequests(params = {}) {
    try {
      const response = await api.get("/api/project-manager/material-requests", { params });
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to fetch material requests",
      };
    }
  },

  /**
   * Get budget summary and KPIs
   * Calls: GET /api/project-manager/budget
   */
  async getBudgetSummary(params = {}) {
    try {
      const response = await api.get("/api/project-manager/budget", { params });
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load budget summary",
      };
    }
  },

  /**
   * Get project budget details
   * Calls: GET /api/project-manager/budget/projects/:projectId
   */
  async getProjectBudgetDetails(projectId) {
    try {
      const response = await api.get(`/api/project-manager/budget/projects/${projectId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load project budget details",
      };
    }
  },

  /**
   * Get budget expenses
   * Calls: GET /api/project-manager/budget/expenses
   */
  async getBudgetExpenses(params = {}) {
    try {
      const response = await api.get("/api/project-manager/budget/expenses", { params });
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load budget expenses",
      };
    }
  },

  /**
   * Get budget adjustment requests
   * Calls: GET /api/project-manager/budget/adjustment-requests
   */
  async getBudgetAdjustmentRequests(params = {}) {
    try {
      const response = await api.get("/api/project-manager/budget/adjustment-requests", { params });
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load budget adjustment requests",
      };
    }
  },

  /**
   * Submit budget adjustment request
   * Calls: POST /api/project-manager/budget/adjustment-requests
   */
  async submitBudgetAdjustmentRequest(data) {
    try {
      const response = await api.post("/api/project-manager/budget/adjustment-requests", data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to submit budget adjustment request",
      };
    }
  },

  /**
   * Get reports analytics summary
   * Calls: GET /api/project-manager/reports
   */
  async getReportsAnalytics(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports", { params });
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load reports analytics",
      };
    }
  },

  /**
   * Complete Analytics Overview
   * Calls: GET /api/project-manager/reports/analytics-overview
   */
  async getAnalyticsOverview(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/analytics-overview", { params });
      return response.data;
    } catch (err) {
      console.warn("getAnalyticsOverview failed, falling back to overview:", err);
      return this.getReportsAnalytics(params);
    }
  },

  /**
   * Project Progress Tab Analytics
   * Calls: GET /api/project-manager/reports/project-progress
   */
  async getProjectProgressAnalytics(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/project-progress", { params });
      return response.data;
    } catch (err) {
      console.warn("getProjectProgressAnalytics failed:", err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Material Reports Tab Analytics
   * Calls: GET /api/project-manager/reports/material-reports
   */
  async getMaterialReportsAnalytics(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/material-reports", { params });
      return response.data;
    } catch (err) {
      console.warn("getMaterialReportsAnalytics failed:", err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Workforce Reports Tab Analytics
   * Calls: GET /api/project-manager/reports/workforce-reports
   */
  async getWorkforceReportsAnalytics(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/workforce-reports", { params });
      return response.data;
    } catch (err) {
      console.warn("getWorkforceReportsAnalytics failed:", err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Financial Reports Tab Analytics
   * Calls: GET /api/project-manager/reports/financial-reports
   */
  async getFinancialReportsAnalytics(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/financial-reports", { params });
      return response.data;
    } catch (err) {
      console.warn("getFinancialReportsAnalytics failed:", err);
      return { success: false, error: err.message };
    }
  },

  /**
   * Generated Reports Management
   * Calls: GET /api/project-manager/reports/generated
   */
  async getGeneratedReports(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/generated", { params });
      return response.data;
    } catch (err) {
      console.warn("getGeneratedReports failed:", err);
      return { success: true, data: { reports: [], pagination: { total: 0, page: 1, totalPages: 1 } } };
    }
  },

  /**
   * Generate a Report
   * Calls: POST /api/project-manager/reports/generate
   */
  async generateReport(reportData) {
    try {
      const response = await api.post("/api/project-manager/reports/generate", reportData);
      return response.data;
    } catch (err) {
      console.error("generateReport error:", err);
      throw err;
    }
  },

  /**
   * Delete a Generated Report
   * Calls: DELETE /api/project-manager/reports/generated/:id
   */
  async deleteGeneratedReport(reportId) {
    try {
      const response = await api.delete(`/api/project-manager/reports/generated/${reportId}`);
      return response.data;
    } catch (err) {
      console.error("deleteGeneratedReport error:", err);
      throw err;
    }
  },

  /**
   * Get Report details
   * Calls: GET /api/project-manager/reports/generated/:id
   */
  async getReportDetails(reportId) {
    try {
      const response = await api.get(`/api/project-manager/reports/generated/${reportId}`);
      return response.data;
    } catch (err) {
      console.error("getReportDetails error:", err);
      throw err;
    }
  },

  /**
   * Get project tasks (Tasks & Assignments)
   * Calls: GET /api/project-manager/tasks
   */
  async getTasks(params = {}) {
    try {
      const response = await api.get("/api/project-manager/tasks", { params });
      return response.data;
    } catch (err) {
      console.warn("API getTasks failed:", err.message);
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load tasks",
        data: { tasks: [], total: 0, kpis: {}, projects: [], engineersWorkload: [] },
      };
    }
  },

  /**
   * Get assignable users & site engineers
   * Calls: GET /api/project-manager/tasks/assignees
   */
  async getAssignees(projectId = "") {
    try {
      const response = await api.get("/api/project-manager/tasks/assignees", {
        params: projectId ? { projectId } : {},
      });
      const data = response.data?.data;
      const usersList = Array.isArray(data) ? data : data?.users || [];
      return {
        success: true,
        data: usersList,
        users: usersList,
      };
    } catch (err) {
      console.warn("API getAssignees failed:", err.message);
      return { success: false, data: [], users: [] };
    }
  },

  /**
   * Create a new task
   * Calls: POST /api/project-manager/tasks
   */
  async createTask(taskData) {
    try {
      const response = await api.post("/api/project-manager/tasks", taskData);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to create task",
      };
    }
  },

  /**
   * Update task details
   * Calls: PATCH /api/project-manager/tasks/:taskId
   */
  async updateTask(taskId, updateData) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}`, updateData);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to update task",
      };
    }
  },

  /**
   * Delete a task
   * Calls: DELETE /api/project-manager/tasks/:taskId
   */
  async deleteTask(taskId) {
    try {
      const response = await api.delete(`/api/project-manager/tasks/${taskId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to delete task",
      };
    }
  },

  /**
   * Get single task by ID
   * Calls: GET /api/project-manager/tasks/:taskId
   */
  async getTaskById(taskId) {
    try {
      const response = await api.get(`/api/project-manager/tasks/${taskId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to fetch task details",
      };
    }
  },

  /**
   * Reassign a task to another Site Engineer
   * Calls: PATCH /api/project-manager/tasks/:taskId/reassign
   */
  async reassignTask(taskId, data) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}/reassign`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to reassign task",
      };
    }
  },

  /**
   * Review submitted task work
   * Calls: PATCH /api/project-manager/tasks/:taskId/review
   */
  async reviewTask(taskId, data) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}/review`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to review task",
      };
    }
  },

  /**
   * Cancel task
   * Calls: PATCH /api/project-manager/tasks/:taskId/cancel
   */
  async cancelTask(taskId, data = {}) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}/cancel`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to cancel task",
      };
    }
  },

  /**
   * Add attachment to task
   * Calls: POST /api/project-manager/tasks/:taskId/attachments
   */
  async addAttachment(taskId, attachmentData) {
    try {
      const response = await api.post(`/api/project-manager/tasks/${taskId}/attachments`, attachmentData);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to add attachment",
      };
    }
  },

  /**
   * Get workforce roster and metrics
   * Calls: GET /api/project-manager/workforce
   */
  async getWorkforce(params = {}) {
    try {
      const response = await api.get("/api/project-manager/workforce", { params });
      return response.data;
    } catch (err) {
      console.warn("API getWorkforce failed:", err.message);
      return {
        success: false,
        error: err.response?.data?.message || "Failed to fetch workforce data",
        data: {
          workers: [],
          total: 0,
          summary: { totalHeadcount: 0, activeOnSiteToday: 0, onLeaveToday: 0, availableOffDuty: 0, tradesCount: 0, tradeBreakdown: {} },
          projects: [],
        },
      };
    }
  },

  /**
   * Get AI insights
   * Calls: GET /api/project-manager/ai-insights
   */
  async getAiInsights(params = {}) {
    try {
      const response = await api.get("/api/project-manager/ai-insights", { params });
      return response.data;
    } catch (err) {
      console.warn("API getAiInsights failed:", err.message);
      return {
        success: true,
        data: {
          insights: [],
          summary: { analyzedProjects: 0, highRiskCount: 0, moderateRiskCount: 0, onTrackCount: 0, averageConfidence: 0 },
          projects: [],
        },
      };
    }
  },

  /**
   * Get material usage & tracking dashboard data
   * Calls: GET /api/project-manager/material-tracking
   */
  async getMaterialTracking(params = {}) {
    try {
      const response = await api.get("/api/project-manager/material-tracking", { params });
      return response.data;
    } catch (err) {
      console.warn("API getMaterialTracking failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load material tracking data",
        data: null,
      };
    }
  },

  /**
   * Get detailed material information
   * Calls: GET /api/project-manager/material-tracking/materials/:materialId
   */
  async getMaterialTrackingDetails(materialId, projectId) {
    try {
      const response = await api.get(`/api/project-manager/material-tracking/materials/${materialId}`, {
        params: { projectId },
      });
      return response.data;
    } catch (err) {
      console.warn("API getMaterialTrackingDetails failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load material details",
        data: null,
      };
    }
  },

  /**
   * Get procurement deliveries list
   * Calls: GET /api/project-manager/material-tracking/deliveries
   */
  async getMaterialTrackingDeliveries(params = {}) {
    try {
      const response = await api.get("/api/project-manager/material-tracking/deliveries", { params });
      return response.data;
    } catch (err) {
      console.warn("API getMaterialTrackingDeliveries failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load deliveries",
        data: { deliveries: [], pagination: { total: 0, page: 1, limit: 10, totalPages: 1 } },
      };
    }
  },

  /**
   * Get active material alerts
   * Calls: GET /api/project-manager/material-tracking/alerts
   */
  async getMaterialTrackingAlerts(params = {}) {
    try {
      const response = await api.get("/api/project-manager/material-tracking/alerts", { params });
      return response.data;
    } catch (err) {
      console.warn("API getMaterialTrackingAlerts failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load alerts",
        data: [],
      };
    }
  },

  /**
   * Project Schedule & Milestones Module APIs
   */

  /**
   * Get daily site activity by ID
   * GET /api/project-manager/daily-activities/:activityId
   */
  async getDailyActivityById(activityId) {
    try {
      const response = await api.get(`/api/project-manager/daily-activities/${activityId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to fetch daily activity details",
      };
    }
  },

  /**
   * Review daily site activity report
   * PATCH /api/project-manager/daily-activities/:activityId/review
   */
  async reviewDailyActivity(activityId, data) {
    try {
      const response = await api.patch(`/api/project-manager/daily-activities/${activityId}/review`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to submit review for daily activity",
      };
    }
  },

  async getProjectSchedule(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/schedule`);
      if (response.data && response.data.success) {
        return { success: true, data: response.data.data };
      }
    } catch (err) {
      console.warn("API getProjectSchedule failed:", err.message);
    }
    return {
      success: false,
      error: "Failed to load project schedule.",
    };
  },

  async getActivities(projectId, params = {}) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/activities`, { params });
      if (response.data && response.data.success) {
        return { success: true, data: response.data.data };
      }
    } catch (err) {
      console.warn("API getActivities failed:", err.message);
    }
    return { success: false, data: [] };
  },

  async createActivity(projectId, activityData) {
    try {
      const response = await api.post(`/api/project-manager/projects/${projectId}/activities`, activityData);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to create activity",
      };
    }
  },

  async updateActivity(activityId, updateData) {
    try {
      const response = await api.put(`/api/project-manager/activities/${activityId}`, updateData);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to update activity",
      };
    }
  },

  async deleteActivity(activityId) {
    try {
      const response = await api.delete(`/api/project-manager/activities/${activityId}`);
      return { success: true, data: response.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to delete activity",
      };
    }
  },

  async addActivityDependency(activityId, dependencyData) {
    try {
      const response = await api.post(`/api/project-manager/activities/${activityId}/dependencies`, dependencyData);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to add dependency",
      };
    }
  },

  async removeActivityDependency(activityId, dependencyId) {
    try {
      const response = await api.delete(`/api/project-manager/activities/${activityId}/dependencies/${dependencyId}`);
      return { success: true, data: response.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to remove dependency",
      };
    }
  },

  async recordActivityProgress(activityId, progressData) {
    try {
      const response = await api.post(`/api/project-manager/activities/${activityId}/progress`, progressData);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to record progress",
      };
    }
  },

  async getActivityProgressHistory(activityId) {
    try {
      const response = await api.get(`/api/project-manager/activities/${activityId}/progress`);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to fetch progress history",
      };
    }
  },

  async getMilestones(projectId, params = {}) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/milestones`, { params });
      if (response.data && response.data.success) {
        return { success: true, data: response.data.data };
      }
    } catch (err) {
      console.warn("API getMilestones failed:", err.message);
    }
    return { success: false, data: [] };
  },

  async createMilestone(projectId, milestoneData) {
    try {
      const response = await api.post(`/api/project-manager/projects/${projectId}/milestones`, milestoneData);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to create milestone",
      };
    }
  },

  async updateMilestoneDetails(milestoneId, data) {
    try {
      const response = await api.put(`/api/project-manager/milestones/${milestoneId}`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to update milestone",
      };
    }
  },

  async deleteMilestone(milestoneId) {
    try {
      const response = await api.delete(`/api/project-manager/milestones/${milestoneId}`);
      return { success: true, data: response.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to delete milestone",
      };
    }
  },

  async verifyMilestone(milestoneId, { decision, notes }) {
    try {
      const response = await api.patch(`/api/project-manager/milestones/${milestoneId}/verify`, { decision, notes });
      return { success: true, data: response.data.data };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to verify milestone",
      };
    }
  },

  async getCalendarEvents(projectId, params = {}) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/calendar`, { params });
      if (response.data && response.data.success) {
        return { success: true, data: response.data.data };
      }
    } catch (err) {
      console.warn("API getCalendarEvents failed:", err.message);
    }
    return { success: false, data: { events: [], summary: {} } };
  },

  async getScheduleMonitoring(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/schedule-monitoring`);
      if (response.data && response.data.success) {
        return { success: true, data: response.data.data };
      }
    } catch (err) {
      console.warn("API getScheduleMonitoring failed:", err.message);
    }
    return { success: false, data: null };
  },

  async requestSiteEngineer(projectId, payload) {
    try {
      const response = await api.post(`/api/project-manager/projects/${projectId}/request-site-engineer`, payload);
      return { success: true, data: response.data?.data, message: response.data?.message };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to submit Site Engineer request",
      };
    }
  },

  async getStaffRequests(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/staff-requests`);
      return { success: true, data: response.data?.data || [] };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || err.message || "Failed to fetch staff requests",
      };
    }
  },

  // ==========================================
  // EQUIPMENT MANAGEMENT API
  // ==========================================
  async getEquipmentOverview(params = {}) {
    try {
      const response = await api.get("/api/project-manager/equipment", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment overview" };
    }
  },

  async getEquipmentDetails(equipmentId) {
    try {
      const response = await api.get(`/api/project-manager/equipment/${equipmentId}`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment details" };
    }
  },

  async getEquipmentRequests(params = {}) {
    try {
      const response = await api.get("/api/project-manager/equipment/requests", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment requests" };
    }
  },

  async approveEquipmentRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/requests/${requestId}/approve`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to approve equipment request" };
    }
  },

  async rejectEquipmentRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/requests/${requestId}/reject`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to reject equipment request" };
    }
  },

  async requestChangesEquipmentRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/requests/${requestId}/request-changes`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to request changes on equipment request" };
    }
  },

  async getEquipmentUtilization(params = {}) {
    try {
      const response = await api.get("/api/project-manager/equipment/utilization", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch equipment utilization" };
    }
  },

  // ── Phase 4-5: Site Monitoring, Issues, Revisions, Alerts ──

  async getMonitoringIssues(projectId) {
    try {
      const response = await api.get(`/api/project-manager/monitoring/${projectId}/issues`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch issues" };
    }
  },

  async updateIssueAction(projectId, issueId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/monitoring/${projectId}/issues/${issueId}`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to update issue" };
    }
  },

  async getChangeRevisions(projectId) {
    try {
      const response = await api.get(`/api/project-manager/monitoring/${projectId}/revisions`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch change revisions" };
    }
  },

  async createChangeRevision(projectId, payload) {
    try {
      const response = await api.post(`/api/project-manager/monitoring/${projectId}/revisions`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to create change revision" };
    }
  },

  async decideChangeRevision(projectId, revisionId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/monitoring/${projectId}/revisions/${revisionId}/decide`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to decide change revision" };
    }
  },

  async getMonitoringAlerts(projectId) {
    try {
      const response = await api.get(`/api/project-manager/monitoring/${projectId}/alerts`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch monitoring alerts" };
    }
  },

  async getDailyActivities(params = {}) {
    try {
      const response = await api.get("/api/project-manager/daily-activities", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch daily activities" };
    }
  },

  async getProgressReports(params = {}) {
    try {
      const response = await api.get("/api/project-manager/progress-reports", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch progress reports" };
    }
  },

  async reviewProgressReport(reportId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/progress-reports/${reportId}/review`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to review report" };
    }
  },

  // ── Phase 6: Project Closeout ──

  async getCloseoutOverview(projectId) {
    try {
      const response = await api.get(`/api/project-manager/closeout/${projectId}`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to fetch closeout overview" };
    }
  },

  async updateCloseoutChecklist(projectId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/closeout/${projectId}/checklist`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to update closeout checklist" };
    }
  },

  async closeProject(projectId, payload) {
    try {
      const response = await api.post(`/api/project-manager/closeout/${projectId}/close`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to close project" };
    }
  },

  // ── Phase 1: Planning & Budget ──
  getPlanningOverview: (projectId) =>
    unwrap(api.get(`/api/project-manager/planning/${projectId}/overview`), "Failed to load planning overview."),
  updatePlanningInfo: (projectId, payload) =>
    unwrap(api.patch(`/api/project-manager/planning/${projectId}/info`, payload), "Failed to update project info."),
  addPlanningDocument: (projectId, payload) =>
    unwrap(api.post(`/api/project-manager/planning/${projectId}/documents`, payload), "Failed to add document."),
  deletePlanningDocument: (projectId, docId) =>
    unwrap(api.delete(`/api/project-manager/planning/${projectId}/documents/${docId}`), "Failed to delete document."),
  getPlanningResources: (projectId, params) =>
    unwrap(api.get(`/api/project-manager/planning/${projectId}/resources`, { params }), "Failed to load resources."),
  createPlanningResource: (projectId, payload) =>
    unwrap(api.post(`/api/project-manager/planning/${projectId}/resources`, payload), "Failed to create resource."),
  updatePlanningResource: (projectId, resourceId, payload) =>
    unwrap(api.put(`/api/project-manager/planning/${projectId}/resources/${resourceId}`, payload), "Failed to update resource."),
  toggleArchivePlanningResource: (projectId, resourceId) =>
    unwrap(api.patch(`/api/project-manager/planning/${projectId}/resources/${resourceId}/archive`), "Failed to update resource status."),
  getPlanningBudgetSummary: (projectId) =>
    unwrap(api.get(`/api/project-manager/planning/${projectId}/budget-summary`), "Failed to load budget summary."),
  saveBudgetAllocations: (projectId, payload) =>
    unwrap(api.post(`/api/project-manager/planning/${projectId}/budget-allocations`, payload), "Failed to save budget allocations."),
  getPlanningExpenses: (projectId, params) =>
    unwrap(api.get(`/api/project-manager/planning/${projectId}/expenses`, { params }), "Failed to load planning expenses."),
  createPlanningExpense: (projectId, payload) =>
    unwrap(api.post(`/api/project-manager/planning/${projectId}/expenses`, payload), "Failed to record expense."),
  recordExpense: (payload) =>
    unwrap(api.post("/api/accountant/expenses", payload), "Failed to record expense."),
  updateProjectStatus: (projectId, payload) =>
    unwrap(api.patch(`/api/projects/${projectId}/status`, payload), "Failed to update project status."),
  updateMonitoringIssue: (projectId, issueId, payload) =>
    unwrap(api.patch(`/api/project-manager/monitoring/${projectId}/issues/${issueId}`, payload), "Failed to update issue."),
};

export default projectManagerService;
