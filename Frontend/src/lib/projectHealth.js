import { isBeforeToday } from "./dates.js";

const CLOSED = new Set(["COMPLETED", "CANCELLED"]);
export const isPastDue = (date, status) => !CLOSED.has(status) && isBeforeToday(date);

export const isDelayed = (project, now = new Date()) =>
  project.status === "DELAYED" ||
  project.scheduleStatus === "Delayed" ||
  isPastDue(project.endDate, project.status, now);

export function budgetUtilization(project) {
  const budget = Number(project.plannedBudget || 0);
  return budget > 0 ? (Number(project.actualExpenditure || 0) / budget) * 100 : 0;
}

/** One definition used by the KPI, the attention list, the filter and the bars. */
export function getProjectHealth(project, now = new Date()) {
  const utilization = budgetUtilization(project);
  if (utilization > 100) return { severity: "critical", type: "OVER_BUDGET", utilization };
  if (isDelayed(project, now)) return { severity: "critical", type: "DELAYED", utilization };
  if (utilization >= 90) return { severity: "warning", type: "BUDGET_WARNING", utilization };
  if (project.status === "ON_HOLD") return { severity: "info", type: "ON_HOLD", utilization };
  return { severity: "ok", type: "HEALTHY", utilization };
}

const ORDER = { critical: 0, warning: 1, info: 2, ok: 3 };
export const bySeverity = (a, b) => ORDER[a.severity] - ORDER[b.severity];