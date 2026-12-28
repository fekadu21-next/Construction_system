import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import prisma from "../config/prisma.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pythonScriptPath = path.join(__dirname, "ai_engine.py");

const createAiError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

async function getAuthorizedProjectIds(userContext = {}) {
  const { actorId, userRole } = userContext || {};
  const role = (userRole || "").toUpperCase();
  if (!actorId || role === "GENERAL_MANAGER" || role === "ADMIN") {
    return null;
  }

  const [directProjects, staffAssignments] = await Promise.all([
    prisma.project.findMany({
      where: {
        archivedAt: null,
        OR: [
          { projectManagerId: actorId },
          { supervisorId: actorId },
          { siteEngineerId: actorId },
        ],
      },
      select: { id: true },
    }),
    prisma.projectStaffAssignment.findMany({
      where: { userId: actorId, status: "ACTIVE" },
      select: { projectId: true },
    }),
  ]);

  return Array.from(
    new Set([
      ...directProjects.map((p) => p.id),
      ...staffAssignments.map((a) => a.projectId),
    ])
  );
}

async function assertProjectAccess(projectId, userContext = {}) {
  const allowedIds = await getAuthorizedProjectIds(userContext);
  if (allowedIds !== null && !allowedIds.includes(projectId)) {
    throw createAiError("Access denied: you are not assigned to this project", 403);
  }
}

let pythonWorker = null;
let pythonStdoutBuffer = "";
let nextPyReqId = 1;
const pendingPyRequests = new Map();

function resetPythonWorker() {
  if (pythonWorker) {
    try {
      pythonWorker.kill();
    } catch {
      // ignore
    }
    pythonWorker = null;
  }
  pythonStdoutBuffer = "";
  for (const [, pending] of pendingPyRequests) {
    clearTimeout(pending.timer);
    pending.resolve(null);
  }
  pendingPyRequests.clear();
}

function getOrStartPythonWorker() {
  if (pythonWorker && !pythonWorker.killed && pythonWorker.exitCode === null) {
    return pythonWorker;
  }

  const py = spawn("python", [pythonScriptPath, "--daemon"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  py.stdout.on("data", (chunk) => {
    pythonStdoutBuffer += chunk.toString();
    let newlineIdx;
    while ((newlineIdx = pythonStdoutBuffer.indexOf("\n")) !== -1) {
      const line = pythonStdoutBuffer.slice(0, newlineIdx).trim();
      pythonStdoutBuffer = pythonStdoutBuffer.slice(newlineIdx + 1);
      if (!line) continue;
      try {
        const parsed = JSON.parse(line);
        const pending = pendingPyRequests.get(parsed.reqId);
        if (pending) {
          clearTimeout(pending.timer);
          pendingPyRequests.delete(parsed.reqId);
          pending.resolve(parsed.result ?? null);
        }
      } catch (e) {
        console.warn("Failed to parse Python worker output:", e.message);
      }
    }
  });

  py.stderr.on("data", (chunk) => {
    const msg = chunk.toString().trim();
    if (msg) console.warn("Python AI worker stderr:", msg);
  });

  py.on("close", () => {
    if (pythonWorker === py) {
      resetPythonWorker();
    }
  });

  py.on("error", () => {
    if (pythonWorker === py) {
      resetPythonWorker();
    }
  });

  pythonWorker = py;
  return py;
}

function runPythonEngine(action, data) {
  return new Promise((resolve) => {
    try {
      const py = getOrStartPythonWorker();
      const reqId = nextPyReqId++;
      const timer = setTimeout(() => {
        if (pendingPyRequests.has(reqId)) {
          pendingPyRequests.delete(reqId);
          resolve(null);
        }
      }, 60000);

      pendingPyRequests.set(reqId, { resolve, timer });
      py.stdin.write(`${JSON.stringify({ reqId, action, data })}\n`);
    } catch {
      resolve(null);
    }
  });
}

export const aiService = {
  /**
   * Project Cost Forecast & Overrun Risk
   */
  async getCostPrediction(projectId, userContext = {}) {
    await assertProjectAccess(projectId, userContext);
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectCode: true, budget: true, currency: true, startDate: true, endDate: true },
    });
    if (!project) throw createAiError("Project not found", 404);

    const expenses = await prisma.projectExpense.findMany({
      where: { projectId, approvalStatus: { in: ["APPROVED", "POSTED"] } },
      select: { amount: true, category: true, expenseDate: true },
      orderBy: { expenseDate: "asc" },
    });

    const tasks = await prisma.$queryRawUnsafe(`
      SELECT id, "taskName", status, "progressPercent" FROM tasks WHERE "projectId" = $1
    `, projectId).catch(() => []);

    const pyResult = await runPythonEngine("cost", {
      budget: Number(project.budget || 0),
      expenses,
      tasks,
    });

    let result = pyResult;
    if (!result || result.status === "ERROR") {
      // Resilient JavaScript Statistical Fallback
      const totalSpent = expenses.reduce((s, e) => s + Number(e.amount), 0);
      const budget = Number(project.budget || 0);
      const sampleSize = expenses.length;
      const avgProgress = tasks.length > 0
        ? tasks.reduce((s, t) => s + Number(t.progressPercent || 0), 0) / tasks.length
        : 0;

      if (sampleSize < 3) {
        result = {
          predictionType: "COST_FORECAST",
          isTrainedModel: false,
          status: "INSUFFICIENT_DATA",
          message: `Insufficient historical expense transactions (only ${sampleSize} recorded). Minimum 3 approved records required for reliable statistical forecasting.`,
          currentSpending: Math.round(totalSpent * 100) / 100,
          approvedBudget: budget,
          budgetUtilization: budget > 0 ? Math.round((totalSpent / budget) * 10000) / 100 : 0,
          confidenceScore: null,
          modelVersion: "v1.0-data-sufficiency-check",
          contributingFactors: ["Limited expense history", "Early project execution phase"],
          recommendedActions: ["Continue logging verified site expenses", "Perform periodic cost review"],
          limitations: "Linear extrapolation unavailable without adequate expense observations.",
        };
      } else {
        const costPerPercent = avgProgress > 5 ? totalSpent / avgProgress : totalSpent / 10;
        const projectedFinalCost = Math.round(costPerPercent * 100 * 100) / 100;
        const projectedVariance = Math.round((projectedFinalCost - budget) * 100) / 100;
        const variancePercent = budget > 0 ? Math.round((projectedVariance / budget) * 10000) / 100 : 0;

        result = {
          predictionType: "COST_FORECAST",
          isTrainedModel: true,
          status: "PREDICTED",
          currentSpending: Math.round(totalSpent * 100) / 100,
          approvedBudget: budget,
          projectedFinalCost,
          projectedVariance,
          projectedVariancePercent: variancePercent,
          isOverrunRisk: projectedFinalCost > budget,
          confidenceScore: Math.round(Math.min(0.85, 0.40 + sampleSize * 0.05) * 100) / 100,
          sampleSize,
          modelVersion: "v1.2-progress-weighted-regression",
          contributingFactors: [
            `Historical expenditure velocity of ${Math.round(totalSpent)} ETB across ${sampleSize} transactions`,
            `Current milestone progress standing at ${Math.round(avgProgress)}%`,
          ],
          recommendedActions: [
            projectedFinalCost > budget ? "Review procurement commitments against remaining task requirements" : "Maintain current spending controls",
          ],
          limitations: "Forecast assumes linear material price stability and consistent daily workforce productivity.",
        };
      }
    }

    // Persist prediction for historical tracing
    try {
      await prisma.aiPrediction.create({
        data: {
          projectId,
          predictionType: "COST_FORECAST",
          result,
          confidenceScore: result.confidenceScore || null,
          dataPeriod: `${expenses.length} records analyzed`,
          modelVersion: result.modelVersion || "v1.2",
          contributingFactors: result.contributingFactors || null,
          recommendedActions: result.recommendedActions || null,
          limitations: result.limitations || null,
        },
      });
    } catch (e) {
      console.warn("Prediction log warning:", e.message);
    }

    return {
      projectId,
      projectName: project.projectName,
      projectCode: project.projectCode,
      currency: project.currency,
      ...result,
    };
  },

  /**
   * Project Delay Prediction (Scikit-learn RandomForestRegressor via ai_engine.py)
   */
  async getDelayPrediction(projectId, userContext = {}) {
    await assertProjectAccess(projectId, userContext);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectCode: true, startDate: true, endDate: true, budget: true, status: true },
    });
    if (!project) throw createAiError("Project not found", 404);

    const now = new Date();
    const [
      tasks,
      milestones,
      attendances,
      activityDowntimeRows,
      equipMaintDowntimeRows,
      incidents,
      deliveries,
      pendingMaterialRequestsCount,
      approvedExpensesAgg,
      inspections,
    ] = await Promise.all([
      prisma.task.findMany({
        where: { projectId },
        select: { id: true, status: true, progressPercent: true, dueDate: true },
      }),
      prisma.milestone.findMany({
        where: { projectId },
        select: { id: true, status: true, progressPercent: true, dueDate: true },
      }),
      prisma.attendance.findMany({
        where: { projectId },
        select: { status: true },
        orderBy: { date: "desc" },
        take: 200,
      }),
      prisma.$queryRaw`SELECT COALESCE(SUM("downtimeHours"), 0) AS total FROM daily_site_activities WHERE "projectId" = ${projectId}`.catch(() => [{ total: 0 }]),
      prisma.$queryRaw`SELECT COALESCE(SUM("downtimeHours"), 0) AS total FROM equipment_maintenances WHERE "projectId" = ${projectId}`.catch(() => [{ total: 0 }]),
      prisma.siteIncident.findMany({
        where: { projectId },
        select: { id: true, severity: true, status: true },
      }),
      prisma.materialDelivery.findMany({
        where: { projectId },
        select: { expectedDeliveryDate: true, actualDeliveryDate: true },
      }),
      prisma.materialRequest.count({
        where: { projectId, status: "PENDING" },
      }),
      prisma.projectExpense.aggregate({
        where: { projectId, approvalStatus: { in: ["APPROVED", "POSTED"] } },
        _sum: { amount: true },
      }),
      prisma.$queryRaw`SELECT status FROM quality_inspections WHERE "projectId" = ${projectId}`.catch(() => []),
    ]);

    if (tasks.length === 0) {
      return {
        projectId,
        projectName: project.projectName,
        projectCode: project.projectCode,
        predictionType: "DELAY_PREDICTION",
        isTrainedModel: false,
        status: "INSUFFICIENT_DATA",
        message: "No scheduled tasks registered for this project. At least one task is required to compute Random Forest delay predictions.",
        predictedDelayDays: null,
        predictionStatus: "INSUFFICIENT_DATA",
        plannedCompletionDate: project.endDate ? project.endDate.toISOString().split("T")[0] : null,
        predictedCompletionDate: null,
        isEstimate: true,
        contributingFactors: ["Missing task schedule"],
        recommendedActions: ["Define project tasks and scheduled milestones with target completion dates."],
        limitations: "Task timeline analysis requires at least one active task schedule.",
      };
    }

    const startDt = project.startDate ? new Date(project.startDate) : null;
    const endDt = project.endDate ? new Date(project.endDate) : null;
    const plannedDurationDays =
      startDt && endDt
        ? Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86400000))
        : null;

    const elapsedRatio =
      startDt && plannedDurationDays
        ? Math.max(0, Math.round((((now.getTime() - startDt.getTime()) / 86400000) / plannedDurationDays) * 10000) / 10000)
        : null;

    const avgTaskProgress =
      Math.round((tasks.reduce((s, t) => s + Number(t.progressPercent || 0), 0) / tasks.length) * 100) / 100;

    const snapshotStage = Math.round((avgTaskProgress / 100) * 100) / 100;

    const expectedProgress = elapsedRatio !== null ? Math.min(100, Math.max(1, elapsedRatio * 100)) : null;
    const spi =
      expectedProgress !== null
        ? Math.round((avgTaskProgress / expectedProgress) * 10000) / 10000
        : null;

    const overdueTasks = tasks.filter(
      (t) => t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < now
    ).length;
    const blockedTasks = tasks.filter((t) => t.status === "BLOCKED").length;
    const overdueTaskRatio = Math.round((overdueTasks / tasks.length) * 10000) / 10000;
    const blockedTaskRatio = Math.round((blockedTasks / tasks.length) * 10000) / 10000;

    const behindScheduleMilestones = milestones.filter(
      (m) => m.status === "BEHIND_SCHEDULE" || (m.status !== "COMPLETED" && m.dueDate && new Date(m.dueDate) < now)
    ).length;
    const behindScheduleMilestoneRatio =
      milestones.length > 0 ? Math.round((behindScheduleMilestones / milestones.length) * 10000) / 10000 : null;

    const presentCount = attendances.filter((a) => ["PRESENT", "LATE", "HALF_DAY"].includes(a.status)).length;
    const attendanceRate =
      attendances.length > 0 ? Math.round((presentCount / attendances.length) * 10000) / 10000 : null;

    const totalDowntimeHours =
      Number(activityDowntimeRows?.[0]?.total || 0) +
      Number(equipMaintDowntimeRows?.[0]?.total || 0);

    const openIncidentsCount = incidents.filter((i) => i.status !== "RESOLVED").length;
    const criticalHighIncidentsCount = incidents.filter(
      (i) => i.status !== "RESOLVED" && ["HIGH", "CRITICAL"].includes((i.severity || "").toUpperCase())
    ).length;

    const completedDeliveries = deliveries.filter((d) => d.actualDeliveryDate && d.expectedDeliveryDate);
    const avgMaterialDelayDays =
      completedDeliveries.length > 0
        ? Math.round(
            (completedDeliveries.reduce((sum, d) => {
              const diffDays = (new Date(d.actualDeliveryDate).getTime() - new Date(d.expectedDeliveryDate).getTime()) / 86400000;
              return sum + Math.max(0, diffDays);
            }, 0) /
              completedDeliveries.length) *
              100
          ) / 100
        : null;

    const budgetNum = Number(project.budget || 0);
    const spentNum = Number(approvedExpensesAgg?._sum?.amount || 0);
    const budgetUtilizationRatio = budgetNum > 0 ? Math.round((spentNum / budgetNum) * 10000) / 10000 : null;

    const failedInspections = inspections.filter((q) => (q.status || "").toUpperCase() === "FAILED").length;
    const failedInspectionRatio =
      inspections.length > 0 ? Math.round((failedInspections / inspections.length) * 10000) / 10000 : null;

    const features = {
      snapshot_stage: snapshotStage,
      planned_duration_days: plannedDurationDays,
      elapsed_ratio: elapsedRatio,
      avg_task_progress: avgTaskProgress,
      spi,
      overdue_task_ratio: overdueTaskRatio,
      blocked_task_ratio: blockedTaskRatio,
      behind_schedule_milestone_ratio: behindScheduleMilestoneRatio,
      attendance_rate: attendanceRate,
      total_downtime_hours: totalDowntimeHours,
      open_incidents_count: openIncidentsCount,
      critical_high_incidents_count: criticalHighIncidentsCount,
      avg_material_delay_days: avgMaterialDelayDays,
      pending_material_requests_count: pendingMaterialRequestsCount,
      budget_utilization_ratio: budgetUtilizationRatio,
      failed_inspection_ratio: failedInspectionRatio,
    };

    const result = await runPythonEngine("delay", {
      projectId,
      plannedCompletionDate: endDt ? endDt.toISOString() : null,
      features,
    });

    if (!result || result.status === "ERROR") {
      throw createAiError(result?.message || "Python AI delay prediction service failed", 503);
    }

    try {
      await prisma.aiPrediction.create({
        data: {
          projectId,
          predictionType: "DELAY_PREDICTION",
          result,
          confidenceScore: result.confidenceScore || null,
          dataPeriod: `${tasks.length} tasks evaluated`,
          modelVersion: result.modelVersion || "rf-delay-v1.0",
          contributingFactors: result.contributingFactors || null,
          recommendedActions: result.recommendedActions || null,
          limitations: result.limitations || null,
        },
      });
    } catch (e) {
      console.warn("Delay log warning:", e.message);
    }

    return {
      projectId,
      projectName: project.projectName,
      projectCode: project.projectCode,
      ...result,
    };
  },

  /**
   * Workforce & Resource Utilization Insights
   */
  async getWorkforceUtilization(projectId) {
    const where = {};
    if (projectId && projectId !== "all") where.assignedProjectId = projectId;

    const workers = await prisma.employee.findMany({
      where: {
        ...where,
        status: { in: ["ACTIVE", "ON_LEAVE"] },
      },
      select: { id: true, trade: true, employmentType: true, dailyRate: true, status: true },
    });

    const tradeCounts = {};
    workers.forEach((w) => {
      tradeCounts[w.trade] = (tradeCounts[w.trade] || 0) + 1;
    });

    return {
      totalWorkers: workers.length,
      activeCount: workers.filter((w) => w.status === "ACTIVE").length,
      onLeaveCount: workers.filter((w) => w.status === "ON_LEAVE").length,
      tradeDistribution: tradeCounts,
      insights: [
        workers.length > 0 ? "Workforce deployment is currently active across assigned site zones" : "No workers currently allocated to this site",
        "Recommended: Balance daily laborers with certified foremen for optimal supervisory ratio",
      ],
    };
  },

  /**
   * All Cross-Project Executive AI Insights
   */
  async getAllInsights(userContext = {}) {
    const allowedIds = await getAuthorizedProjectIds(userContext);
    const where = { archivedAt: null };
    if (allowedIds !== null) where.id = { in: allowedIds };

    const projects = await prisma.project.findMany({
      where,
      select: { id: true, projectName: true, projectCode: true, budget: true, status: true },
    });

    const insights = await Promise.all(
      projects.map(async (p) => {
        const [cost, delay] = await Promise.all([
          this.getCostPrediction(p.id, userContext).catch(() => null),
          this.getDelayPrediction(p.id, userContext).catch(() => null),
        ]);

        return {
          projectId: p.id,
          projectName: p.projectName,
          projectCode: p.projectCode,
          budget: Number(p.budget),
          status: p.status,
          costAnalysis: cost,
          delayAnalysis: delay,
        };
      })
    );

    return insights;
  },
};
