// pages/site-engineer/dashboard/selectors.js
import { bySeverity, isPastDue } from "../../../lib/projectHealth.js";
import { formatDate } from "../../../lib/format.js";
import { mapActivity, mapMaterialRequest, mapTask } from "../../../services/mappers/index.js";

export const isAttentionTask = (t) => t.status === "BLOCKED" || isPastDue(t.dueDate, t.status);

export const TASK_FILTERS = {
  ALL: () => true,
  PRIORITY: (t) => t.priority === "URGENT" || t.priority === "HIGH",
  ATTENTION: isAttentionTask,
};

function buildAlerts(tasks, requests) {
  const fromTasks = tasks.flatMap((task) => {
    if (task.status === "BLOCKED") {
      return [
        {
          id: `task-${task.id}`,
          severity: "critical",
          badge: "BLOCKED",
          title: `Blocked: ${task.name}`,
          message: task.issues || "No blocker details were entered yet.",
          project: task.projectName,
          action: { kind: "task", label: "Update status", task },
        },
      ];
    }
    if (isPastDue(task.dueDate, task.status)) {
      return [
        {
          id: `task-${task.id}`,
          severity: "warning",
          badge: "OVERDUE",
          title: `Overdue: ${task.name}`,
          message: `Was due on ${formatDate(task.dueDate)}.`,
          project: task.projectName,
          action: { kind: "task", label: "Log progress", task },
        },
      ];
    }
    return [];
  });

  const fromRequests = requests
    .filter((r) => r.status === "CHANGES_REQUESTED" || r.status === "REJECTED")
    .map((request) => ({
      id: `request-${request.id}`,
      severity: request.status === "REJECTED" ? "critical" : "warning",
      badge: request.status,
      title: `Requisition #${request.number} ${request.status === "REJECTED" ? "rejected" : "needs changes"}`,
      message: request.reviewNotes || "Open the request to read the project manager's feedback.",
      project: request.projectName,
      action: { kind: "request", label: "View request", request },
    }));

  return [...fromTasks, ...fromRequests].sort(bySeverity);
}

export function selectSEDashboard(data) {
  const summary = data?.summaryMetrics ?? {};

  const allTasks = (data?.allTasks ?? data?.activeTasks ?? []).map(mapTask);
  const tasks = allTasks.filter((t) => t.status !== "COMPLETED");
  const requests = (data?.materialRequests ?? data?.recentMaterialRequests ?? []).map(mapMaterialRequest);

  return {
    tasks,
    requests,
    alerts: buildAlerts(allTasks, requests),
    activities: (data?.recentActivities ?? []).map(mapActivity),
    metrics: {
      // Counted from the lists so a KPI always matches what the list shows.
      activeTasks: tasks.length,
      attentionTasks: tasks.filter(isAttentionTask).length,
      // The request list is "recent only", so the backend total is the better source.
      pendingRequests:
        summary.pendingMaterialRequests ?? summary.pendingRequestsCount ?? requests.filter((r) => r.status === "PENDING").length,
      assignedProjects: summary.assignedProjects ?? data?.assignedProjects?.length ?? 0,
    },
  };
}