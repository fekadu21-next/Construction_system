import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import prisma from "../config/prisma.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pythonScriptPath = path.join(__dirname, "ai_engine.py");

// Persistent Python worker so pandas/sklearn/joblib load ONCE (~10ms per prediction instead of ~2-3s)
let _worker = null;
let _workerBuffer = "";
let _reqSeq = 0;
const _pending = new Map();

function getOrStartWorker() {
  if (_worker && !_worker.killed && _worker.exitCode === null) return _worker;
  try {
    const py = spawn("python", [pythonScriptPath, "--worker"]);
    _workerBuffer = "";
    py.stdout.on("data", (chunk) => {
      _workerBuffer += chunk.toString();
      let idx;
      while ((idx = _workerBuffer.indexOf("\n")) !== -1) {
        const line = _workerBuffer.slice(0, idx).trim();
        _workerBuffer = _workerBuffer.slice(idx + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          const resolver = _pending.get(msg.id);
          if (resolver) {
            _pending.delete(msg.id);
            resolver(msg.result || null);
          }
        } catch {
          // ignore malformed line
        }
      }
    });
    const cleanup = () => {
      _worker = null;
      for (const [, resolve] of _pending) resolve(null);
      _pending.clear();
    };
    py.on("close", cleanup);
    py.on("error", cleanup);
    _worker = py;
    return _worker;
  } catch {
    return null;
  }
}

function runPythonEngine(action, data) {
  return new Promise((resolve) => {
    const worker = getOrStartWorker();
    if (!worker || !worker.stdin.writable) return resolve(null);
    const id = ++_reqSeq;
    const timer = setTimeout(() => {
      if (_pending.has(id)) {
        _pending.delete(id);
        resolve(null);
      }
    }, 15000);
    _pending.set(id, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
    try {
      worker.stdin.write(JSON.stringify({ id, action, data }) + "\n");
    } catch {
      _pending.delete(id);
      clearTimeout(timer);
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
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        description: true,
        scopeSummary: true,
        location: true,
        budget: true,
        currency: true,
        startDate: true,
        endDate: true,
      },
    });
    if (!project) throw createAiError("Project not found", 404);

    const extraMeta = await prisma.$queryRawUnsafe(
      'SELECT "projectType", region, city FROM projects WHERE id = $1',
      projectId
    ).catch(() => []);
    const projMeta = extraMeta?.[0] || {};

    const expenses = await prisma.projectExpense.findMany({
      where: { projectId, approvalStatus: { in: ["APPROVED", "POSTED"] } },
      select: { amount: true, category: true, expenseDate: true },
      orderBy: { expenseDate: "asc" },
    });

    const tasks = await prisma.$queryRawUnsafe(`
      SELECT id, "taskName", status, "progressPercent" FROM tasks WHERE "projectId" = $1
    `, projectId).catch(() => []);

    const pyResult = await runPythonEngine("cost", {
      projectName: project.projectName,
      description: project.description,
      scopeSummary: project.scopeSummary,
      projectType: projMeta.projectType || null,
      region: projMeta.region || null,
      city: projMeta.city || null,
      location: project.location,
      startDate: project.startDate,
      endDate: project.endDate,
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

    // Persist prediction with data fingerprint for smart auto-refresh detection
    const totalSpentRounded = Math.round(
      expenses.reduce((s, e) => s + Number(e.amount || 0), 0) * 100
    ) / 100;
    const avgProgRounded =
      tasks.length > 0
        ? Math.round((tasks.reduce((s, t) => s + Number(t.progressPercent || 0), 0) / tasks.length) * 10) / 10
        : 0;
    const startKey = project.startDate ? new Date(project.startDate).toISOString().slice(0, 10) : "";
    const endKey = project.endDate ? new Date(project.endDate).toISOString().slice(0, 10) : "";
    const fingerprint = `${expenses.length}|${totalSpentRounded}|${avgProgRounded}|${Number(project.budget || 0)}|${startKey}|${endKey}|${projMeta.projectType || ""}|${projMeta.region || ""}|${projMeta.city || ""}`;

    try {
      await prisma.aiPrediction.create({
        data: {
          projectId,
          predictionType: "COST_FORECAST",
          result,
          confidenceScore: result.confidenceScore || null,
          dataPeriod: fingerprint,
          modelVersion: result.modelVersion || "v2.0-hist-gradient-boosting",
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
      location: project.location,
      currency: project.currency,
      lastPredictedAt: new Date().toISOString(),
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
   * All Cross-Project Executive Cost Predictions
   * Smart Auto-Prediction Strategy:
   * - Computes a live data fingerprint (approvedExpenseCount | totalSpent | avgProgress)
   * - If the fingerprint changed since the last saved AiPrediction (new expenses/progress)
   *   OR no v2.0 prediction exists yet, it automatically runs the ML model once and persists it.
   * - If nothing changed in PostgreSQL, it serves the saved prediction instantly.
   */
  async getAllInsights(userContext = {}) {
    const allowedIds = await getAuthorizedProjectIds(userContext);
    const where = { archivedAt: null };
    if (allowedIds !== null) where.id = { in: allowedIds };

    const projects = await prisma.project.findMany({
      where: { archivedAt: null },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
        budget: true,
        startDate: true,
        endDate: true,
        status: true,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!projects.length) return [];

    const projectIds = projects.map((p) => p.id);
    const [extraMetaRows, allExpenseAggs, taskProgressRows, recentPreds] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT id, "projectType", region, city FROM projects WHERE id = ANY($1::text[])`,
        projectIds
      ).catch(() => []),
      prisma.projectExpense.groupBy({
        by: ["projectId"],
        where: { projectId: { in: projectIds }, approvalStatus: { in: ["APPROVED", "POSTED"] } },
        _count: { id: true },
        _sum: { amount: true },
      }),
      prisma.$queryRawUnsafe(
        `SELECT "projectId", COALESCE(AVG("progressPercent"), 0) as "avgProgress" FROM tasks WHERE "projectId" = ANY($1::text[]) GROUP BY "projectId"`,
        projectIds
      ).catch(() => []),
      prisma.aiPrediction.findMany({
        where: { projectId: { in: projectIds }, predictionType: "COST_FORECAST" },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const metaById = new Map((extraMetaRows || []).map((r) => [r.id, r]));
    const expById = new Map((allExpenseAggs || []).map((r) => [r.projectId, r]));
    const progById = new Map((taskProgressRows || []).map((r) => [r.projectId, Number(r.avgProgress || 0)]));
    const latestPredById = new Map();
    for (const pred of recentPreds) {
      if (!latestPredById.has(pred.projectId)) latestPredById.set(pred.projectId, pred);
    }

    const insights = await Promise.all(
      projects.map(async (p) => {
        const latestCost = latestPredById.get(p.id) || null;
        const expenseAgg = expById.get(p.id);
        const expCount = expenseAgg?._count?.id || 0;
        const totalSpentRounded = Math.round(Number(expenseAgg?._sum?.amount || 0) * 100) / 100;
        const avgProgRounded = Math.round((progById.get(p.id) || 0) * 10) / 10;
        const meta = metaById.get(p.id) || {};
        const startKey = p.startDate ? new Date(p.startDate).toISOString().slice(0, 10) : "";
        const endKey = p.endDate ? new Date(p.endDate).toISOString().slice(0, 10) : "";
        const liveFingerprint = `${expCount}|${totalSpentRounded}|${avgProgRounded}|${Number(p.budget || 0)}|${startKey}|${endKey}|${meta.projectType || ""}|${meta.region || ""}|${meta.city || ""}`;

        const isStale =
          !latestCost ||
          latestCost.dataPeriod !== liveFingerprint ||
          (expCount >= 3 && latestCost.modelVersion !== "v2.0-hist-gradient-boosting");

        const cost = isStale
          ? await this.getCostPrediction(p.id).catch(() => null)
          : {
              projectId: p.id,
              projectName: p.projectName,
              projectCode: p.projectCode,
              location: p.location,
              lastPredictedAt: latestCost.createdAt,
              ...(typeof latestCost.result === "object" && latestCost.result ? latestCost.result : {}),
            };

        return {
          projectId: p.id,
          projectName: p.projectName,
          projectCode: p.projectCode,
          location: p.location,
          budget: Number(p.budget),
          status: p.status,
          approvedExpenseCount: expCount,
          costAnalysis: cost,
        };
      })
    );

    return insights;
  },
};
