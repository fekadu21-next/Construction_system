import api from "./api.js";
import { authCachePrefix, fetchWithQueryCache, invalidateQueryCache, queryKey } from "../lib/queryCache.js";

// Reference fallback data kept locally so offline API failures never throw
// a ReferenceError (the previous version referenced an undefined identifier).
const initialProjectManagerData = {
  projects: [],
  siteEngineerRequests: [],
};

const STORAGE_KEY = "buildmanage_pm_data_v1";
const DASHBOARD_CACHE_KEY = "buildmanage_pm_dashboard_cache_v2";
const DASHBOARD_FRESH_MS = 5 * 60 * 1000; // 5 minutes, matching backend cache TTL

const inFlightGets = new Map();
let dashboardInFlight = null;

function currentUserId() {
  const token = localStorage.getItem("accessToken") || "";
  try {
    const payload = token.split(".")[1];
    if (!payload) return "";
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return json.userId || json.id || "";
  } catch {
    return "";
  }
}

function readDashboardCache(userId) {
  try {
    const raw = localStorage.getItem(DASHBOARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.userId === userId ? parsed : null;
  } catch {
    return null;
  }
}

function writeDashboardCache(userId, data) {
  try {
    localStorage.setItem(
      DASHBOARD_CACHE_KEY,
      JSON.stringify({ userId, data, at: Date.now() })
    );
  } catch (e) {
    console.warn("Could not cache PM dashboard data:", e);
  }
}

const invalidatePmCaches = () => {
  invalidateQueryCache(`${authCachePrefix()}pm:`);
  try {
    localStorage.removeItem(DASHBOARD_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
};

async function dedupeGet(url, params, fallbackMessage, { force = false } = {}) {
  const token = localStorage.getItem("accessToken") || "";
  const key = `${token}::${url}::${JSON.stringify(params || {})}`;
  if (!force && inFlightGets.has(key)) return inFlightGets.get(key);

  const request = (async () => {
    try {
      const response = await api.get(url, { params, forceRefresh: force });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || fallbackMessage };
    } finally {
      inFlightGets.delete(key);
    }
  })();

  inFlightGets.set(key, request);
  return request;
}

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
  async getDashboardOverview({ force = false } = {}) {
    const userId = currentUserId();
    const cached = readDashboardCache(userId);

    if (!force && cached && Date.now() - cached.at < DASHBOARD_FRESH_MS) {
      return { success: true, data: cached.data, fromCache: true, cachedAt: cached.at };
    }
    if (dashboardInFlight) return dashboardInFlight;

    dashboardInFlight = (async () => {
      try {
        // forceRefresh only bypasses backend cache when the user explicitly
        // requests a refresh; normal loads let the backend cache serve warm data.
        const response = await api.get("/api/project-manager/dashboard", { forceRefresh: force });
        if (response.data && response.data.success) {
          writeDashboardCache(userId, response.data.data);
          return { success: true, data: response.data.data, isLive: true };
        }
        throw new Error("Unexpected dashboard response.");
      } catch (apiError) {
        const offline = !apiError.response;
        if (cached) {
          return {
            success: true,
            data: cached.data,
            isStale: true,
            cachedAt: cached.at,
            offline,
          };
        }
        return {
          success: false,
          offline,
          error: offline
            ? "You appear to be offline. Reconnect and retry to load your overview."
            : apiError.response?.data?.message || "Unable to load the Project Manager overview.",
        };
      } finally {
        dashboardInFlight = null;
      }
    })();

    return dashboardInFlight;
  },

  /**
   * Get paginated assigned projects
   * Calls: GET /api/project-manager/projects
   */
  async getProjects(params = {}) {
    const { force = false, ...queryParams } = params;
    try {
      return await fetchWithQueryCache(
        queryKey("pm:projects", queryParams),
        async () => {
          const response = await api.get("/api/project-manager/projects", { params: queryParams });
          return response.data;
        },
        { force }
      );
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
   * Manually place a project on hold or resume automatic status
   * Calls: PATCH /api/project-manager/projects/:id/status
   */
  async updateProjectStatus(projectId, status) {
    try {
      const response = await api.patch(`/api/project-manager/projects/${projectId}/status`, { status });
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to update project status.",
      };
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
   * Get budget and expense summary
   * Calls: GET /api/project-manager/budget
   */
  async getBudgetSummary(params = {}) {
    try {
      return await fetchWithQueryCache(queryKey("pm:budget", params), async () => {
        const response = await api.get("/api/project-manager/budget", { params });
        return response.data;
      });
    } catch {
      const overview = await this.getDashboardOverview();
      const comparisons = overview.data?.budgetOverview?.projectComparisons || [];
      const project = params.projectId
        ? comparisons.find((item) => item.id === params.projectId)
        : null;
      if (!project && params.projectId) {
        return { success: false, error: "Unable to load budget data while offline." };
      }
      const totalBudget = project ? project.plannedBudget : overview.data?.budgetOverview?.totalPlannedBudget || 0;
      const actualExpenses = project ? project.actualExpenditure : overview.data?.budgetOverview?.actualExpenditure || 0;
      return {
        success: true,
        data: {
          project: project
            ? {
                id: project.id,
                name: project.name,
                code: project.code,
                budget: totalBudget,
                currency: overview.data?.budgetOverview?.currency || "ETB",
              }
            : null,
          summary: {
            totalBudget,
            totalAllocated: totalBudget,
            hasCategoryAllocations: false,
            actualExpenses,
            remainingBudget: Math.max(0, totalBudget - actualExpenses),
            utilizationPercentage: totalBudget > 0 ? Math.round((actualExpenses / totalBudget) * 1000) / 10 : 0,
            currency: overview.data?.budgetOverview?.currency || "ETB",
          },
          categoryBreakdown: [],
          expenseLedger: { expenses: [], total: 0 },
          budgetSummary: overview.data?.budgetOverview,
        },
      };
    }
  },

  /**
   * Allocate or reallocate a project budget
   * Calls: POST /api/project-manager/budget/allocations
   */
  async saveBudgetAllocation({ projectId, categories, note = "" }) {
    try {
      const response = await api.post("/api/project-manager/budget/allocations", {
        projectId,
        categories,
        note,
      });
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Budget saved successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to save the budget allocation.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to save the budget allocation.",
      };
    }
  },

  /**
   * Set the initial project budget (once per project)
   * Calls: POST /api/project-manager/budget/set
   */
  async setProjectBudget({ projectId, totalBudget, allocations, description = "" }) {
    try {
      const response = await api.post("/api/project-manager/budget/set", {
        projectId,
        totalBudget,
        allocations,
        description,
      });
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Budget set successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to set the project budget.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to set the project budget.",
      };
    }
  },

  /**
   * Adjust an existing project budget (increase / decrease / reallocate)
   * Calls: POST /api/project-manager/budget/adjust
   */
  async adjustProjectBudget({ projectId, mode, category, toCategory, amount, reason }) {
    try {
      const response = await api.post("/api/project-manager/budget/adjust", {
        projectId,
        mode,
        category,
        toCategory,
        amount,
        reason,
      });
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Budget adjusted successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to adjust the project budget.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to adjust the project budget.",
      };
    }
  },

  /**
   * Transfer funds from Contingency to another category
   * Calls: POST /api/project-manager/budget/transfer-contingency
   */
  async transferBudgetContingency({ projectId, toCategory, amount, reason }) {
    try {
      const response = await api.post("/api/project-manager/budget/transfer-contingency", {
        projectId,
        toCategory,
        amount,
        reason,
      });
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Contingency transferred successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to transfer contingency.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to transfer contingency.",
      };
    }
  },

  /**
   * Add a manual Other expense
   * Calls: POST /api/project-manager/budget/other-expenses
   */
  async addOtherExpense(payload) {
    try {
      const response = await api.post("/api/project-manager/budget/other-expenses", payload);
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Other expense recorded successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to record the expense.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to record the expense.",
      };
    }
  },

  /**
   * Edit a manual Other expense
   * Calls: PATCH /api/project-manager/budget/other-expenses/:expenseId
   */
  async editOtherExpense(expenseId, payload) {
    try {
      const response = await api.patch(
        `/api/project-manager/budget/other-expenses/${expenseId}`,
        payload
      );
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Expense updated successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to update the expense.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to update the expense.",
      };
    }
  },

  /**
   * Reverse a manual Other expense
   * Calls: POST /api/project-manager/budget/other-expenses/:expenseId/reverse
   */
  async reverseOtherExpense(expenseId, reason) {
    try {
      const response = await api.post(
        `/api/project-manager/budget/other-expenses/${expenseId}/reverse`,
        { reason }
      );
      if (response.data?.success) {
        invalidatePmCaches();
        return {
          success: true,
          message: response.data.message || "Expense reversed successfully.",
          data: response.data.data,
        };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to reverse the expense.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to reverse the expense.",
      };
    }
  },

  /**
   * Get reports and analytics summary
   * Calls: GET /api/project-manager/reports
   */
  async getReportsAnalytics(params = {}) {
    try {
      return await fetchWithQueryCache(queryKey("pm:reports", params), async () => {
        const response = await api.get("/api/project-manager/reports", { params });
        return response.data;
      });
    } catch {
      const overview = await this.getDashboardOverview();
      return { success: true, data: overview.data };
    }
  },

  /**
   * Get report filter options (activities + default project date range)
   * Calls: GET /api/project-manager/reports/options
   */
  async getReportOptions(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/options", { params });
      if (response.data?.success) {
        return { success: true, data: response.data.data };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to load report filter options.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to load report filter options.",
      };
    }
  },

  /**
   * Generate a project report snapshot
   * Calls: GET /api/project-manager/reports/generate
   */
  async generateProjectReport(params = {}) {
    try {
      const response = await api.get("/api/project-manager/reports/generate", { params });
      if (response.data?.success) {
        return { success: true, data: response.data.data };
      }
      return {
        success: false,
        error: response.data?.message || "Unable to generate the report.",
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Unable to generate the report.",
      };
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
   * Get workforce overview (Feature 2)
   * Calls: GET /api/project-manager/workforce
   */
  async getWorkforceOverview(params = {}) {
    return fetchWithQueryCache(queryKey("pm:workforce", params), () =>
      dedupeGet(
        "/api/project-manager/workforce/overview",
        params,
        "Failed to load workforce."
      )
    );
  },

  async getWorkforcePlanOptions(projectId) {
    try {
      const response = await api.get("/api/project-manager/workforce/plan-options", {
        params: { projectId },
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load the project workforce plan." };
    }
  },

  async createWorkforcePlanItem(payload) {
    try {
      const response = await api.post("/api/project-manager/workforce/plan", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to add workforce plan line." };
    }
  },

  async updateWorkforcePlanItem(planItemId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/workforce/plan/${planItemId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update workforce plan." };
    }
  },

  async deleteWorkforcePlanItem(planItemId) {
    try {
      const response = await api.delete(`/api/project-manager/workforce/plan/${planItemId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to remove workforce plan line." };
    }
  },

  async decideWorkforceRegistration(registrationId, payload) {
    try {
      const response = await api.patch(
        `/api/project-manager/workforce/registrations/${registrationId}/decision`,
        payload
      );
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review workforce registration." };
    }
  },

  async getWorkforcePlanItems(projectId) {
    try {
      const response = await api.get("/api/project-manager/workforce/plan-items", {
        params: { projectId },
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load workforce plan items." };
    }
  },

  async listWorkforceAssignments(projectId, filters = {}) {
    try {
      const response = await api.get("/api/project-manager/workforce/assignments", {
        params: { projectId, ...filters },
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load workforce assignments." };
    }
  },

  async createWorkforceAssignment(projectId, payload) {
    try {
      const response = await api.post("/api/project-manager/workforce/assignments", payload, {
        params: { projectId },
      });
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to assign worker." };
    }
  },

  async updateWorkforceAssignment(assignmentId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/workforce/assignments/${assignmentId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update assignment." };
    }
  },

  async deleteWorkforceAssignment(assignmentId) {
    try {
      const response = await api.delete(`/api/project-manager/workforce/assignments/${assignmentId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to remove assignment." };
    }
  },

  async listWorkforceResourceRequests(projectId, filters = {}) {
    try {
      const response = await api.get("/api/project-manager/workforce/requests", {
        params: { projectId, ...filters },
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load workforce requests." };
    }
  },

  async createHrWorkforceRequest(projectId, payload) {
    try {
      const response = await api.post("/api/project-manager/workforce/requests", payload, {
        params: { projectId },
      });
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to send workforce request to HR." };
    }
  },

  async decideWorkforceResourceRequest(requestId, projectId, payload) {
    try {
      const response = await api.patch(
        `/api/project-manager/workforce/requests/${requestId}/decision`,
        payload,
        { params: { projectId } }
      );
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review workforce request." };
    }
  },

  async getWorkforceAttendance(projectId, filters = {}) {
    try {
      const response = await api.get("/api/project-manager/workforce/attendance", {
        params: { projectId, ...filters },
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load attendance." };
    }
  },

  async getEquipmentOverview(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment", params), () =>
      dedupeGet(
        "/api/project-manager/equipment/overview",
        params,
        "Failed to load equipment."
      )
    );
  },

  async getEquipmentPlanOptions(projectId) {
    try {
      const response = await api.get("/api/project-manager/equipment/plan-options", {
        params: { projectId },
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load the project equipment plan." };
    }
  },

  async createEquipmentPlanItem(payload) {
    try {
      const response = await api.post("/api/project-manager/equipment/plan", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to add equipment plan line." };
    }
  },

  async updateEquipmentPlanItem(planItemId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/plan/${planItemId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update equipment plan." };
    }
  },

  async deleteEquipmentPlanItem(planItemId) {
    try {
      const response = await api.delete(`/api/project-manager/equipment/plan/${planItemId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to remove equipment plan line." };
    }
  },

  async getEquipmentDetail(equipmentId) {
    try {
      const response = await api.get(`/api/project-manager/equipment/${equipmentId}`);
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load equipment details." };
    }
  },

  async getEquipmentRequestsForReview(params = {}) {
    try {
      const response = await api.get("/api/project-manager/equipment/requests", { params });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load equipment requests.", data: [] };
    }
  },

  async reviewEquipmentRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/requests/${requestId}/review`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review equipment request." };
    }
  },

  async getEquipmentWorkspace(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment-workspace", params), () =>
      dedupeGet("/api/project-manager/equipment/workspace", params, "Failed to load equipment workspace.")
    );
  },

  async listEquipmentInventory(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment-inventory", params), () =>
      dedupeGet("/api/project-manager/equipment/inventory", params, "Failed to load equipment inventory.")
    );
  },

  async registerEquipment(payload) {
    try {
      const response = await api.post("/api/project-manager/equipment", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to register equipment." };
    }
  },

  async updateEquipment(equipmentId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/${equipmentId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update equipment." };
    }
  },

  async getEquipmentFullDetail(equipmentId) {
    try {
      const response = await api.get(`/api/project-manager/equipment/${equipmentId}/full`);
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load equipment details." };
    }
  },

  async listEquipmentAllocations(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment-allocations", params), () =>
      dedupeGet("/api/project-manager/equipment/allocations", params, "Failed to load equipment allocations.")
    );
  },

  async createEquipmentAllocation(payload) {
    try {
      const response = await api.post("/api/project-manager/equipment/allocations", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to allocate equipment." };
    }
  },

  async reassignEquipmentAllocation(allocationId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/allocations/${allocationId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to reassign equipment." };
    }
  },

  async releaseEquipmentAllocation(allocationId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/allocations/${allocationId}/release`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to release equipment." };
    }
  },

  async listEquipmentUsageLogs(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment-usage", params), () =>
      dedupeGet("/api/project-manager/equipment/usage-logs", params, "Failed to load equipment usage logs.")
    );
  },

  async listEquipmentMaintenances(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment-maintenances", params), () =>
      dedupeGet("/api/project-manager/equipment/maintenances", params, "Failed to load equipment maintenance records.")
    );
  },

  async createEquipmentMaintenance(payload) {
    try {
      const response = await api.post("/api/project-manager/equipment/maintenances", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to record maintenance." };
    }
  },

  async resolveEquipmentMaintenance(maintenanceId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/maintenances/${maintenanceId}/resolve`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to resolve maintenance." };
    }
  },

  async getEquipmentCosts(params = {}) {
    return fetchWithQueryCache(queryKey("pm:equipment-costs", params), () =>
      dedupeGet("/api/project-manager/equipment/costs", params, "Failed to load equipment costs.")
    );
  },

  async updateEquipmentPlanActual(planItemId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/equipment/plan/${planItemId}/actual`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update actual cost." };
    }
  },

  /**
   * Get AI insights (Feature 3)
   * Calls: GET /api/project-manager/ai-insights
   */
  async getAiInsights(params = {}) {
    try {
      return await fetchWithQueryCache(queryKey("pm:ai-insights", params), async () => {
        const response = await api.get("/api/project-manager/ai-insights", { params });
        return response.data;
      });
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
   * Get Site Engineer staffing requests submitted by the PM
   * Calls: GET /api/project-manager/site-engineer-requests
   */
  async getSiteEngineerRequests(params = {}) {
    const result = await dedupeGet(
      "/api/project-manager/site-engineer-requests",
      params,
      "Failed to load site engineer requests."
    );
    if (result?.success) {
      return result;
    }

    const fallbackData = getStoredFallbackData();
    const allRequests = fallbackData.siteEngineerRequests || initialProjectManagerData.siteEngineerRequests || [];
    const status = params.status || "ALL";
    const search = (params.search || "").toLowerCase().trim();
    const projectId = params.projectId || "";

    const baseFiltered = projectId ? allRequests.filter((r) => r.projectId === projectId) : allRequests;
    const counts = {
      ALL: baseFiltered.length,
      PENDING: baseFiltered.filter((r) => r.status === "PENDING").length,
      APPROVED: baseFiltered.filter((r) => r.status === "APPROVED").length,
      REJECTED: baseFiltered.filter((r) => r.status === "REJECTED").length,
    };

    const requests = baseFiltered.filter((r) => {
      const matchStatus = status === "ALL" || r.status === status;
      const matchSearch =
        !search ||
        (r.requestNumber || "").toLowerCase().includes(search) ||
        (r.projectName || "").toLowerCase().includes(search) ||
        (r.projectCode || "").toLowerCase().includes(search) ||
        (r.requiredSkills || "").toLowerCase().includes(search) ||
        (r.reason || "").toLowerCase().includes(search);
      return matchStatus && matchSearch;
    });

    return {
      success: true,
      data: {
        requests,
        total: requests.length,
        counts,
      },
    };
  },

  /**
   * Submit a request for additional Site Engineers to the General Manager
   * Calls: POST /api/project-manager/site-engineer-requests
   */
  async createSiteEngineerRequest({ projectId, projectName, projectCode, numberOfEngineers, requiredSkills, reason }) {
    try {
      const response = await api.post("/api/project-manager/site-engineer-requests", {
        projectId,
        numberOfEngineers: parseInt(numberOfEngineers, 10),
        requiredSkills,
        reason,
      });
      if (response.data?.success) {
        return response.data;
      }
    } catch (err) {
      if (err.response?.status && err.response.status >= 400 && err.response.status < 500) {
        return {
          success: false,
          message: err.response?.data?.message || "Invalid site engineer request",
        };
      }
      console.warn("API createSiteEngineerRequest failed, storing in fallback:", err.message);
    }

    const data = getStoredFallbackData();
    const existing = data.siteEngineerRequests || initialProjectManagerData.siteEngineerRequests || [];
    const nextNum = String(existing.length + 1).padStart(3, "0");
    const created = {
      id: `ser-${Date.now()}`,
      requestNumber: `SER-${new Date().getFullYear()}-${nextNum}`,
      projectId,
      projectName: projectName || "Project",
      projectCode: projectCode || "",
      numberOfEngineers: parseInt(numberOfEngineers, 10),
      requiredSkills,
      reason,
      status: "PENDING",
      reviewNotes: "",
      reviewedByName: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    };
    data.siteEngineerRequests = [created, ...existing];
    saveStoredFallbackData(data);

    return {
      success: true,
      message: `Request ${created.requestNumber} submitted to General Manager for approval.`,
      data: created,
    };
  },

  // ---------------------------------------------------------------------------
  // Project Schedule: milestones, activities, work logs & reports
  // ---------------------------------------------------------------------------

  async getScheduleMilestones(params = {}, { force = false } = {}) {
    return fetchWithQueryCache(
      queryKey("pm:milestones", params),
      () => dedupeGet("/api/project-manager/schedule/milestones", params, "Failed to load milestones.", { force }),
      { force }
    );
  },

  async createMilestone(payload) {
    try {
      const response = await api.post("/api/project-manager/milestones", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to create milestone." };
    }
  },

  async updateMilestoneRecord(milestoneId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/milestones/${milestoneId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update milestone." };
    }
  },

  async deleteMilestoneRecord(milestoneId) {
    try {
      const response = await api.delete(`/api/project-manager/milestones/${milestoneId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to delete milestone." };
    }
  },

  async getScheduleActivities(params = {}) {
    return fetchWithQueryCache(queryKey("pm:activities", params), () =>
      dedupeGet("/api/project-manager/activities", params, "Failed to load activities.")
    );
  },

  async getScheduleActivity(activityId, { force = false } = {}) {
    return fetchWithQueryCache(
      queryKey("pm:activity", activityId),
      async () => {
        try {
          const response = await api.get(`/api/project-manager/activities/${activityId}`, {
            forceRefresh: force,
          });
          return response.data;
        } catch (err) {
          return { success: false, error: err.response?.data?.message || "Failed to load activity." };
        }
      },
      { force }
    );
  },

  async getScheduleAssignees(params = {}, { force = false } = {}) {
    return fetchWithQueryCache(
      queryKey("pm:assignees", params),
      () => dedupeGet("/api/project-manager/activities/assignees", params, "Failed to load assignees.", { force }),
      { force }
    );
  },

  async createScheduleActivity(payload) {
    try {
      const response = await api.post("/api/project-manager/activities", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to create activity." };
    }
  },

  async updateScheduleActivity(activityId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/activities/${activityId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update activity." };
    }
  },

  async deleteScheduleActivity(activityId) {
    try {
      const response = await api.delete(`/api/project-manager/activities/${activityId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to delete activity." };
    }
  },

  async cancelScheduleActivity(activityId, reason) {
    try {
      const response = await api.patch(`/api/project-manager/activities/${activityId}/cancel`, { reason });
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to cancel activity." };
    }
  },

  async verifyActivityCompletion(activityId, payload = {}) {
    try {
      const response = await api.patch(
        `/api/project-manager/activities/${activityId}/verify-completion`,
        payload
      );
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to verify completion." };
    }
  },

  async respondActivityClarification(activityId, payload) {
    try {
      const url = payload?.clarificationId
        ? `/api/project-manager/activities/${activityId}/clarifications/${payload.clarificationId}/respond`
        : `/api/project-manager/activities/${activityId}/clarification`;
      const response = await api.patch(url, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to send clarification." };
    }
  },

  async getScheduleWorkLogs(params = {}) {
    return dedupeGet("/api/project-manager/work-logs", params, "Failed to load work logs.");
  },

  async reviewScheduleWorkLog(logId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/work-logs/${logId}/review`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review work log." };
    }
  },

  async reviewProgressReport(reportId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/progress-reports/${reportId}/review`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review progress report." };
    }
  },

  async getProgressReports(params = {}) {
    try {
      const response = await api.get("/api/project-manager/progress-reports", { params });
      return {
        success: true,
        data: response.data.data,
      };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.message || "Failed to load progress reports.",
      };
    }
  },

  async getScheduleWorkReports(params = {}) {
    return dedupeGet("/api/project-manager/work-reports", params, "Failed to load work reports.");
  },

  /**
   * Material management: planning, activity allocations, history and stock.
   * Stock is read-only for the Project Manager.
   */
  async getMaterialOverview(params = {}) {
    return fetchWithQueryCache(queryKey("pm:materials", params), () =>
      dedupeGet("/api/project-manager/materials/overview", params, "Failed to load materials.")
    );
  },

  async getMaterialCatalogue() {
    try {
      const response = await api.get("/api/project-manager/materials/catalogue");
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load material catalogue." };
    }
  },

  async getMaterialPlanOptions(projectId) {
    try {
      const response = await api.get("/api/project-manager/materials/plan-options", { params: { projectId } });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load the project material plan." };
    }
  },

  async createMaterialPlanItem(payload) {
    try {
      const response = await api.post("/api/project-manager/materials/plan", payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to add planned material." };
    }
  },

  async updateMaterialPlanItem(planItemId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/materials/plan/${planItemId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update planned material." };
    }
  },

  async deleteMaterialPlanItem(planItemId) {
    try {
      const response = await api.delete(`/api/project-manager/materials/plan/${planItemId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to remove planned material." };
    }
  },

  async getMaterialRequests(projectId, filters = {}) {
    try {
      const params = { ...filters };
      if (projectId && projectId !== "ALL") params.projectId = projectId;
      const response = await api.get("/api/project-manager/materials/requests", { params });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load material requests." };
    }
  },

  async getActivityMaterials(activityId) {
    try {
      const response = await api.get(`/api/project-manager/activities/${activityId}/materials`);
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load activity materials." };
    }
  },

  async allocateActivityMaterial(activityId, payload) {
    try {
      const response = await api.post(`/api/project-manager/activities/${activityId}/materials`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to allocate material." };
    }
  },

  async updateActivityMaterialAllocation(allocationId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/materials/allocations/${allocationId}`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update allocation." };
    }
  },

  async removeActivityMaterialAllocation(allocationId) {
    try {
      const response = await api.delete(`/api/project-manager/materials/allocations/${allocationId}`);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to remove allocation." };
    }
  },

  async decideActivityMaterialRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/materials/requests/${requestId}/decision`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review material request." };
    }
  },

  async getActivityResourceRequests(activityId) {
    try {
      const response = await api.get(`/api/project-manager/activities/${activityId}/resource-requests`);
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load resource requests." };
    }
  },

  async getPendingResourceRequests() {
    try {
      const response = await api.get("/api/project-manager/resource-requests/pending");
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load pending resource requests." };
    }
  },

  /**
   * Get all resource requests for the PM's projects (pending, approved, rejected).
   * Calls: GET /api/project-manager/resource-requests?status=&projectId=
   */
  async getAllResourceRequests(params = {}) {
    try {
      const response = await api.get("/api/project-manager/resource-requests", { params });
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load resource requests." };
    }
  },

  async decideResourceRequest(requestId, payload) {
    try {
      const response = await api.patch(`/api/project-manager/resource-requests/${requestId}/decision`, payload);
      invalidatePmCaches();
      return response.data;
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review resource request." };
    }
  },

  /**
   * Reset fallback store to initial demo state
   */
  async resetMockData() {
    localStorage.removeItem(STORAGE_KEY);
    return { success: true, message: "PM fallback data reset to default successfully." };
  },
};