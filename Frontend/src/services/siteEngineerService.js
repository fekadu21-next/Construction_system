import api from "./api.js";
import { authCachePrefix, fetchWithQueryCache, invalidateQueryCache, queryKey } from "../lib/queryCache.js";

const SITE_DIARY_CACHE_MS = 60000;
const siteDiaryCache = new Map();
const siteDiaryInFlight = new Map();

const ACTIVITY_LIST_CACHE_MS = 30000;
const ACTIVITY_DETAIL_CACHE_MS = 30000;
const activityListCache = new Map();
const activityListInFlight = new Map();
const activityDetailCache = new Map();
const activityDetailInFlight = new Map();

const currentToken = () => localStorage.getItem("accessToken") || "";
const invalidateEngineerCaches = () => {
  activityListCache.clear();
  activityDetailCache.clear();
  siteDiaryCache.delete(currentToken());
  invalidateQueryCache(`${authCachePrefix()}se:`);
};

export const siteEngineerService = {
  /**
   * Fetch complete Site Engineer dashboard overview
   * GET /api/site-engineer/dashboard
   */
  async getDashboardOverview({ force = false } = {}) {
    try {
      return await fetchWithQueryCache(
        queryKey("se:dashboard"),
        async () => {
          const response = await api.get("/api/site-engineer/dashboard", { forceRefresh: force });
          if (response.data && response.data.success) {
            return {
              success: true,
              data: response.data.data,
              isLive: true,
            };
          }
          return {
            success: false,
            error: "Unable to load dashboard data. Please check backend connection.",
          };
        },
        { force }
      );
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
      return await fetchWithQueryCache(queryKey("se:projects", params), async () => {
        const response = await api.get("/api/site-engineer/projects", { params });
        return {
          success: true,
          data: response.data.data,
        };
      });
    } catch (error) {
      console.error("Get projects error:", error);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load projects",
      };
    }
  },

  /**
   * Fetch milestones across the engineer's assigned projects
   * GET /api/site-engineer/projects/milestones
   */
  async getProjectMilestones(params = {}) {
    try {
      return await fetchWithQueryCache(queryKey("se:project-milestones", params), async () => {
        const response = await api.get("/api/site-engineer/projects/milestones", { params });
        return {
          success: true,
          data: response.data.data,
        };
      });
    } catch (error) {
      console.error("Get project milestones error:", error);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load project milestones",
      };
    }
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

  async getActivityAssignedWorkers(projectId = "") {
    try {
      const response = await api.get("/api/site-engineer/workforce/assigned", {
        params: projectId ? { projectId } : {},
      });
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load assigned activity workers",
      };
    }
  },

  async getActivityAssignedAttendance(projectId = "") {
    try {
      const response = await api.get("/api/site-engineer/workforce/attendance", {
        params: projectId ? { projectId } : {},
      });
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load activity attendance",
      };
    }
  },

  async getWorkforcePlanOptions(projectId = "") {
    try {
      const response = await api.get("/api/site-engineer/workforce/plan-options", {
        params: projectId ? { projectId } : {},
      });
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load workforce plan options",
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
   * Fetch daily site activities
   * GET /api/site-engineer/activities
   */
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

  async getProgressReportPreview(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/progress-reports/preview", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to generate the report summary.",
      };
    }
  },

  /**
   * Create/save a weekly or monthly progress report.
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
        error: error.response?.data?.message || "Failed to save progress report",
      };
    }
  },

  async updateProgressReport(reportId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/progress-reports/${reportId}`, payload);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update progress report",
      };
    }
  },

  async submitExistingProgressReport(reportId, payload = {}) {
    try {
      const response = await api.post(`/api/site-engineer/progress-reports/${reportId}/submit`, payload);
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

  async deleteProgressReport(reportId) {
    try {
      const response = await api.delete(`/api/site-engineer/progress-reports/${reportId}`);
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to delete draft report",
      };
    }
  },

  /**
   * Fetch allocated/approved materials for an assigned activity
   * GET /api/site-engineer/activities/:activityId/materials
   */
  async getActivityMaterials(activityId) {
    try {
      const response = await api.get(`/api/site-engineer/activities/${activityId}/materials`);
      return {
        success: true,
        data: response.data.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load activity materials",
      };
    }
  },

  /**
   * Request additional materials for an activity
   * POST /api/site-engineer/activities/:activityId/material-request
   */
  async submitActivityMaterialRequest(activityId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/activities/${activityId}/material-request`, payload);
      invalidateEngineerCaches();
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
   * Unified resource options (materials, equipment) for an activity
   * GET /api/site-engineer/activities/:activityId/resource-options
   */
  async getActivityResourceOptions(activityId) {
    try {
      const response = await api.get(`/api/site-engineer/activities/${activityId}/resource-options`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load resource options",
      };
    }
  },

  /**
   * List unified resource requests for an activity
   * GET /api/site-engineer/activities/:activityId/resource-requests
   */
  async getActivityResourceRequests(activityId) {
    try {
      const response = await api.get(`/api/site-engineer/activities/${activityId}/resource-requests`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load resource requests",
      };
    }
  },

  async getAllResourceRequests(params = {}, { force = false } = {}) {
    try {
      return await fetchWithQueryCache(
        queryKey("se:resource-requests", params),
        async () => {
          const response = await api.get("/api/site-engineer/resource-requests", {
            params,
            forceRefresh: force,
          });
          return { success: true, data: response.data.data || [] };
        },
        { force }
      );
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load resource requests",
      };
    }
  },

  /**
   * Get workforce-only resource requests raised by this Site Engineer
   * Calls: GET /api/site-engineer/resource-requests (filter type=WORKFORCE client-side)
   */
  async getSEWorkforceRequests(params = {}, { force = false } = {}) {
    const result = await this.getAllResourceRequests(params, { force });
    if (!result.success) return result;
    const requests = (result.data || []).filter((r) =>
      (r.items || []).some((item) => item.type === "WORKFORCE")
    );
    return { success: true, data: requests };
  },

  /**
   * Submit a unified resource request (material, equipment)
   * POST /api/site-engineer/activities/:activityId/resource-requests
   */
  async createActivityResourceRequest(activityId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/activities/${activityId}/resource-requests`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to submit resource request",
      };
    }
  },

  /**
   * Record material used, damaged or returned on an activity
   * POST /api/site-engineer/activities/:activityId/material-usage
   */
  async recordActivityMaterialUsage(activityId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/activities/${activityId}/material-usage`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to record material usage",
      };
    }
  },

  /**
   * Fetch all activity material requests raised by the engineer
   * GET /api/site-engineer/activity-material-requests
   */
  async getActivityMaterialRequests() {
    try {
      return await fetchWithQueryCache(queryKey("se:material-requests"), async () => {
        const response = await api.get("/api/site-engineer/activity-material-requests");
        return {
          success: true,
          data: response.data.data,
        };
      });
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load material requests",
      };
    }
  },

  async updateActivityMaterialRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/activity-material-requests/${requestId}`, payload);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update material request",
      };
    }
  },

  async cancelActivityMaterialRequest(requestId) {
    try {
      const response = await api.patch(`/api/site-engineer/activity-material-requests/${requestId}/cancel`);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to cancel material request",
      };
    }
  },

  /**
   * Fetch deliveries for the engineer's assigned projects
   * GET /api/site-engineer/material-deliveries
   */
  async getMaterialDeliveries(params = {}) {
    try {
      return await fetchWithQueryCache(queryKey("se:deliveries", params), async () => {
        const response = await api.get("/api/site-engineer/material-deliveries", { params });
        return {
          success: true,
          data: response.data.data,
        };
      });
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load deliveries",
      };
    }
  },

  /**
   * Confirm the quantities actually received for a delivery
   * POST /api/site-engineer/material-deliveries/:deliveryId/confirm
   */
  async confirmMaterialDelivery(deliveryId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/material-deliveries/${deliveryId}/confirm`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to confirm delivery",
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

  async getEquipmentWorkspace(params = {}) {
    try {
      return await fetchWithQueryCache(queryKey("se:equipment", params), async () => {
        const response = await api.get("/api/site-engineer/equipment", { params });
        return { success: true, data: response.data.data };
      });
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load equipment",
      };
    }
  },

  async updateEquipmentStatus(equipmentId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/equipment/${equipmentId}/status`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update equipment status",
      };
    }
  },

  async createEquipmentRequest(payload) {
    try {
      const response = await api.post("/api/site-engineer/equipment/requests", payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message || "Equipment request submitted for Project Manager approval",
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to submit equipment request",
      };
    }
  },

  async getMyEquipmentRequests() {
    try {
      const response = await api.get("/api/site-engineer/equipment/requests");
      return {
        success: true,
        data: response.data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load your equipment requests",
        data: [],
      };
    }
  },

  async cancelEquipmentRequest(requestId) {
    try {
      const response = await api.patch(`/api/site-engineer/equipment/requests/${requestId}/cancel`, {});
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message || "Equipment request cancelled",
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to cancel equipment request",
      };
    }
  },

  async updateEquipmentRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/equipment/requests/${requestId}`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message || "Equipment request updated",
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to update equipment request",
      };
    }
  },

  async receiveEquipmentRequest(requestId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/equipment/requests/${requestId}/receive`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message || "Equipment receipt confirmed",
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to confirm equipment receipt",
      };
    }
  },

  async getEquipmentDetails(equipmentId) {
    try {
      const response = await api.get(`/api/site-engineer/equipment/${equipmentId}/details`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to load equipment details",
      };
    }
  },

  async returnEquipment(allocationId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/equipment/allocations/${allocationId}/return`, payload);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message || "Equipment return recorded",
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to record equipment return",
      };
    }
  },

  async createEquipmentUsageLog(payload) {
    try {
      const response = await api.post("/api/site-engineer/equipment/usage-logs", payload);
      invalidateEngineerCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to log equipment usage" };
    }
  },

  async getEquipmentUsageLogs(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/equipment/usage-logs", { params });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load usage logs", data: [] };
    }
  },

  // ---------------------------------------------------------------------------
  // Activity schedule workflow
  // ---------------------------------------------------------------------------

  async getScheduleActivities(params = {}, { force = false } = {}) {
    const key = `${currentToken()}::${JSON.stringify(params)}`;
    const cached = activityListCache.get(key);
    if (!force && cached && Date.now() - cached.at < ACTIVITY_LIST_CACHE_MS) {
      return cached.result;
    }
    if (activityListInFlight.has(key)) return activityListInFlight.get(key);

    const request = (async () => {
      try {
        const response = await api.get("/api/site-engineer/activities", { params });
        const result = { success: true, data: response.data.data || [] };
        activityListCache.set(key, { result, at: Date.now() });
        return result;
      } catch (error) {
        return { success: false, error: error.response?.data?.message || "Failed to load activities." };
      } finally {
        activityListInFlight.delete(key);
      }
    })();

    activityListInFlight.set(key, request);
    return request;
  },

  async getSiteDiary({ force = false } = {}) {
    const token = currentToken();
    const cached = siteDiaryCache.get(token);
    if (!force && cached && Date.now() - cached.at < SITE_DIARY_CACHE_MS) {
      return cached.result;
    }
    if (siteDiaryInFlight.has(token)) return siteDiaryInFlight.get(token);

    const request = (async () => {
      try {
        const response = await api.get("/api/site-engineer/site-diary");
        const result = { success: true, data: response.data.data };
        siteDiaryCache.set(token, { result, at: Date.now() });
        return result;
      } catch (error) {
        return {
          success: false,
          error: error.response?.data?.message || "Failed to load your site diary.",
        };
      } finally {
        siteDiaryInFlight.delete(token);
      }
    })();

    siteDiaryInFlight.set(token, request);
    return request;
  },

  async getScheduleActivity(activityId, { force = false } = {}) {
    return fetchWithQueryCache(
      queryKey("se:activity", activityId),
      async () => {
        try {
          const response = await api.get(`/api/site-engineer/activities/${activityId}`, {
            forceRefresh: force,
          });
          return { success: true, data: response.data.data };
        } catch (error) {
          return { success: false, error: error.response?.data?.message || "Failed to load activity." };
        }
      },
      { force }
    );
  },

  async acceptActivity(activityId) {
    return this._patch(`/api/site-engineer/activities/${activityId}/accept`, {}, "Assignment accepted.");
  },

  async requestActivityClarification(activityId, payload) {
    const body = typeof payload === "string" ? { topic: "Other", question: payload } : payload;
    try {
      const response = await api.post(`/api/site-engineer/activities/${activityId}/clarifications`, body);
      invalidateEngineerCaches();
      return {
        success: true,
        data: response.data.data,
        message: response.data.message || "Clarification request sent.",
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to send clarification request.",
      };
    }
  },

  async resolveActivityClarification(activityId, clarificationId) {
    return this._patch(
      `/api/site-engineer/activities/${activityId}/clarifications/${clarificationId}/resolve`,
      {},
      "Clarification marked as resolved."
    );
  },

  async reopenActivityClarification(activityId, clarificationId, note = "") {
    return this._patch(
      `/api/site-engineer/activities/${activityId}/clarifications/${clarificationId}/reopen`,
      { note },
      "Clarification reopened."
    );
  },

  async startActivity(activityId) {
    return this._patch(`/api/site-engineer/activities/${activityId}/start`, {}, "Activity started.");
  },

  async reportActivityBlocker(activityId, reason) {
    return this._patch(
      `/api/site-engineer/activities/${activityId}/blocker`,
      { reason },
      "Blocker reported."
    );
  },

  async submitActivityForReview(activityId) {
    return this._patch(
      `/api/site-engineer/activities/${activityId}/submit-review`,
      {},
      "Activity submitted for review."
    );
  },

  async createWorkLog(activityId, payload) {
    try {
      const response = await api.post(`/api/site-engineer/activities/${activityId}/work-logs`, payload);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to record work log.",
      };
    }
  },

  async getWorkLogs(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/work-logs", { params });
      return { success: true, data: response.data.data || [] };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to load work logs." };
    }
  },

  async updateWorkLog(logId, payload) {
    try {
      const response = await api.patch(`/api/site-engineer/work-logs/${logId}`, payload);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to update work log." };
    }
  },

  async submitWorkLog(logId, payload = {}) {
    try {
      const response = await api.post(`/api/site-engineer/work-logs/${logId}/submit`, payload);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to submit work log." };
    }
  },

  async deleteWorkLog(logId) {
    try {
      const response = await api.delete(`/api/site-engineer/work-logs/${logId}`);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to delete work log." };
    }
  },

  async getWorkReports(params = {}) {
    try {
      const response = await api.get("/api/site-engineer/work-reports", { params });
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to load work reports." };
    }
  },

  async savePeriodNote(payload) {
    try {
      const response = await api.post("/api/site-engineer/period-notes", payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to save notes." };
    }
  },

  async getProjectSchedule(projectId) {
    try {
      const response = await api.get(`/api/site-engineer/projects/${projectId}/schedule`);
      return { success: true, data: response.data.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || "Failed to load project schedule." };
    }
  },

  async _patch(url, payload, fallbackMessage) {
    try {
      const response = await api.patch(url, payload);
      invalidateEngineerCaches();
      return { success: true, data: response.data.data, message: response.data.message || fallbackMessage };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || fallbackMessage };
    }
  },
};
