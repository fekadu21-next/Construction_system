// pages/project-manager/dashboard/selectors.js
// Pure function: raw API payload in, everything the page shows out.
import { getProjectHealth, bySeverity } from "../../../lib/projectHealth.js";
import { mapProject, mapMaterialRequest, mapReport, mapMilestone } from "../../../services/mappers/index.js";

export function selectPMDashboard(data) {
  const summary = data?.summaryMetrics ?? {};
  const budget = data?.budgetOverview ?? {};

  const projects = (data?.projects ?? []).map(mapProject);
  const attention = projects
    .map((project) => ({ project, health: getProjectHealth(project) }))
    .filter(({ health }) => health.severity !== "ok")
    .sort((a, b) => bySeverity(a.health, b.health));

  const pendingRequests = (data?.pendingMaterialRequests ?? [])
    .filter((r) => r.status === "PENDING")
    .map(mapMaterialRequest);
  const pendingReports = (data?.recentProgressReports ?? []).map(mapReport).filter((r) => r.isPending);

  const planned = Number(budget.totalPlannedBudget ?? 0);
  const spent = Number(budget.actualExpenditure ?? 0);

  return {
    projects,
    attention,
    pendingRequests,
    pendingReports,
    milestones: (data?.upcomingMilestones ?? []).map(mapMilestone),
    metrics: {
      assigned: summary.assignedProjects ?? projects.length,
      active: summary.projectsInProgress ?? 0,
      needsAttention: attention.length,
      pendingApprovals: summary.pendingApprovals ?? pendingRequests.length + pendingReports.length,
      spent,
      utilization: Math.round(budget.utilizationPercentage ?? (planned > 0 ? (spent / planned) * 100 : 0)),
    },
  };
}