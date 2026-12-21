import { seDashboardRepository } from "../../repositories/site-engineer/index.js";
import {
  toDateOnly,
  todayDateOnly,
  formatDateOnly,
  startOfWeek,
} from "../../utils/scheduleDates.js";

const PRIORITY_WEIGHT = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

function myAssignment(activity, engineerId) {
  return (activity.assignees || []).find((a) => a.siteEngineerId === engineerId) || null;
}

function dependenciesReady(activity) {
  return (activity.dependencies || []).every(
    (dep) => dep.dependsOnActivity?.status === "COMPLETED"
  );
}

function isBefore(dateOnly, today) {
  const d = toDateOnly(dateOnly);
  return Boolean(d && d.getTime() < today.getTime());
}

function isToday(dateOnly, today) {
  const d = toDateOnly(dateOnly);
  return Boolean(d && d.getTime() === today.getTime());
}

function toActivityCard(activity, engineerId, today) {
  const mine = myAssignment(activity, engineerId);
  const myLogs = activity.workLogs || [];
  const pendingLogsCount = myLogs.filter((log) => log.status === "PENDING_REVIEW").length;
  const returnedLogsCount = myLogs.filter((log) => log.status === "RETURNED").length;
  const depsReady = dependenciesReady(activity);
  const progressPercent = Number(activity.progressPercent || 0);
  const manage = ["ACCEPTED", "IN_PROGRESS", "BLOCKED"].includes(activity.status);

  return {
    id: activity.id,
    title: activity.title,
    description: activity.description,
    status: activity.status,
    priority: activity.priority,
    project: activity.project,
    milestone: activity.milestone
      ? { ...activity.milestone, dueDate: formatDateOnly(activity.milestone.dueDate) }
      : null,
    plannedStartDate: formatDateOnly(activity.plannedStartDate),
    plannedEndDate: formatDateOnly(activity.plannedEndDate),
    plannedQuantity:
      activity.plannedQuantity != null ? Number(activity.plannedQuantity) : null,
    quantityUnit: activity.quantityUnit,
    isMeasurable: activity.isMeasurable,
    progressPercent,
    blockerReason: activity.blockerReason,
    teamSize: (activity.assignees || []).length,
    myAcceptance: mine
      ? { isLead: mine.isLead, acceptanceStatus: mine.acceptanceStatus }
      : null,
    dependenciesReady: depsReady,
    hasLogToday: myLogs.some((log) => isToday(log.workDate, today)),
    pendingLogsCount,
    returnedLogsCount,
    isOverdue:
      isBefore(activity.plannedEndDate, today) &&
      !["COMPLETED", "CANCELLED"].includes(activity.status),
    canLog: Boolean(mine) && mine.acceptanceStatus === "ACCEPTED" && depsReady && manage,
    canStart:
      Boolean(mine?.isLead) &&
      depsReady &&
      ["ACCEPTED", "BLOCKED"].includes(activity.status),
    canSubmit:
      Boolean(mine?.isLead) &&
      activity.status === "IN_PROGRESS" &&
      pendingLogsCount === 0 &&
      progressPercent >= 100,
  };
}

function toLogCard(log) {
  return {
    ...log,
    workDate: formatDateOnly(log.workDate),
    quantityCompleted: log.quantityCompleted != null ? Number(log.quantityCompleted) : null,
  };
}

export const seDashboardService = {
  async getDashboardOverview(engineerId) {
    const today = todayDateOnly();
    const weekStart = startOfWeek(today);
    const { activities, pendingLogs, returnedLogs, projects, approvedLogsThisWeek } =
      await seDashboardRepository.getDashboardData(engineerId, today, weekStart);

    const activeActivities = activities.filter((a) => a.status === "IN_PROGRESS");
    const awaiting = activities.filter((a) => {
      const mine = myAssignment(a, engineerId);
      return mine && mine.acceptanceStatus !== "ACCEPTED" && a.status !== "CANCELLED";
    });
    const dueToday = activities.filter(
      (a) =>
        isToday(a.plannedEndDate, today) && !["COMPLETED", "CANCELLED"].includes(a.status)
    );
    const overdue = activities.filter(
      (a) =>
        isBefore(a.plannedEndDate, today) && !["COMPLETED", "CANCELLED"].includes(a.status)
    );

    let pendingLogsCount = 0;
    let returnedLogsCount = 0;
    for (const activity of activities) {
      for (const log of activity.workLogs || []) {
        if (log.status === "PENDING_REVIEW") pendingLogsCount += 1;
        if (log.status === "RETURNED") returnedLogsCount += 1;
      }
    }

    const actionable = activities
      .filter((a) => {
        if (["COMPLETED", "CANCELLED", "DRAFT"].includes(a.status)) return false;
        const mine = myAssignment(a, engineerId);
        if (!mine) return false;
        if (mine.acceptanceStatus !== "ACCEPTED") return true;
        if (["IN_PROGRESS", "BLOCKED", "SUBMITTED_FOR_REVIEW"].includes(a.status)) return true;
        if (isToday(a.plannedEndDate, today) || isBefore(a.plannedEndDate, today)) return true;
        return a.status === "ACCEPTED";
      })
      .sort((a, b) => {
        const priorityDiff =
          (PRIORITY_WEIGHT[a.priority] ?? 9) - (PRIORITY_WEIGHT[b.priority] ?? 9);
        if (priorityDiff !== 0) return priorityDiff;
        const aDue = toDateOnly(a.plannedEndDate)?.getTime() || 0;
        const bDue = toDateOnly(b.plannedEndDate)?.getTime() || 0;
        return aDue - bDue;
      });

    const upcomingMilestones = projects
      .flatMap((project) =>
        (project.milestones || [])
          .filter((m) => {
            const due = toDateOnly(m.dueDate);
            return (
              due &&
              due.getTime() >= today.getTime() &&
              due.getTime() <= today.getTime() + 14 * 86400000 &&
              m.status !== "COMPLETED"
            );
          })
          .map((m) => ({
            id: m.id,
            milestoneName: m.milestoneName,
            dueDate: formatDateOnly(m.dueDate),
            status: m.status,
            progressPercent: m.progressPercent,
            project: { id: project.id, projectName: project.projectName, projectCode: project.projectCode },
          }))
      )
      .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
      .slice(0, 5);

    return {
      today: formatDateOnly(today),
      summaryMetrics: {
        assignedProjects: projects.length,
        activeActivities: activeActivities.length,
        awaitingAcceptance: awaiting.length,
        dueToday: dueToday.length,
        overdue: overdue.length,
        pendingReviewLogs: pendingLogsCount,
        returnedLogs: returnedLogsCount,
        completedActivities: activities.filter((a) => a.status === "COMPLETED").length,
        approvedLogsThisWeek,
      },
      todayActivities: actionable.slice(0, 6).map((a) => toActivityCard(a, engineerId, today)),
      awaitingAcceptance: awaiting
        .slice(0, 5)
        .map((a) => toActivityCard(a, engineerId, today)),
      pendingReviewLogs: pendingLogs.map(toLogCard),
      returnedLogs: returnedLogs.map(toLogCard),
      projects: projects.map((project) => {
        const milestones = project.milestones || [];
        const progress =
          milestones.length > 0
            ? Math.round(
                milestones.reduce((acc, m) => acc + Number(m.progressPercent || 0), 0) /
                  milestones.length
              )
            : 0;
        const lead = (project.projectSiteEngineers || []).find((se) => se.isLead);
        return {
          id: project.id,
          projectName: project.projectName,
          projectCode: project.projectCode,
          location: project.location,
          status: project.status,
          endDate: project.endDate,
          progressPercent: progress,
          projectManager: project.projectManager,
          leadEngineer: lead ? lead.siteEngineer : null,
          teamSize: (project.projectSiteEngineers || []).length,
          myActivities: {
            total: project.activities.length,
            inProgress: project.activities.filter((a) => a.status === "IN_PROGRESS").length,
            completed: project.activities.filter((a) => a.status === "COMPLETED").length,
            overdue: project.activities.filter(
              (a) =>
                isBefore(a.plannedEndDate, today) &&
                !["COMPLETED", "CANCELLED"].includes(a.status)
            ).length,
          },
        };
      }),
      upcomingMilestones,
    };
  },
};
