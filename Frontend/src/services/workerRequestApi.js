import api from "./api.js";
import { unwrap } from "./helpers.js";

export const workerRequestApi = {
  // Site Engineer
  getSeRequests: () => unwrap(api.get("/api/site-engineer/worker-requests"), "Failed to load worker requests"),
  getSeRequestById: (id) => unwrap(api.get(`/api/site-engineer/worker-requests/${id}`), "Failed to load worker request"),
  createSeRequest: (payload) => unwrap(api.post("/api/site-engineer/worker-requests", payload), "Failed to create worker request"),
  updateSeRequest: (id, payload) => unwrap(api.patch(`/api/site-engineer/worker-requests/${id}`, payload), "Failed to update worker request"),
  cancelSeRequest: (id) => unwrap(api.post(`/api/site-engineer/worker-requests/${id}/cancel`), "Failed to cancel worker request"),

  // Project Manager
  getPmRequests: () => unwrap(api.get("/api/project-manager/worker-requests"), "Failed to load worker requests"),
  getPmRequestById: (id) => unwrap(api.get(`/api/project-manager/worker-requests/${id}`), "Failed to load worker request"),
  reviewPmRequest: (id, payload) => unwrap(api.post(`/api/project-manager/worker-requests/${id}/review`, payload), "Failed to review worker request"),

  // HR Manager
  getHrApprovedRequests: () => unwrap(api.get("/api/hr/worker-requests"), "Failed to load approved worker requests"),
  getHrRequestById: (id) => unwrap(api.get(`/api/hr/worker-requests/${id}`), "Failed to load approved worker request"),
  getEligibleWorkers: (id) => unwrap(api.get(`/api/hr/worker-requests/${id}/eligible-workers`, { cache: false }), "Failed to load eligible workers"),
  assignWorkers: (id, payload) => unwrap(api.post(`/api/hr/worker-requests/${id}/assign`, payload), "Failed to assign workers"),
};
