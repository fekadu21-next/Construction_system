import api from "./api.js";
import { initialProjectManagerData } from "../data/projectManagerMockData.js";

const STORAGE_KEY = "buildmanage_pm_data_v1";

// Helper to get stored or fresh PM data from localStorage fallback
function getStoredFallbackData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn("Could not read PM fallback data from localStorage:", e);
  }
  return initialProjectManagerData;
}

// Helper to persist PM fallback data
function saveStoredFallbackData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn("Could not write PM fallback data to localStorage:", e);
  }
}

export const projectManagerService = {
  /**
   * Fetch complete Project Manager dashboard overview
   * Connects to backend API: GET /api/project-manager/dashboard
   * Falls back gracefully to cached/mock data if API is unreachable.
   */
  async getDashboardOverview() {
    try {
      const response = await api.get("/api/project-manager/dashboard");
      if (response.data && response.data.success) {
        const payload = response.data.data;
        // Keep fallback store fresh
        saveStoredFallbackData(payload);
        return {
          success: true,
          data: payload,
          isLive: true,
        };
      }
    } catch (apiError) {
      console.warn("Live PM dashboard API fetch failed, falling back to cached/mock store:", apiError?.message);
    }

    // Graceful fallback
    const fallbackData = getStoredFallbackData();
    const assignedProjects = fallbackData.projects?.length || 0;
    const projectsInProgress = (fallbackData.projects || []).filter((p) => p.status === "IN_PROGRESS").length;
    const delayedProjects = (fallbackData.projects || []).filter(
      (p) => p.status === "DELAYED" || p.scheduleStatus === "Delayed" || p.status === "ON_HOLD"
    ).length;
    const pendingApprovals = (fallbackData.pendingMaterialRequests || []).filter((r) => r.status === "PENDING").length;

    const statusCounts = {
      PLANNED: (fallbackData.projects || []).filter((p) => p.status === "PLANNED").length,
      IN_PROGRESS: projectsInProgress,
      ON_HOLD: (fallbackData.projects || []).filter((p) => p.status === "ON_HOLD").length,
      COMPLETED: (fallbackData.projects || []).filter((p) => p.status === "COMPLETED").length,
      DELAYED: delayedProjects,
    };

    const totalPlanned = (fallbackData.projects || []).reduce((acc, p) => acc + (p.plannedBudget || 0), 0);
    const totalActual = (fallbackData.projects || []).reduce((acc, p) => acc + (p.actualExpenditure || 0), 0);
    const totalRemaining = Math.max(0, totalPlanned - totalActual);
    const utilization = totalPlanned > 0 ? parseFloat(((totalActual / totalPlanned) * 100).toFixed(1)) : 0;

    return {
      success: true,
      data: {
        ...fallbackData,
        summaryMetrics: fallbackData.summaryMetrics || {
          assignedProjects,
          projectsInProgress,
          delayedProjects,
          pendingApprovals,
        },
        statusCounts: fallbackData.statusCounts || statusCounts,
        budgetOverview: fallbackData.budgetOverview || {
          totalPlannedBudget: totalPlanned,
          actualExpenditure: totalActual,
          remainingBudget: totalRemaining,
          utilizationPercentage: utilization,
          currency: "ETB",
          projectComparisons: (fallbackData.projects || []).map((p) => ({
            id: p.id,
            code: p.projectCode,
            name: p.projectName,
            shortName: (p.projectName || "").split(" ").slice(0, 2).join(" "),
            plannedBudget: p.plannedBudget,
            actualExpenditure: p.actualExpenditure,
            remaining: Math.max(0, (p.plannedBudget || 0) - (p.actualExpenditure || 0)),
            utilization:
              p.plannedBudget > 0 ? parseFloat((((p.actualExpenditure || 0) / p.plannedBudget) * 100).toFixed(1)) : 0,
          })),
        },
      },
      isLive: false,
    };
  },

  /**
   * Approve a material request
   * Calls: PATCH /api/project-manager/material-requests/:id/approve
   */
  async approveMaterialRequest(requestId, notes = "") {
    try {
      const response = await api.patch(`/api/project-manager/material-requests/${requestId}/approve`, {
        reviewNotes: notes,
        approvalNotes: notes,
      });

      return response.data;
    } catch (apiError) {
      return {
        success: false,
        message: apiError.response?.data?.message || apiError.message || "Failed to approve material request",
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
        rejectionReason: reason,
      });

      return response.data;
    } catch (apiError) {
      return {
        success: false,
        message: apiError.response?.data?.message || apiError.message || "Failed to reject material request",
      };
    }
  },

  /**
   * Get single material request details
   * Calls: GET /api/project-manager/material-requests/:id
   */
  async getMaterialRequestById(requestId) {
    try {
      const response = await api.get(`/api/project-manager/material-requests/${requestId}`);
      return response.data;
    } catch (apiError) {
      return {
        success: false,
        message: apiError.response?.data?.message || apiError.message || "Failed to fetch material request details",
      };
    }
  },

  /**
   * Review a site engineer progress report
   * Calls: PATCH /api/project-manager/progress-reports/:id/review
   */
  async reviewProgressReport(reportId, reviewNotes = "") {
    try {
      const response = await api.patch(`/api/project-manager/progress-reports/${reportId}/review`, {
        reviewNotes,
        status: "REVIEWED",
      });

      if (response.data && response.data.success) {
        return {
          success: true,
          message: response.data.message || "Progress report reviewed and acknowledged.",
          data: response.data.data,
        };
      }
    } catch (apiError) {
      console.warn("Backend report review call failed, attempting fallback update:", apiError?.message);
    }

    // Fallback store update
    const data = getStoredFallbackData();
    const index = (data.recentProgressReports || []).findIndex((r) => r.id === reportId);
    if (index !== -1) {
      const updated = {
        ...data.recentProgressReports[index],
        reviewStatus: "Reviewed",
        status: "REVIEWED",
        reviewedAt: new Date().toISOString(),
        reviewerNotes: reviewNotes,
      };
      data.recentProgressReports[index] = updated;
      saveStoredFallbackData(data);
      return {
        success: true,
        message: "Progress report reviewed and acknowledged (offline mode).",
        data: updated,
      };
    }

    return { success: false, error: "Progress report not found." };
  },

  /**
   * Get paginated assigned projects
   * Calls: GET /api/project-manager/projects
   */
  async getProjects(params = {}) {
    try {
      const response = await api.get("/api/project-manager/projects", { params });
      return response.data;
    } catch {
      const overview = await this.getDashboardOverview();
      return {
        success: true,
        data: {
          projects: overview.data?.projects || [],
          total: overview.data?.projects?.length || 0,
        },
      };
    }
  },

  /**
   * Get single project details with milestones and expenses
   * Calls: GET /api/project-manager/projects/:id
   */
  async getProjectById(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}`);
      return response.data;
    } catch {
      const overview = await this.getDashboardOverview();
      const project = overview.data?.projects?.find((p) => p.id === projectId);
      return { success: !!project, data: project };
    }
  },

  /**
   * Get project milestones
   * Calls: GET /api/project-manager/projects/:id/milestones
   */
  async getProjectMilestones(projectId) {
    try {
      const response = await api.get(`/api/project-manager/projects/${projectId}/milestones`);
      return response.data;
    } catch {
      const overview = await this.getDashboardOverview();
      const milestones = (overview.data?.upcomingMilestones || []).filter((m) => m.projectId === projectId);
      return { success: true, data: milestones };
    }
  },

  /**
   * Update milestone status / progress
   * Calls: PATCH /api/project-manager/milestones/:id
   */
  async updateMilestone(milestoneId, data) {
    try {
      const response = await api.patch(`/api/project-manager/milestones/${milestoneId}`, data);
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || err.message };
    }
  },

  /**
   * Get progress reports
   * Calls: GET /api/project-manager/progress-reports
   */
  async getProgressReports(params = {}) {
    try {
      const response = await api.get("/api/project-manager/progress-reports", { params });
      return response.data;
    } catch {
      const overview = await this.getDashboardOverview();
      return {
        success: true,
        data: {
          reports: overview.data?.recentProgressReports || [],
          total: overview.data?.recentProgressReports?.length || 0,
        },
      };
    }
  },

  /**
   * Get material requests
   * Calls: GET /api/project-manager/material-requests
   */
  async getMaterialRequests(params = {}) {
    try {
      const response = await api.get("/api/project-manager/material-requests", { params });
      return response.data;
    } catch {
      const overview = await this.getDashboardOverview();
      return {
        success: true,
        data: {
          requests: overview.data?.pendingMaterialRequests || [],
          total: overview.data?.pendingMaterialRequests?.length || 0,
        },
      };
    }
  },

  /**
   * Get budget and expense summary & dashboard data
   * Calls: GET /api/project-manager/budget
   */
  async getBudgetSummary(params = {}) {
    try {
      const response = await api.get("/api/project-manager/budget", { params });
      return response.data;
    } catch (err) {
      console.warn("API getBudgetSummary failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load budget data",
        data: null,
      };
    }
  },

  /**
   * Get detailed single project budget breakdown
   * Calls: GET /api/project-manager/budget/projects/:projectId
   */
  async getProjectBudgetDetails(projectId) {
    try {
      const response = await api.get(`/api/project-manager/budget/projects/${projectId}`);
      return response.data;
    } catch (err) {
      console.warn("API getProjectBudgetDetails failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load project budget details",
        data: null,
      };
    }
  },

  /**
   * Get searchable & paginated expenses ledger
   * Calls: GET /api/project-manager/budget/expenses
   */
  async getBudgetExpenses(params = {}) {
    try {
      const response = await api.get("/api/project-manager/budget/expenses", { params });
      return response.data;
    } catch (err) {
      console.warn("API getBudgetExpenses failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load expenses",
        data: { expenses: [], pagination: { total: 0, page: 1, limit: 10, totalPages: 1 } },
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
      console.warn("API getBudgetAdjustmentRequests failed:", err.message);
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to load adjustment requests",
        data: [],
      };
    }
  },

  /**
   * Submit new budget adjustment request
   * Calls: POST /api/project-manager/budget/adjustment-requests
   */
  async submitBudgetAdjustmentRequest(data) {
    try {
      const response = await api.post("/api/project-manager/budget/adjustment-requests", data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to submit adjustment request",
      };
    }
  },

  /**
   * Get reports and analytics summary
   * Calls: GET /api/project-manager/reports
   */
  async getReportsAnalytics(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports", { params });
      return response.data;
    } catch {
      const overview = await this.getDashboardOverview();
      return { success: true, data: overview.data };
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
   * Get project tasks (Feature 1: Tasks & Assignments)
   * Calls: GET /api/project-manager/tasks
   */
  async getTasks(params = {}) {
    try {
      const response = await api.get("/api/project-manager/tasks", { params });
      return response.data;
    } catch (err) {
      console.warn("API getTasks failed, returning fallback empty list:", err.message);
      return {
        success: true,
        data: { tasks: [], total: 0, page: 1, limit: 50, projects: [] },
      };
    }
  },

  /**
   * Get assignees for task creation
   * Calls: GET /api/project-manager/tasks/assignees
   */
  async getAssignees(projectId = "") {
    try {
      const response = await api.get("/api/project-manager/tasks/assignees", {
        params: projectId ? { projectId } : {},
      });
      return response.data;
    } catch (err) {
      console.warn("API getAssignees failed:", err.message);
      return { success: true, data: { users: [], employees: [] } };
    }
  },

  /**
   * Create task
   * Calls: POST /api/project-manager/tasks
   */
  async createTask(taskData) {
    try {
      const response = await api.post("/api/project-manager/tasks", taskData);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to create task",
      };
    }
  },

  /**
   * Update task
   * Calls: PATCH /api/project-manager/tasks/:taskId
   */
  async updateTask(taskId, updateData) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}`, updateData);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to update task",
      };
    }
  },

  /**
   * Delete task
   * Calls: DELETE /api/project-manager/tasks/:taskId
   */
  async deleteTask(taskId) {
    try {
      const response = await api.delete(`/api/project-manager/tasks/${taskId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to delete task",
      };
    }
  },

  /**
   * Get single task details
   * Calls: GET /api/project-manager/tasks/:taskId
   */
  async getTaskById(taskId) {
    try {
      const response = await api.get(`/api/project-manager/tasks/${taskId}`);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to fetch task details",
      };
    }
  },

  /**
   * Reassign task
   * Calls: PATCH /api/project-manager/tasks/:taskId/reassign
   */
  async reassignTask(taskId, data) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}/reassign`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to reassign task",
      };
    }
  },

  /**
   * Review task completion (Approve or Request Revision)
   * Calls: PATCH /api/project-manager/tasks/:taskId/review
   */
  async reviewTask(taskId, data) {
    try {
      const response = await api.patch(`/api/project-manager/tasks/${taskId}/review`, data);
      return response.data;
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.message || "Failed to review task",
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
        message: err.response?.data?.message || err.message || "Failed to cancel task",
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
        message: err.response?.data?.message || err.message || "Failed to add attachment",
      };
    }
  },

  /**
   * Get workforce overview (Feature 2)
   * Calls: GET /api/project-manager/workforce
   */
  async getWorkforce(params = {}) {
    try {
      const response = await api.get("/api/project-manager/workforce", { params });
      return response.data;
    } catch (err) {
      console.warn("API getWorkforce failed:", err.message);
      return {
        success: true,
        data: {
          workers: [],
          summary: { totalWorkers: 0, activeOnSiteToday: 0, onLeaveToday: 0, availableOffDuty: 0, tradesCount: 0, tradeBreakdown: {} },
          projects: [],
        },
      };
    }
  },

  /**
   * Get AI insights (Feature 3)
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
   * Get material usage & tracking dashboard data (Feature 4)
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
   * Get detailed material drawer information (delivery, consumption, requests, adjustments)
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
   * Get procurement deliveries list (Read-only for Project Manager)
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
   * Reset fallback store to initial demo state
   */
  async resetMockData() {
    localStorage.removeItem(STORAGE_KEY);
    return { success: true, message: "PM fallback data reset to default successfully." };
  },
  /**
   * Project Schedule & Milestones Module APIs
   */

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
        error: err.response?.data?.message || err.message || 'Failed to submit Site Engineer request',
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
        error: err.response?.data?.message || err.message || 'Failed to fetch staff requests',
      };
    }
  },
};

