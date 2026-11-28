import { useCallback, useMemo } from "react";
import { projectManagerService as service } from "../../../services/project-manager/projectManagerService.js";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { mapMilestone, mapTask } from "../../../services/mappers/index.js";
import { isActivityOverdue } from "../../../lib/schedule.js";
import { pmKeys } from "../../../lib/queryKeys.js";

const EMPTY = { milestones: [], activities: [], assignees: [], total: 0 };
const extractTasks = (data) => data?.tasks ?? (Array.isArray(data) ? data : []);
const NOT_WORKING = new Set(["COMPLETED", "CANCELLED", "REJECTED"]);
const count = (list, test) => list.filter(test).length;

export function useSchedule(projectId) {
  const fetchSchedule = useCallback(async () => {
    if (!projectId) return { success: true, data: EMPTY };

    const [schedule, tasks, assignees] = await Promise.all([
      service.getProjectSchedule(projectId),
      service.getTasks({ projectId, limit: 100 }),
      service.getAssignees(projectId),
    ]);
    // A failed schedule or task request is an error, never an empty table.
    if (!schedule.success) return schedule;
    if (!tasks.success) return tasks;

    const list = extractTasks(tasks.data);
    return {
      success: true,
      data: {
        milestones: (schedule.data?.milestones ?? []).map(mapMilestone),
        activities: list.map(mapTask),
        assignees: assignees.success ? assignees.data ?? [] : [],
        total: tasks.data?.total ?? list.length,
      },
    };
  }, [projectId]);

  const query = useAsyncData(fetchSchedule, "Failed to load the project schedule.", {
    cacheKey: pmKeys.schedule(projectId),
  });
  const { milestones, activities, assignees, total } = query.data ?? EMPTY;

  const derived = useMemo(() => {
    const perMilestone = new Map(); // milestoneId -> { total, done }
    const load = new Map(); // engineerId -> open activities
    for (const a of activities) {
      const stats = perMilestone.get(a.milestoneId) ?? { total: 0, done: 0 };
      stats.total += 1;
      if (a.stage === "COMPLETED") stats.done += 1;
      perMilestone.set(a.milestoneId, stats);
      if (a.assigneeId && !NOT_WORKING.has(a.stage)) load.set(a.assigneeId, (load.get(a.assigneeId) ?? 0) + 1);
    }
    return {
      perMilestone,
      load,
      kpis: {
        milestones: {
          total: milestones.length,
          completed: count(milestones, (m) => m.effectiveStatus === "COMPLETED"),
          toVerify: count(milestones, (m) => m.effectiveStatus === "PENDING_VERIFICATION"),
          behind: count(milestones, (m) => m.effectiveStatus === "BEHIND_SCHEDULE"),
        },
        activities: {
          total: count(activities, (a) => a.stage !== "CANCELLED"),
          active: count(activities, (a) => a.stage === "ACCEPTED" || a.stage === "IN_PROGRESS"),
          needsAction: count(activities, (a) => a.stage === "UNDER_REVIEW" || a.stage === "REJECTED"),
          overdue: count(activities, isActivityOverdue),
        },
      },
    };
  }, [milestones, activities]);

  return { query, milestones, activities, assignees, truncated: total > activities.length, ...derived };
}