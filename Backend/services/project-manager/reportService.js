import { pmDashboardRepository } from "../../repositories/project-manager/index.js";
import { pmReportRepository as repo } from "../../repositories/project-manager/reportRepository.js";
import { pmBudgetService } from "./budgetService.js";
import { computeActivityProgressFromLogs } from "../scheduleDomain.js";
import {
  addDays,
  endOfMonth,
  formatDateOnly,
  toDateOnly,
  todayDateOnly,
} from "../../utils/scheduleDates.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const REPORT_TYPES = {
  PROJECT_PROGRESS: "Project Progress",
  ACTIVITY: "Activity",
  RESOURCE: "Resource",
  FINANCIAL: "Financial",
};

const RESOURCE_TYPES = {
  ALL: "All Resources",
  MATERIAL: "Material",
  EQUIPMENT: "Equipment",
  WORKFORCE: "Workforce",
};

const STATUS_META = {
  COMPLETED: { label: "Completed", color: "#10b981" },
  IN_PROGRESS: { label: "In Progress", color: "#3b82f6" },
  DELAYED: { label: "Delayed", color: "#f43f5e" },
  NOT_STARTED: { label: "Not Started", color: "#94a3b8" },
  CANCELLED: { label: "Cancelled", color: "#8b5cf6" },
};

const CATEGORY_COLORS = {
  MATERIAL: "#3b82f6",
  EQUIPMENT: "#8b5cf6",
  WORKFORCE: "#10b981",
  OTHER: "#f59e0b",
  CONTINGENCY: "#ec4899",
};
const CATEGORY_LABELS = {
  MATERIAL: "Material",
  EQUIPMENT: "Equipment",
  WORKFORCE: "Workforce",
  OTHER: "Other",
  CONTINGENCY: "Contingency",
};
const CATEGORY_ORDER = ["MATERIAL", "EQUIPMENT", "WORKFORCE", "OTHER", "CONTINGENCY"];

const COLORS = {
  blue: "#3b82f6",
  emerald: "#10b981",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  rose: "#f43f5e",
  cyan: "#06b6d4",
  slate: "#64748b",
};

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const round1 = (value) => Math.round((Number(value) || 0) * 10) / 10;
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function formatCurrency(value, currency = "ETB") {
  const amount = Number(value) || 0;
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `${currency} ${formatted}`;
}

function formatNumber(value, digits = 0) {
  return (Number(value) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

function formatPercent(value, digits = 1) {
  return `${Number(value || 0).toFixed(digits)}%`;
}

function humanizeEnum(value) {
  const text = String(value || "")
    .replace(/_/g, " ")
    .trim()
    .toLowerCase();
  if (!text) return "—";
  return text.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function parseRequiredDate(value, label) {
  const text = String(value || "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) fail(400, `${label} must be a valid date in YYYY-MM-DD format`);
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (formatDateOnly(date) !== text) fail(400, `${label} must be a valid date`);
  return date;
}

const dayDiff = (a, b) => Math.round((b.getTime() - a.getTime()) / DAY_MS);
const inclusiveDays = (a, b) => (a && b && b >= a ? dayDiff(a, b) + 1 : 0);
const minDate = (a, b) => (a <= b ? a : b);
const maxDate = (a, b) => (a >= b ? a : b);
const inRange = (date, start, end) => Boolean(date && date >= start && date <= end);
const overlaps = (startA, endA, startB, endB) =>
  Boolean(startA && endA && startB && endB && startA <= endB && endA >= startB);

function overlapDays(startA, endA, startB, endB) {
  const start = maxDate(startA, startB);
  const end = minDate(endA, endB);
  if (start > end) return 0;
  return inclusiveDays(start, end);
}

function buildBuckets(startDate, endDate) {
  const totalDays = inclusiveDays(startDate, endDate);
  const buckets = [];

  if (totalDays <= 16) {
    for (let index = 0; index < totalDays; index += 1) {
      const day = addDays(startDate, index);
      buckets.push({ start: day, end: day, label: formatDateOnly(day) });
    }
    return buckets;
  }

  if (totalDays <= 120) {
    let cursor = startDate;
    while (cursor <= endDate) {
      const bucketEnd = minDate(addDays(cursor, 6), endDate);
      buckets.push({ start: cursor, end: bucketEnd, label: formatDateOnly(bucketEnd) });
      cursor = addDays(bucketEnd, 1);
    }
    return buckets;
  }

  let cursor = startDate;
  while (cursor <= endDate) {
    const bucketEnd = minDate(endOfMonth(cursor), endDate);
    buckets.push({ start: cursor, end: bucketEnd, label: formatDateOnly(bucketEnd) });
    cursor = addDays(bucketEnd, 1);
  }
  return buckets;
}

/* -------------------------------------------------------------------------- */
/*  Activity progress helpers                                                 */
/* -------------------------------------------------------------------------- */

function buildActivityContext(activities, logs) {
  const logsByActivity = new Map();
  for (const log of logs) {
    const list = logsByActivity.get(log.activityId) || [];
    list.push(log);
    logsByActivity.set(log.activityId, list);
  }

  const records = activities.map((activity) => ({
    ...activity,
    plannedStart: activity.plannedStartDate ? toDateOnly(activity.plannedStartDate) : null,
    plannedEnd: activity.plannedEndDate ? toDateOnly(activity.plannedEndDate) : null,
    completedDate: activity.completedAt ? toDateOnly(activity.completedAt) : null,
    progressPercent: clamp(Number(activity.progressPercent) || 0, 0, 100),
    milestoneWeight: Math.max(0, Number(activity.milestoneWeight) || 0),
    logs: logsByActivity.get(activity.id) || [],
  }));

  const positiveWeight = records
    .filter((record) => record.status !== "CANCELLED")
    .reduce((sum, record) => sum + record.milestoneWeight, 0);

  return { records, positiveWeight };
}

function activityWeight(record, positiveWeight) {
  return positiveWeight > 0 ? record.milestoneWeight : 1;
}

function plannedProgressAt(record, date) {
  if (!record.plannedStart || !record.plannedEnd) return 0;
  if (date >= record.plannedEnd) return 100;
  if (date <= record.plannedStart) return 0;
  const span = dayDiff(record.plannedStart, record.plannedEnd);
  if (span <= 0) return 100;
  const elapsed = dayDiff(record.plannedStart, date);
  return round1(clamp((elapsed / span) * 100, 0, 100));
}

function isActivityCompletedAt(record, date) {
  return (
    record.status === "COMPLETED" &&
    (!record.completedDate || record.completedDate <= date)
  );
}

function actualProgressAt(record, date) {
  if (!record.logs.length) {
    if (isActivityCompletedAt(record, date)) return 100;
    return record.progressPercent;
  }
  if (isActivityCompletedAt(record, date)) return 100;

  const logsUpTo = record.logs.filter((log) => {
    const workDate = toDateOnly(log.workDate);
    return workDate && workDate <= date;
  });
  if (!logsUpTo.length) return 0;

  const computed = computeActivityProgressFromLogs({
    isMeasurable: Boolean(record.isMeasurable),
    plannedQuantity: Number(record.plannedQuantity) || 0,
    approvedLogs: logsUpTo,
  });
  return round1(clamp(Number(computed) || 0, 0, 100));
}

function classifyActivity(record, actualProgress, asOf) {
  if (record.status === "CANCELLED") return "CANCELLED";
  if (isActivityCompletedAt(record, asOf)) return "COMPLETED";
  if (record.plannedEnd && record.plannedEnd < asOf) return "DELAYED";
  if (
    record.status === "IN_PROGRESS" ||
    record.status === "SUBMITTED_FOR_REVIEW" ||
    record.status === "BLOCKED" ||
    actualProgress > 0
  ) {
    return "IN_PROGRESS";
  }
  return "NOT_STARTED";
}

function weightedProgress(records, valueFn, positiveWeight) {
  const active = records.filter((record) => record.status !== "CANCELLED");
  if (!active.length) return 0;

  let totalWeight = 0;
  let weightedTotal = 0;
  for (const record of active) {
    const weight = activityWeight(record, positiveWeight);
    if (weight <= 0) continue;
    totalWeight += weight;
    weightedTotal += valueFn(record) * weight;
  }

  if (totalWeight <= 0) {
    return round1(active.reduce((sum, record) => sum + valueFn(record), 0) / active.length);
  }
  return round1(weightedTotal / totalWeight);
}

function filterActivitiesForPeriod(records, startDate, endDate, activityId) {
  if (activityId) return records.filter((record) => record.id === activityId);
  return records.filter((record) => {
    if (record.plannedStart && record.plannedEnd) {
      if (overlaps(record.plannedStart, record.plannedEnd, startDate, endDate)) return true;
    } else if (record.plannedStart || record.plannedEnd) {
      const date = record.plannedStart || record.plannedEnd;
      if (inRange(date, startDate, endDate)) return true;
    } else {
      return true;
    }

    if (record.completedDate && inRange(record.completedDate, startDate, endDate)) return true;

    return record.logs.some((log) => {
      const workDate = toDateOnly(log.workDate);
      return workDate && inRange(workDate, startDate, endDate);
    });
  });
}

function buildStatusChart(rows, title) {
  const order = [
    "COMPLETED",
    "IN_PROGRESS",
    "DELAYED",
    "NOT_STARTED",
    "CANCELLED",
  ];
  const counts = {};
  for (const row of rows) {
    counts[row.statusKey] = (counts[row.statusKey] || 0) + 1;
  }
  const items = order
    .map((key) => ({
      key,
      label: STATUS_META[key].label,
      value: counts[key] || 0,
      color: STATUS_META[key].color,
    }))
    .filter((item) => item.value > 0);

  return {
    chartType: "donut",
    title,
    unit: "count",
    items,
    hasData: items.length > 0,
  };
}

/* -------------------------------------------------------------------------- */
/*  Project Progress Report                                                   */
/* -------------------------------------------------------------------------- */

async function buildProjectProgressReport({ project, startDate, endDate, activityId }) {
  const [activitiesRaw, logs] = await Promise.all([
    repo.findProjectActivities(project.id),
    repo.findApprovedWorkLogs(project.id),
  ]);
  const { records, positiveWeight } = buildActivityContext(activitiesRaw, logs);
  const scoped = filterActivitiesForPeriod(records, startDate, endDate, activityId);
  const asOf = minDate(endDate, todayDateOnly());

  const rows = scoped.map((record) => {
    const actual = actualProgressAt(record, asOf);
    const planned = plannedProgressAt(record, asOf);
    const statusKey = classifyActivity(record, actual, asOf);
    return {
      id: record.id,
      activityId: `ACT-${record.id.slice(0, 8).toUpperCase()}`,
      activityName: record.title,
      plannedProgress: planned,
      actualProgress: actual,
      progressDifference: round1(actual - planned),
      statusKey,
      statusLabel: STATUS_META[statusKey].label,
    };
  });

  const plannedOverall = weightedProgress(
    scoped,
    (record) => plannedProgressAt(record, asOf),
    positiveWeight
  );
  const actualOverall = weightedProgress(
    scoped,
    (record) => actualProgressAt(record, asOf),
    positiveWeight
  );
  const completedCount = rows.filter((row) => row.statusKey === "COMPLETED").length;
  const delayedCount = rows.filter((row) => row.statusKey === "DELAYED").length;

  const kpis = [
    {
      key: "actualProgress",
      label: "Actual Progress",
      value: formatPercent(actualOverall),
      rawValue: actualOverall,
      hint: `Weighted average as of ${formatDateOnly(asOf)}`,
      tone: "blue",
    },
    {
      key: "plannedProgress",
      label: "Planned Progress",
      value: formatPercent(plannedOverall),
      rawValue: plannedOverall,
      hint: `Schedule baseline as of ${formatDateOnly(asOf)}`,
      tone: "violet",
    },
    {
      key: "completedActivities",
      label: "Completed Activities",
      value: formatNumber(completedCount),
      rawValue: completedCount,
      hint: `${rows.length} ${rows.length === 1 ? "activity" : "activities"} in scope`,
      tone: "emerald",
    },
    {
      key: "delayedActivities",
      label: "Delayed Activities",
      value: formatNumber(delayedCount),
      rawValue: delayedCount,
      hint: delayedCount > 0 ? "Past planned end date" : "No overdue activities",
      tone: delayedCount > 0 ? "rose" : "emerald",
    },
  ];

  const points = buildBuckets(startDate, endDate).map((bucket) => ({
    label: bucket.label,
    planned: weightedProgress(
      scoped,
      (record) => plannedProgressAt(record, bucket.end),
      positiveWeight
    ),
    actual: weightedProgress(
      scoped,
      (record) => actualProgressAt(record, minDate(bucket.end, asOf)),
      positiveWeight
    ),
  }));

  const primary = {
    chartType: "line",
    title: "Planned vs Actual Progress Over Time",
    unit: "percent",
    series: [
      { key: "planned", name: "Planned Progress", color: COLORS.blue },
      { key: "actual", name: "Actual Progress", color: COLORS.emerald },
    ],
    points,
    hasData: points.some((point) => point.planned > 0 || point.actual > 0),
    emptyText: "No progress data for the selected filters.",
  };
  const secondary = buildStatusChart(rows, "Activity Status Distribution");
  secondary.emptyText = "No activity status data for the selected filters.";

  const tables = [
    {
      id: "project-progress",
      title: "Activity Progress Details",
      columns: [
        { key: "activityId", label: "Activity ID", type: "text" },
        { key: "activityName", label: "Activity Name", type: "text" },
        { key: "plannedProgress", label: "Planned Progress", type: "percent" },
        { key: "actualProgress", label: "Actual Progress", type: "percent" },
        { key: "progressDifference", label: "Progress Difference", type: "percentDiff" },
        { key: "statusLabel", label: "Status", type: "status" },
      ],
      rows,
    },
  ];

  const notes = [
    `Actual progress is calculated from approved site work logs up to ${formatDateOnly(asOf)}.`,
    `Planned progress is schedule-based as of ${formatDateOnly(asOf)}.`,
    "Overall progress is weighted by milestone weights; equal weights are used when no weights are configured.",
  ];

  return { kpis, charts: { primary, secondary }, tables, notes };
}

/* -------------------------------------------------------------------------- */
/*  Activity Report                                                           */
/* -------------------------------------------------------------------------- */

async function buildActivityReport({ project, startDate, endDate, activityId }) {
  const [activitiesRaw, logs] = await Promise.all([
    repo.findProjectActivities(project.id),
    repo.findApprovedWorkLogs(project.id),
  ]);
  const { records } = buildActivityContext(activitiesRaw, logs);
  const scoped = filterActivitiesForPeriod(records, startDate, endDate, activityId);
  const asOf = minDate(endDate, todayDateOnly());

  const rows = scoped.map((record) => {
    const actual = actualProgressAt(record, asOf);
    const statusKey = classifyActivity(record, actual, asOf);

    const logsUpTo = record.logs.filter((log) => {
      const workDate = toDateOnly(log.workDate);
      return workDate && workDate <= asOf;
    });
    const sortedLogs = [...logsUpTo].sort((a, b) => {
      const diff = toDateOnly(a.workDate) - toDateOnly(b.workDate);
      if (diff !== 0) return diff;
      return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    });
    const earliestLog = sortedLogs.length ? toDateOnly(sortedLogs[0].workDate) : null;
    const latestLog = sortedLogs.length
      ? toDateOnly(sortedLogs[sortedLogs.length - 1].workDate)
      : null;

    const completed = isActivityCompletedAt(record, asOf);
    const actualStart = earliestLog;
    const actualEnd = completed ? record.completedDate || latestLog : null;

    const plannedDuration =
      record.plannedStart && record.plannedEnd && record.plannedEnd >= record.plannedStart
        ? inclusiveDays(record.plannedStart, record.plannedEnd)
        : null;
    const actualDuration =
      actualStart && actualEnd && actualEnd >= actualStart
        ? inclusiveDays(actualStart, actualEnd)
        : null;

    let delayDays = 0;
    if (statusKey === "DELAYED" && record.plannedEnd && record.plannedEnd < asOf) {
      delayDays = Math.max(0, dayDiff(record.plannedEnd, asOf));
    } else if (
      statusKey === "COMPLETED" &&
      actualEnd &&
      record.plannedEnd &&
      actualEnd > record.plannedEnd
    ) {
      delayDays = dayDiff(record.plannedEnd, actualEnd);
    }

    return {
      id: record.id,
      activityName: record.title,
      plannedStart: formatDateOnly(record.plannedStart),
      plannedEnd: formatDateOnly(record.plannedEnd),
      actualStart: formatDateOnly(actualStart),
      actualEnd: formatDateOnly(actualEnd),
      progressPercent: actual,
      delayDays,
      plannedDuration,
      actualDuration,
      statusKey,
      statusLabel: STATUS_META[statusKey].label,
    };
  });

  const total = rows.length;
  const completedCount = rows.filter((row) => row.statusKey === "COMPLETED").length;
  const inProgressCount = rows.filter((row) => row.statusKey === "IN_PROGRESS").length;
  const delayedCount = rows.filter((row) => row.statusKey === "DELAYED").length;

  const kpis = [
    {
      key: "totalActivities",
      label: "Total Activities",
      value: formatNumber(total),
      rawValue: total,
      hint: "Activities in the selected period",
      tone: "blue",
    },
    {
      key: "completedActivities",
      label: "Completed Activities",
      value: formatNumber(completedCount),
      rawValue: completedCount,
      hint: total > 0 ? `${formatPercent((completedCount / total) * 100)} of activities` : "No activities",
      tone: "emerald",
    },
    {
      key: "inProgressActivities",
      label: "In Progress",
      value: formatNumber(inProgressCount),
      rawValue: inProgressCount,
      hint: "Currently being executed",
      tone: "violet",
    },
    {
      key: "delayedActivities",
      label: "Delayed Activities",
      value: formatNumber(delayedCount),
      rawValue: delayedCount,
      hint: delayedCount > 0 ? "Past planned end date" : "No overdue activities",
      tone: delayedCount > 0 ? "rose" : "emerald",
    },
  ];

  const durationPoints = rows
    .filter((row) => row.plannedDuration != null || row.actualDuration != null)
    .map((row) => ({
      label: row.activityName,
      planned: row.plannedDuration,
      actual: row.actualDuration,
      unit: "days",
    }));

  const primary = {
    chartType: "groupedBars",
    title: "Planned vs Actual Duration by Activity",
    unit: "days",
    series: [
      { key: "planned", name: "Planned Duration", color: COLORS.blue },
      { key: "actual", name: "Actual Duration", color: COLORS.emerald },
    ],
    points: durationPoints,
    hasData: durationPoints.some(
      (point) => Number(point.planned) > 0 || Number(point.actual) > 0
    ),
    emptyText: "No duration data available for the selected filters.",
  };
  const secondary = buildStatusChart(rows, "Activities by Status");
  secondary.emptyText = "No activity status data for the selected filters.";

  const tables = [
    {
      id: "activity-report",
      title: "Activity Details",
      columns: [
        { key: "activityName", label: "Activity Name", type: "text" },
        { key: "plannedStart", label: "Planned Start", type: "date" },
        { key: "plannedEnd", label: "Planned End", type: "date" },
        { key: "actualStart", label: "Actual Start", type: "date" },
        { key: "actualEnd", label: "Actual End", type: "date" },
        { key: "progressPercent", label: "Progress", type: "percent" },
        { key: "delayDays", label: "Delay Days", type: "days" },
        { key: "statusLabel", label: "Status", type: "status" },
      ],
      rows: rows.map(({ id, plannedDuration, actualDuration, plans, ...row }) => row),
    },
  ];

  const notes = [
    `Delayed activities are unfinished activities whose planned end date has passed as of ${formatDateOnly(asOf)}.`,
    "Actual start dates come from the earliest approved work log; actual end dates come from verified completion.",
    "Actual duration is shown only when both actual start and actual end dates are available.",
  ];

  return { kpis, charts: { primary, secondary }, tables, notes };
}

/* -------------------------------------------------------------------------- */
/*  Resource Report                                                           */
/* -------------------------------------------------------------------------- */

function summarizeBudgetExpenses(budget, startDate, endDate, activityId) {
  const ledger = budget?.expenseLedger?.expenses || [];
  const byCategory = {
    MATERIAL: 0,
    EQUIPMENT: 0,
    WORKFORCE: 0,
    OTHER: 0,
    CONTINGENCY: 0,
  };
  const expenses = [];

  for (const expense of ledger) {
    const date = expense.date ? toDateOnly(expense.date) : null;
    if (!date || !inRange(date, startDate, endDate)) continue;
    if (activityId && expense.activityId !== activityId) continue;

    const category = String(expense.categoryKey || "OTHER").toUpperCase();
    if (byCategory[category] === undefined) byCategory[category] = 0;
    byCategory[category] += toNumber(expense.amount);
    expenses.push({ ...expense, dateOnly: date });
  }

  for (const key of Object.keys(byCategory)) byCategory[key] = round2(byCategory[key]);
  const total = round2(
    Object.values(byCategory).reduce((sum, value) => sum + value, 0)
  );

  return { byCategory, expenses, total };
}

function materialGroupKey(row) {
  const name = String(row.name || "Unnamed material").trim().toLowerCase();
  const unit = String(row.unit || "").trim().toLowerCase();
  return `${name}|${unit}`;
}

function buildMaterialReport({ data, startDate, endDate, currency, expensesByCategory }) {
  const map = new Map();
  const ensure = (row) => {
    const key = materialGroupKey(row);
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: String(row.name || "Unnamed material").trim(),
        unit: String(row.unit || "").trim(),
        plannedQty: 0,
        receivedQty: 0,
        usedQty: 0,
        stockReceivedQty: 0,
        stockUsedQty: 0,
      });
    }
    const entry = map.get(key);
    if (row.name) entry.name = String(row.name).trim();
    if (row.unit) entry.unit = String(row.unit).trim();
    return entry;
  };

  for (const row of data.planRows) {
    const entry = ensure(row);
    entry.plannedQty += toNumber(row.plannedQty);
  }
  for (const row of data.deliveryRows) {
    const entry = ensure(row);
    entry.receivedQty += toNumber(row.receivedQty);
    entry.stockReceivedQty += toNumber(row.stockReceivedQty);
  }
  for (const row of data.consumptionRows) {
    const entry = ensure(row);
    entry.usedQty += toNumber(row.usedQty);
    entry.stockUsedQty += toNumber(row.stockUsedQty);
  }

  const rows = [...map.values()]
    .map((row) => ({
      ...row,
      item: row.name,
      plannedQty: round2(row.plannedQty),
      receivedQty: round2(row.receivedQty),
      usedQty: round2(row.usedQty),
      remainingStock: round2(row.stockReceivedQty - row.stockUsedQty),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const itemsUsed = rows.filter((row) => row.usedQty > 0).length;
  const plannedItems = rows.filter((row) => row.plannedQty > 0).length;
  const receivedItems = rows.filter((row) => row.receivedQty > 0).length;
  const expenses = round2(expensesByCategory.MATERIAL || 0);
  const hasRows = rows.length > 0;

  const kpis = [
    {
      key: "materialItemsUsed",
      label: "Material Items Used",
      value: formatNumber(itemsUsed),
      rawValue: itemsUsed,
      hint: "Distinct materials used in the selected period",
      tone: "blue",
    },
    {
      key: "materialsReceived",
      label: "Materials Received",
      value: formatNumber(receivedItems),
      rawValue: receivedItems,
      hint: "Items with confirmed deliveries in the period",
      tone: "violet",
    },
    {
      key: "plannedMaterialItems",
      label: "Planned Material Items",
      value: formatNumber(plannedItems),
      rawValue: plannedItems,
      hint: "Items in the project resource plan",
      tone: "cyan",
    },
    {
      key: "materialExpenses",
      label: "Material Expenses",
      value: formatCurrency(expenses, currency),
      rawValue: expenses,
      hint: "Confirmed material costs in the period",
      tone: "amber",
    },
  ];

  const chartPoints = rows
    .filter((row) => row.plannedQty > 0 || row.usedQty > 0)
    .map((row) => ({
      label: row.name,
      planned: row.plannedQty,
      actual: row.usedQty,
      unit: row.unit || "units",
    }));

  const utilizationItems = rows
    .filter((row) => row.stockReceivedQty > 0 || row.usedQty > 0)
    .map((row) => ({
      label: row.name,
      value:
        row.stockReceivedQty > 0
          ? round1((row.stockUsedQty / row.stockReceivedQty) * 100)
          : null,
      display:
        row.stockReceivedQty > 0
          ? `${formatNumber(row.stockUsedQty, 2)} used / ${formatNumber(
              row.stockReceivedQty,
              2
            )} received by ${formatDateOnly(endDate)}`
          : `${formatNumber(row.usedQty, 2)} ${row.unit || "units"} used in period (no receipts)`,
      color: COLORS.blue,
      active: row.stockReceivedQty > 0 || row.usedQty > 0,
    }));

  const primary = {
    chartType: "groupedBars",
    title: "Planned vs Actual Usage by Material",
    unit: "number",
    series: [
      { key: "planned", name: "Planned Qty", color: COLORS.blue },
      { key: "actual", name: "Used Qty", color: COLORS.emerald },
    ],
    points: chartPoints,
    hasData: chartPoints.some(
      (point) => Number(point.planned) > 0 || Number(point.actual) > 0
    ),
    emptyText: "No planned or used material quantities for the selected filters.",
    perPointUnit: true,
  };
  const secondary = {
    chartType: "percentBars",
    title: "Stock Utilization",
    unit: "percent",
    items: utilizationItems,
    hasData: utilizationItems.some((item) => item.active),
    emptyText: "No stock activity for the selected filters.",
  };

  const section = {
    id: "materials",
    resourceType: "MATERIAL",
    title: "Material Usage",
    columns: [
      { key: "item", label: "Item", type: "text" },
      { key: "unit", label: "Unit", type: "text" },
      { key: "plannedQty", label: "Planned Qty", type: "number" },
      { key: "receivedQty", label: "Received Qty", type: "number" },
      { key: "usedQty", label: "Used Qty", type: "number" },
      { key: "remainingStock", label: "Remaining Stock", type: "number" },
    ],
    rows,
  };

  return {
    kpis,
    chartPrimary: primary,
    chartSecondary: secondary,
    section,
    metrics: {
      itemsUsed,
      plannedItems,
      receivedItems,
      expenses,
      utilization:
        receivedItems > 0 ? round1((itemsUsed / receivedItems) * 100) : null,
    },
  };
}

function buildEquipmentReport({ data, startDate, endDate, currency, expensesByCategory, activityId }) {
  const today = todayDateOnly();
  const usageByEquipment = new Map(data.usageRows.map((row) => [row.equipmentId, row]));
  const allocationsByEquipment = new Map();
  for (const allocation of data.allocationRows) {
    const list = allocationsByEquipment.get(allocation.equipmentId) || [];
    list.push(allocation);
    allocationsByEquipment.set(allocation.equipmentId, list);
  }

  const planByName = new Map();
  for (const plan of data.planRows) {
    const key = String(plan.name || "").trim().toLowerCase();
    if (!key) continue;
    let days = toNumber(plan.duration);
    const unit = String(plan.durationUnit || "DAYS").toUpperCase();
    if (days > 0) {
      if (unit.includes("HOUR")) days /= 8;
      else if (unit.includes("WEEK")) days *= 7;
      else if (unit.includes("MONTH")) days *= 30;
    } else if (plan.startDate && plan.endDate) {
      days = inclusiveDays(toDateOnly(plan.startDate), toDateOnly(plan.endDate));
    }
    const plannedQuantity = Math.max(0, toNumber(plan.plannedQuantity));
    const existing = planByName.get(key);
    if (existing) {
      existing.plannedDays = Math.max(existing.plannedDays, days);
      existing.plannedUnits += plannedQuantity;
    } else {
      planByName.set(key, {
        name: plan.name,
        plannedDays: days,
        plannedUnits: plannedQuantity,
      });
    }
  }

  let equipmentList = data.equipmentRows;
  if (activityId) {
    const allowedIds = new Set([
      ...data.allocationRows.map((row) => row.equipmentId),
      ...data.usageRows.map((row) => row.equipmentId),
    ]);
    equipmentList = equipmentList.filter(
      (equipment) =>
        allowedIds.has(equipment.id) ||
        planByName.has(String(equipment.name || "").trim().toLowerCase())
    );
  }

  const rows = equipmentList.map((equipment) => {
    const allocations = allocationsByEquipment.get(equipment.id) || [];
    const latestAllocation = allocations[0] || null;
    const assignedActivity =
      latestAllocation?.activityTitle ||
      equipment.assignedActivityName ||
      "Unassigned";

    let actualDays = 0;
    for (const allocation of allocations) {
      const start = allocation.startDate ? toDateOnly(allocation.startDate) : null;
      if (!start) continue;
      const rawEnd =
        allocation.returnedAt || allocation.returnDate || allocation.endDate || today;
      let end = toDateOnly(rawEnd) || today;
      if (end > today) end = today;
      if (end < start) continue;
      actualDays += overlapDays(start, end, startDate, endDate);
    }

    const usage = usageByEquipment.get(equipment.id);
    if (actualDays <= 0 && usage && toNumber(usage.operatingHours) > 0) {
      actualDays = toNumber(usage.operatingHours) / 8;
    }

    const plan = planByName.get(String(equipment.name || "").trim().toLowerCase());
    let plannedDays = plan?.plannedDays > 0 ? plan.plannedDays : null;
    if (plannedDays == null && latestAllocation?.startDate && latestAllocation?.endDate) {
      plannedDays = inclusiveDays(
        toDateOnly(latestAllocation.startDate),
        toDateOnly(latestAllocation.endDate)
      );
    }

    const ownershipKey = String(equipment.ownership || "").toUpperCase();
    const ownershipLabel =
      ownershipKey === "COMPANY_OWNED"
        ? "Owned"
        : ownershipKey === "RENTED"
        ? "Rented"
        : humanizeEnum(ownershipKey);

    const statusKey = String(equipment.status || "AVAILABLE").toUpperCase();

    return {
      id: equipment.id,
      name: equipment.name || equipment.code || "Equipment",
      ownershipKey,
      ownershipLabel,
      assignedActivity,
      plannedDays: plannedDays != null ? round1(plannedDays) : null,
      actualDays: round1(actualDays),
      statusKey,
      statusLabel: humanizeEnum(statusKey),
    };
  });

  const inUse = rows.filter(
    (row) =>
      ["ASSIGNED", "ON_SITE"].includes(row.statusKey) || row.actualDays > 0
  ).length;
  const fleetCount = rows.length;
  const operatingHours = round1(
    data.usageRows.reduce((sum, row) => sum + toNumber(row.operatingHours), 0)
  );
  const plannedUnits = round2(
    [...planByName.values()].reduce((sum, plan) => sum + plan.plannedUnits, 0)
  );
  const expenses = round2(expensesByCategory.EQUIPMENT || 0);

  const kpis = [
    {
      key: "equipmentInUse",
      label: "Equipment In Use",
      value: formatNumber(inUse),
      rawValue: inUse,
      hint: "Assigned, on site, or active during the period",
      tone: "violet",
    },
    {
      key: "equipmentFleet",
      label: "Project Fleet",
      value: formatNumber(fleetCount),
      rawValue: fleetCount,
      hint: "Equipment linked to this project",
      tone: "blue",
    },
    {
      key: "operatingHours",
      label: "Operating Hours",
      value: `${formatNumber(operatingHours, 1)} h`,
      rawValue: operatingHours,
      hint: "Logged usage within the selected period",
      tone: "cyan",
    },
    {
      key: "equipmentExpenses",
      label: "Equipment Expenses",
      value: formatCurrency(expenses, currency),
      rawValue: expenses,
      hint: "Confirmed equipment costs in the period",
      tone: "amber",
    },
  ];

  const chartPoints = [...rows]
    .filter((row) => row.plannedDays != null || row.actualDays > 0)
    .sort(
      (a, b) =>
        Math.max(Number(b.plannedDays || 0), b.actualDays) -
        Math.max(Number(a.plannedDays || 0), a.actualDays)
    )
    .slice(0, 14)
    .map((row) => ({
      label: row.name,
      planned: row.plannedDays,
      actual: row.actualDays,
      unit: "days",
    }));

  const utilizationItems = rows
    .filter((row) => row.plannedDays != null || row.actualDays > 0)
    .map((row) => ({
      label: row.name,
      value:
        row.plannedDays != null && row.plannedDays > 0
          ? round1((row.actualDays / row.plannedDays) * 100)
          : null,
      display:
        row.plannedDays != null && row.plannedDays > 0
          ? `${formatNumber(row.actualDays, 1)} / ${formatNumber(row.plannedDays, 1)} days`
          : `${formatNumber(row.actualDays, 1)} days actual (no plan)`,
      color: COLORS.violet,
      active: row.plannedDays != null || row.actualDays > 0,
    }));

  const primary = {
    chartType: "groupedBars",
    title: "Planned vs Actual Duration by Equipment",
    unit: "days",
    series: [
      { key: "planned", name: "Planned Duration", color: COLORS.violet },
      { key: "actual", name: "Actual Duration", color: COLORS.emerald },
    ],
    points: chartPoints,
    hasData: chartPoints.some(
      (point) => Number(point.planned) > 0 || Number(point.actual) > 0
    ),
    emptyText: "No equipment duration data for the selected filters.",
  };
  const secondary = {
    chartType: "percentBars",
    title: "Equipment Utilization",
    unit: "percent",
    items: utilizationItems,
    hasData: utilizationItems.some((item) => item.active),
    emptyText: "No equipment utilization data for the selected filters.",
  };

  const section = {
    id: "equipment",
    resourceType: "EQUIPMENT",
    title: "Equipment Usage",
    columns: [
      { key: "name", label: "Equipment Name", type: "text" },
      { key: "ownershipLabel", label: "Owned/Rented", type: "text" },
      { key: "assignedActivity", label: "Assigned Activity", type: "text" },
      { key: "plannedDays", label: "Planned Duration", type: "days" },
      { key: "actualDays", label: "Actual Duration", type: "days" },
      { key: "statusLabel", label: "Status", type: "status" },
    ],
    rows,
  };

  return {
    kpis,
    chartPrimary: primary,
    chartSecondary: secondary,
    section,
    metrics: {
      inUse,
      fleetCount,
      plannedUnits,
      expenses,
      operatingHours,
      utilization: fleetCount > 0 ? round1((inUse / fleetCount) * 100) : null,
    },
  };
}

function prettifyTrade(value) {
  const text = String(value || "")
    .replace(/_/g, " ")
    .trim()
    .toLowerCase();
  if (!text) return "";
  return text.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function buildWorkforceReport({ data, startDate, endDate, currency, expensesByCategory }) {
  const assignmentRows = data.assignmentRows.filter((assignment) => {
    const start = assignment.startDate ? toDateOnly(assignment.startDate) : startDate;
    const end = assignment.endDate ? toDateOnly(assignment.endDate) : endDate;
    return overlaps(start, end, startDate, endDate);
  });

  const planRows = data.planRows.filter((plan) => {
    const start = plan.startDate ? toDateOnly(plan.startDate) : null;
    const end = plan.endDate ? toDateOnly(plan.endDate) : null;
    if (!start && !end) return true;
    return overlaps(start || end, end || start, startDate, endDate);
  });

  const employees = new Map();
  const ensureEmployee = (employeeId, fullName, trade) => {
    if (!employees.has(employeeId)) {
      employees.set(employeeId, {
        employeeId,
        fullName: fullName || "Worker",
        trade: trade || "",
        activities: new Set(),
        plannedHours: 0,
        actualHours: 0,
        overtimeHours: 0,
      });
    }
    const entry = employees.get(employeeId);
    if (fullName && entry.fullName === "Worker") entry.fullName = fullName;
    if (trade && !entry.trade) entry.trade = trade;
    return entry;
  };

  for (const assignment of assignmentRows) {
    const entry = ensureEmployee(
      assignment.employeeId,
      assignment.fullName,
      assignment.trade
    );
    if (assignment.activityTitle) entry.activities.add(assignment.activityTitle);
    const rawStart = assignment.startDate ? toDateOnly(assignment.startDate) : startDate;
    const rawEnd = assignment.endDate ? toDateOnly(assignment.endDate) : endDate;
    const start = maxDate(rawStart, startDate);
    const end = minDate(rawEnd, endDate);
    if (start <= end) {
      entry.plannedHours += inclusiveDays(start, end) * 8;
    }
  }

  for (const attendance of data.attendanceRows) {
    const entry = ensureEmployee(
      attendance.employeeId,
      attendance.fullName,
      attendance.trade
    );
    entry.actualHours += toNumber(attendance.workHours);
    entry.overtimeHours += toNumber(attendance.overtimeHours);
  }

  const rows = [...employees.values()]
    .filter(
      (entry) =>
        entry.plannedHours > 0 || entry.actualHours > 0 || entry.overtimeHours > 0
    )
    .map((entry) => {
      const tradeLabel = prettifyTrade(entry.trade);
      return {
        id: entry.employeeId,
        worker: tradeLabel ? `${entry.fullName} (${tradeLabel})` : entry.fullName,
        fullName: entry.fullName,
        assignedActivity:
          entry.activities.size > 0 ? [...entry.activities].join(", ") : "Unassigned",
        plannedHours: round1(entry.plannedHours),
        actualHours: round1(entry.actualHours),
        overtimeHours: round1(entry.overtimeHours),
      };
    })
    .sort((a, b) => a.worker.localeCompare(b.worker));

  const assignedWorkers = rows.length;
  const plannedWorkers = planRows.reduce(
    (sum, plan) => sum + Math.max(0, toNumber(plan.plannedWorkers)),
    0
  );
  const actualHours = round1(
    rows.reduce((sum, row) => sum + row.actualHours, 0)
  );
  const overtimeHours = round1(
    rows.reduce((sum, row) => sum + row.overtimeHours, 0)
  );
  const expenses = round2(expensesByCategory.WORKFORCE || 0);

  const kpis = [
    {
      key: "assignedWorkers",
      label: "Assigned Workers",
      value: formatNumber(assignedWorkers),
      rawValue: assignedWorkers,
      hint: "Workers assigned or on attendance in the period",
      tone: "emerald",
    },
    {
      key: "plannedWorkers",
      label: "Planned Workforce",
      value: formatNumber(plannedWorkers),
      rawValue: plannedWorkers,
      hint: "Planned headcount from the workforce plan",
      tone: "blue",
    },
    {
      key: "actualWorkHours",
      label: "Actual Hours",
      value: `${formatNumber(actualHours, 1)} h`,
      rawValue: actualHours,
      hint: "Recorded attendance hours in the period",
      tone: "cyan",
    },
    {
      key: "overtimeHours",
      label: "Overtime Hours",
      value: `${formatNumber(overtimeHours, 1)} h`,
      rawValue: overtimeHours,
      hint: "Recorded overtime in the period",
      tone: overtimeHours > 0 ? "amber" : "emerald",
    },
  ];

  const chartPoints = rows.map((row) => ({
    label: row.fullName,
    planned: row.plannedHours,
    actual: row.actualHours,
    unit: "hours",
  }));

  const utilizationItems = rows
    .filter((row) => row.plannedHours > 0 || row.actualHours > 0)
    .map((row) => ({
      label: row.fullName,
      value:
        row.plannedHours > 0
          ? round1((row.actualHours / row.plannedHours) * 100)
          : null,
      display:
        row.plannedHours > 0
          ? `${formatNumber(row.actualHours, 1)} / ${formatNumber(row.plannedHours, 1)} hrs`
          : `${formatNumber(row.actualHours, 1)} hrs actual (no plan)`,
      color: COLORS.emerald,
      active: row.plannedHours > 0 || row.actualHours > 0,
    }));

  const primary = {
    chartType: "groupedBars",
    title: "Planned vs Actual Hours by Worker",
    unit: "hours",
    series: [
      { key: "planned", name: "Planned Hours", color: COLORS.blue },
      { key: "actual", name: "Actual Hours", color: COLORS.emerald },
    ],
    points: chartPoints,
    hasData: chartPoints.some(
      (point) => Number(point.planned) > 0 || Number(point.actual) > 0
    ),
    emptyText: "No workforce hours for the selected filters.",
  };
  const secondary = {
    chartType: "percentBars",
    title: "Workforce Utilization",
    unit: "percent",
    items: utilizationItems,
    hasData: utilizationItems.some((item) => item.active),
    emptyText: "No workforce utilization data for the selected filters.",
  };

  const section = {
    id: "workforce",
    resourceType: "WORKFORCE",
    title: "Workforce Usage",
    columns: [
      { key: "worker", label: "Worker/Crew", type: "text" },
      { key: "assignedActivity", label: "Assigned Activity", type: "text" },
      { key: "plannedHours", label: "Planned Hours", type: "hours" },
      { key: "actualHours", label: "Actual Hours", type: "hours" },
      { key: "overtimeHours", label: "Overtime", type: "hours" },
    ],
    rows: rows.map(({ id, fullName, ...row }) => row),
  };

  return {
    kpis,
    chartPrimary: primary,
    chartSecondary: secondary,
    section,
    metrics: {
      assignedWorkers,
      plannedWorkers,
      actualHours,
      overtimeHours,
      expenses,
      utilization:
        plannedWorkers > 0 ? round1((assignedWorkers / plannedWorkers) * 100) : null,
    },
  };
}

async function buildResourceReport(managerId, project, startDate, endDate, options = {}) {
  const resourceType = options.resourceType || "ALL";
  const activityId = options.activityId || "";
  const currency = project.currency || "ETB";

  const needMaterial = resourceType === "ALL" || resourceType === "MATERIAL";
  const needEquipment = resourceType === "ALL" || resourceType === "EQUIPMENT";
  const needWorkforce = resourceType === "ALL" || resourceType === "WORKFORCE";

  const [materialData, equipmentData, workforceData, budget] = await Promise.all([
    needMaterial
      ? repo.findMaterialDatasets(project.id, { startDate, endDate, activityId })
      : Promise.resolve(null),
    needEquipment
      ? repo.findEquipmentDatasets(project.id, { startDate, endDate, activityId })
      : Promise.resolve(null),
    needWorkforce
      ? repo.findWorkforceDatasets(project.id, { startDate, endDate, activityId })
      : Promise.resolve(null),
    pmBudgetService.getBudgetAndExpenses(managerId, { projectId: project.id }),
  ]);

  const { byCategory } = summarizeBudgetExpenses(budget, startDate, endDate, activityId);

  const material = materialData
    ? buildMaterialReport({
        data: materialData,
        startDate,
        endDate,
        currency,
        expensesByCategory: byCategory,
      })
    : null;
  const equipment = equipmentData
    ? buildEquipmentReport({
        data: equipmentData,
        startDate,
        endDate,
        currency,
        expensesByCategory: byCategory,
        activityId,
      })
    : null;
  const workforce = workforceData
    ? buildWorkforceReport({
        data: workforceData,
        startDate,
        endDate,
        currency,
        expensesByCategory: byCategory,
      })
    : null;

  const notes = [
    "Planned material quantities come from the project resource plan; received and used quantities are limited to the selected period.",
    "Remaining stock = confirmed deliveries up to the period end minus confirmed consumption up to the period end.",
    "Quantities are compared only when units match; rows with different units are kept separate.",
    "Resource expenses come from confirmed costs in the project ledger within the selected period.",
  ];
  if (activityId) {
    notes.push("The activity filter applies to usage records tied to activities; project-wide deliveries may not be attributable to a single activity.");
  }

  if (resourceType !== "ALL") {
    const picked =
      resourceType === "MATERIAL"
        ? material
        : resourceType === "EQUIPMENT"
          ? equipment
          : workforce;
    return {
      kpis: picked.kpis,
      charts: { primary: picked.chartPrimary, secondary: picked.chartSecondary },
      tables: [picked.section],
      notes,
    };
  }

  const totalResourceExpenses = round2(
    (byCategory.MATERIAL || 0) + (byCategory.EQUIPMENT || 0) + (byCategory.WORKFORCE || 0)
  );

  const kpis = [
    {
      key: "materialItemsUsed",
      label: "Material Items Used",
      value: formatNumber(material.metrics.itemsUsed),
      rawValue: material.metrics.itemsUsed,
      hint: "Distinct materials used in the selected period",
      tone: "blue",
    },
    {
      key: "equipmentInUse",
      label: "Equipment In Use",
      value: formatNumber(equipment.metrics.inUse),
      rawValue: equipment.metrics.inUse,
      hint: "Assigned, on site, or active during the period",
      tone: "violet",
    },
    {
      key: "assignedWorkers",
      label: "Assigned Workers",
      value: formatNumber(workforce.metrics.assignedWorkers),
      rawValue: workforce.metrics.assignedWorkers,
      hint: "Workers assigned or on attendance in the period",
      tone: "emerald",
    },
    {
      key: "totalResourceExpenses",
      label: "Total Resource Expenses",
      value: formatCurrency(totalResourceExpenses, currency),
      rawValue: totalResourceExpenses,
      hint: "Confirmed material, equipment, and workforce costs",
      tone: "amber",
    },
  ];

  const usagePoints = [
    {
      label: "Material",
      planned: material.metrics.plannedItems,
      actual: material.metrics.itemsUsed,
      unit: "items",
    },
    {
      label: "Equipment",
      planned: equipment.metrics.plannedUnits,
      actual: equipment.metrics.inUse,
      unit: "units",
    },
    {
      label: "Workforce",
      planned: workforce.metrics.plannedWorkers,
      actual: workforce.metrics.assignedWorkers,
      unit: "workers",
    },
  ];

  const utilizationItems = [
    {
      label: "Material",
      value: material.metrics.utilization,
      display: `${material.metrics.itemsUsed} used / ${material.metrics.receivedItems} received items`,
      color: COLORS.blue,
      active: material.metrics.itemsUsed > 0 || material.metrics.receivedItems > 0,
    },
    {
      label: "Equipment",
      value: equipment.metrics.utilization,
      display: `${equipment.metrics.inUse} in use / ${equipment.metrics.fleetCount} fleet`,
      color: COLORS.violet,
      active: equipment.metrics.inUse > 0 || equipment.metrics.fleetCount > 0,
    },
    {
      label: "Workforce",
      value: workforce.metrics.utilization,
      display: `${workforce.metrics.assignedWorkers} assigned / ${workforce.metrics.plannedWorkers} planned`,
      color: COLORS.emerald,
      active:
        workforce.metrics.assignedWorkers > 0 ||
        workforce.metrics.plannedWorkers > 0,
    },
  ];

  const primary = {
    chartType: "groupedBars",
    title: "Planned vs Actual Resource Usage",
    unit: "count",
    series: [
      { key: "planned", name: "Planned", color: COLORS.blue },
      { key: "actual", name: "Actual", color: COLORS.emerald },
    ],
    points: usagePoints,
    hasData: usagePoints.some(
      (point) => Number(point.planned) > 0 || Number(point.actual) > 0
    ),
    emptyText: "No planned or actual resource usage for the selected filters.",
    perPointUnit: true,
  };
  const secondary = {
    chartType: "percentBars",
    title: "Resource Utilization",
    unit: "percent",
    items: utilizationItems,
    hasData: utilizationItems.some((item) => item.active),
    emptyText: "No resource utilization data for the selected filters.",
  };

  return {
    kpis,
    charts: { primary, secondary },
    tables: [material.section, equipment.section, workforce.section],
    notes,
  };
}

/* -------------------------------------------------------------------------- */
/*  Financial Report                                                          */
/* -------------------------------------------------------------------------- */

async function buildFinancialReport(managerId, project, startDate, endDate, options = {}) {
  const activityId = options.activityId || "";
  const budget = await pmBudgetService.getBudgetAndExpenses(managerId, {
    projectId: project.id,
  });
  const currency = budget.summary?.currency || project.currency || "ETB";
  const { byCategory, expenses, total: periodTotal } = summarizeBudgetExpenses(
    budget,
    startDate,
    endDate,
    activityId
  );

  const totalBudget = round2(budget.summary?.totalBudget ?? 0);
  const totalActual = round2(periodTotal);
  const remaining = round2(totalBudget - totalActual);
  const utilization =
    totalBudget > 0 ? round1((totalActual / totalBudget) * 100) : 0;

  const hasBudgetData = totalBudget > 0 || totalActual > 0;
  const categories = budget.categories || [];
  const rows = hasBudgetData
    ? CATEGORY_ORDER.map((key) => {
        const category = categories.find((row) => row.key === key);
        const allocated = round2(category?.budget ?? 0);
        const planned = round2(category?.plannedCost ?? 0);
        const actual = round2(byCategory[key] || 0);
        const balance = round2(allocated - actual);
        const categoryUtilization =
          allocated > 0 ? round1((actual / allocated) * 100) : 0;
        return {
          key,
          category: category?.category || CATEGORY_LABELS[key],
          categoryKey: key,
          allocatedBudget: allocated,
          plannedCost: planned,
          actualExpense: actual,
          remainingBalance: balance,
          utilization: categoryUtilization,
        };
      })
    : [];

  const kpis = [
    {
      key: "totalBudget",
      label: "Total Budget",
      value: formatCurrency(totalBudget, currency),
      rawValue: totalBudget,
      hint: `Budget balances as of ${formatDateOnly(endDate)}`,
      tone: "blue",
    },
    {
      key: "actualExpenses",
      label: "Actual Expenses",
      value: formatCurrency(totalActual, currency),
      rawValue: totalActual,
      hint: "Confirmed expenses within the selected period",
      tone: "rose",
    },
    {
      key: "remainingBudget",
      label: "Remaining Budget",
      value: formatCurrency(remaining, currency),
      rawValue: remaining,
      hint:
        remaining < 0
          ? "Period expenses exceed the budget"
          : "Budget minus period actual expenses",
      tone: remaining < 0 ? "rose" : "emerald",
    },
    {
      key: "budgetUtilization",
      label: "Budget Utilization",
      value: formatPercent(utilization),
      rawValue: utilization,
      hint: "Period actual expenses vs total budget",
      tone: utilization > 100 ? "rose" : utilization >= 80 ? "amber" : "emerald",
    },
  ];

  const bucketPoints = buildBuckets(startDate, endDate).map((bucket) => {
    const value = expenses
      .filter((expense) => inRange(expense.dateOnly, bucket.start, bucket.end))
      .reduce((sum, expense) => sum + toNumber(expense.amount), 0);
    return { label: bucket.label, value: round2(value) };
  });

  const primary = {
    chartType: "bars",
    title: "Spending Over Time",
    unit: "currency",
    color: COLORS.blue,
    points: bucketPoints,
    hasData: bucketPoints.some((point) => Number(point.value) > 0),
    emptyText: "No confirmed expenses in the selected period.",
  };

  const secondaryItems = CATEGORY_ORDER.filter((key) => key !== "CONTINGENCY")
    .map((key) => ({
      key,
      label: CATEGORY_LABELS[key],
      value: round2(byCategory[key] || 0),
      color: CATEGORY_COLORS[key],
    }))
    .filter((item) => item.value > 0);

  const secondary = {
    chartType: "donut",
    title: "Actual Expenses by Category",
    unit: "currency",
    items: secondaryItems,
    hasData: secondaryItems.length > 0,
    emptyText: "No confirmed expenses in the selected period.",
  };

  const tables = [
    {
      id: "financial",
      title: "Budget vs Actual by Category",
      columns: [
        { key: "category", label: "Category", type: "text" },
        { key: "allocatedBudget", label: "Allocated Budget", type: "currency" },
        { key: "plannedCost", label: "Planned Cost", type: "currency" },
        { key: "actualExpense", label: "Actual Expense", type: "currency" },
        { key: "remainingBalance", label: "Remaining Balance", type: "currency" },
        { key: "utilization", label: "Utilization", type: "percent" },
      ],
      rows,
    },
  ];

  const notes = [
    `Budget balances are shown as of ${formatDateOnly(endDate)} using the latest recorded budget allocations.`,
    `Actual expenses include confirmed expenses dated between ${formatDateOnly(startDate)} and ${formatDateOnly(endDate)}.`,
    "Remaining balance = allocated budget minus actual expenses; planned costs do not reduce the remaining balance.",
    "Contingency is a reserve and is not counted as an expense.",
  ];
  if (activityId) {
    notes.push(
      "The activity filter applies to actual expenses only; budget allocations remain project-wide."
    );
  }

  return { kpis, charts: { primary, secondary }, tables, notes };
}

/* -------------------------------------------------------------------------- */
/*  Service                                                                   */
/* -------------------------------------------------------------------------- */

export const pmReportService = {
  /**
   * Performance analytics and schedule/cost indicators (legacy overview)
   */
  async getPerformanceReports(managerId) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }

    const overview = await pmDashboardRepository.getBudgetOverview(managerId);

    const totalAssigned = overview.summaryMetrics.assignedProjects;
    const delayed = overview.summaryMetrics.delayedProjects;

    const onTimeRate =
      totalAssigned > 0
        ? Math.round(((totalAssigned - delayed) / totalAssigned) * 100)
        : 100;
    const spi = delayed > 0 ? (1 - (delayed / totalAssigned) * 0.2).toFixed(2) : "1.05";
    const cpi = overview.budgetOverview.utilizationPercentage > 100 ? "0.92" : "1.02";

    return {
      kpis: [
        {
          title: "Schedule Performance Index (SPI)",
          value: spi,
          status: delayed > 0 ? "Watch Required" : "Optimal",
          color: delayed > 0 ? "text-amber-500" : "text-emerald-500",
        },
        {
          title: "Cost Performance Index (CPI)",
          value: cpi,
          status: "Within Tolerance",
          color: "text-blue-500",
        },
        {
          title: "On-Time Milestone Velocity",
          value: `${onTimeRate}%`,
          status: "High Velocity",
          color: "text-emerald-500",
        },
        {
          title: "Material Approval Turnaround",
          value: "3.2 hrs",
          status: "Agile Processing",
          color: "text-purple-500",
        },
      ],
      projectStatusBreakdown: overview.statusCounts,
      budgetOverview: overview.budgetOverview,
      projects: overview.budgetOverview.projectComparisons,
    };
  },

  /**
   * Filter options for the reports page (activities + default date range).
   */
  async getReportOptions(managerId, { projectId } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Select a project first");

    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(404, "Project not found or not assigned to your account");

    const activities = await repo.findProjectActivities(project.id);
    const projectStart = project.startDate ? formatDateOnly(project.startDate) : null;
    const projectEnd = project.endDate ? formatDateOnly(project.endDate) : null;
    const today = formatDateOnly(todayDateOnly());

    return {
      projectId: project.id,
      projectName: project.projectName,
      currency: project.currency || "ETB",
      defaultRange: {
        startDate: projectStart || today,
        endDate: projectEnd || today,
      },
      activities: activities
        .filter((activity) => activity.status !== "CANCELLED")
        .map((activity) => ({
          id: activity.id,
          title: activity.title,
          status: activity.status,
          plannedStartDate: activity.plannedStartDate
            ? formatDateOnly(activity.plannedStartDate)
            : null,
          plannedEndDate: activity.plannedEndDate
            ? formatDateOnly(activity.plannedEndDate)
            : null,
        })),
    };
  },

  /**
   * Generate a read-only report snapshot for the given project and filters.
   */
  async generateReport(managerId, query = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");

    const reportType = String(query.reportType || "PROJECT_PROGRESS")
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");
    if (!REPORT_TYPES[reportType]) {
      fail(
        400,
        "Report type must be one of PROJECT_PROGRESS, ACTIVITY, RESOURCE, or FINANCIAL"
      );
    }

    let project = null;
    if (query.projectId) {
      project = await repo.findManagedProject(managerId, query.projectId);
      if (!project) fail(404, "Project not found or not assigned to your account");
    } else {
      const projects = await repo.findManagedProjects(managerId);
      project = projects[0] || null;
      if (!project) fail(404, "No managed projects found");
    }

    const startDate = parseRequiredDate(query.startDate, "Start date");
    const endDate = parseRequiredDate(query.endDate, "End date");
    if (startDate > endDate) fail(400, "Start date must be on or before end date");

    let activityId = String(query.activityId || "").trim();
    if (activityId.toUpperCase() === "ALL") activityId = "";
    let activityName = null;
    if (activityId) {
      const activities = await repo.findProjectActivities(project.id);
      const match = activities.find((activity) => activity.id === activityId);
      if (!match) fail(400, "Selected activity does not belong to this project");
      activityName = match.title;
    }

    let resourceType = null;
    if (reportType === "RESOURCE") {
      resourceType = String(query.resourceType || "ALL").trim().toUpperCase();
      if (!RESOURCE_TYPES[resourceType]) {
        fail(400, "Resource type must be ALL, MATERIAL, EQUIPMENT, or WORKFORCE");
      }
    }

    const context = {
      managerId,
      project: { ...project, currency: project.currency || "ETB" },
      startDate,
      endDate,
      activityId,
      activityName,
      resourceType,
    };

    let result;
    if (reportType === "PROJECT_PROGRESS") {
      result = await buildProjectProgressReport(context);
    } else if (reportType === "ACTIVITY") {
      result = await buildActivityReport(context);
    } else if (reportType === "RESOURCE") {
      result = await buildResourceReport(
        managerId,
        context.project,
        startDate,
        endDate,
        { resourceType, activityId }
      );
    } else {
      result = await buildFinancialReport(
        managerId,
        context.project,
        startDate,
        endDate,
        { activityId }
      );
    }

    const tables = result.tables || [];
    const primary = result.charts?.primary;
    const secondary = result.charts?.secondary;
    const empty =
      !tables.some((table) => (table.rows || []).length > 0) &&
      !primary?.hasData &&
      !secondary?.hasData;

    return {
      ...result,
      empty,
      meta: {
        project: {
          id: project.id,
          name: project.projectName,
          projectName: project.projectName,
          code: project.projectCode,
          projectCode: project.projectCode,
          status: project.status,
          currency: project.currency || "ETB",
          startDate: project.startDate ? formatDateOnly(project.startDate) : null,
          endDate: project.endDate ? formatDateOnly(project.endDate) : null,
        },
        reportType,
        reportTypeLabel: REPORT_TYPES[reportType],
        period: {
          startDate: formatDateOnly(startDate),
          endDate: formatDateOnly(endDate),
          label: `${formatDateOnly(startDate)} to ${formatDateOnly(endDate)}`,
        },
        generatedAt: new Date().toISOString(),
        appliedFilters: {
          activityId: activityId || null,
          activityName: activityName || null,
          resourceType: reportType === "RESOURCE" ? resourceType : null,
          resourceTypeLabel:
            reportType === "RESOURCE" ? RESOURCE_TYPES[resourceType] : null,
        },
        currency: project.currency || "ETB",
      },
    };
  },
};
