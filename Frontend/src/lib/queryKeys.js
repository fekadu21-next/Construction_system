// lib/queryKeys.js
// Central registry for SWR cache keys and invalidation prefixes.
// Builders keep cache reads and `invalidate` lists in sync — never hand-write
// a key string in a page or hook.

const join = (...parts) =>
  parts
    .filter((part) => part !== undefined && part !== null && part !== "")
    .join(":");

export const pmKeys = {
  dashboard: () => "pm:dashboard",
  projects: (statusFilter = "ALL") => join("pm", "projects", statusFilter),
  notifications: () => "pm:notifications",
  schedule: (projectId) => (projectId ? join("pm", "schedule", projectId) : null),
  aiInsights: (projectFilter = "ALL") => join("pm", "ai-insights", projectFilter),
  equipment: (projectId = "ALL") => join("pm", "equipment", projectId),
  closeout: (projectId) => (projectId ? join("pm", "closeout", projectId) : null),
  materialPlan: (projectId) => (projectId ? join("pm", "material-plan", projectId) : null),
  planning: (projectId, ...filters) => (projectId ? join("pm", "planning", projectId, ...filters) : null),
  budget: (projectId = "ALL") => join("pm", "budget", projectId),
  laborPlan: (projectId) => (projectId ? join("pm", "labor-plan", projectId) : null),
  workforce: (projectId = "ALL") => join("pm", "workforce", projectId),
  monitoring: (projectId, tab) => (projectId ? join("pm", "monitoring", projectId, tab) : null),
  reports: ({ tab, projectId = "ALL", dateRange, customStartDate, customEndDate } = {}) =>
    join("pm", "reports", tab, projectId, dateRange, customStartDate, customEndDate),
  reportsGenerated: () => "pm:reports:generated",
  reportsOverview: () => "pm:reports:overview",
};

export const seKeys = {
  dashboard: () => "se:dashboard",
  projects: (statusFilter = "ALL") => join("se", "projects", statusFilter),
  notifications: (unreadOnly = false) => join("se", "notifications", unreadOnly ? "unread" : "all"),
  activities: () => "se:activities",
  reports: (projectId, ...filters) => (projectId ? join("se", "reports", projectId, ...filters) : null),
  materialTracking: (projectId = "ALL") => join("se", "material-tracking", projectId),
  equipment: (projectId = "ALL", category, status) => join("se", "equipment", projectId, category, status),
  quality: (projectId) => (projectId ? join("se", "quality", projectId) : null),
  handover: (projectId) => (projectId ? join("se", "handover", projectId) : null),
  handoverDocs: (projectId) => (projectId ? join("se", "handover-docs", projectId) : null),
};

/** Invalidation prefixes — pass to `invalidate` in useServiceAction. */
export const pmScopes = {
  all: "pm",
  dashboard: "pm:dashboard",
  projects: "pm:projects",
  notifications: "pm:notifications",
  schedule: "pm:schedule",
  aiInsights: "pm:ai-insights",
  equipment: "pm:equipment",
  closeout: "pm:closeout",
  materialPlan: "pm:material-plan",
  planning: "pm:planning",
  budget: "pm:budget",
  workforce: "pm:workforce",
  laborPlan: "pm:labor-plan",
  monitoring: "pm:monitoring",
  reports: "pm:reports",
};

export const seScopes = {
  all: "se",
  dashboard: "se:dashboard",
  projects: "se:projects",
  notifications: "se:notifications",
  activities: "se:activities",
  reports: "se:reports",
  materialTracking: "se:material-tracking",
  equipment: "se:equipment",
  quality: "se:quality",
  handover: "se:handover",
  handoverDocs: "se:handover-docs",
};