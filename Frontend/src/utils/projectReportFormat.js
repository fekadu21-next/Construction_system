export function formatReportCurrency(value, currency = "ETB") {
  const amount = Number(value) || 0;
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatReportNumber(value, digits = 0) {
  const parsed = Number(value);
  const safe = Number.isFinite(parsed) ? parsed : 0;
  return safe.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function formatDateLabel(value) {
  if (!value) return "—";
  try {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return String(value);
  }
}

export function formatDateShort(value) {
  if (!value) return "";
  try {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return String(value);
  }
}

export function formatReportValue(column, value, row, currency = "ETB") {
  if (value === null || value === undefined || value === "") return "—";
  switch (column?.type) {
    case "currency":
      return formatReportCurrency(value, currency);
    case "percent":
      return `${formatReportNumber(value, 1)}%`;
    case "percentDiff": {
      const numeric = Number(value) || 0;
      const normalized = Math.abs(numeric) < 0.05 ? 0 : numeric;
      return `${normalized > 0 ? "+" : ""}${formatReportNumber(normalized, 1)}%`;
    }
    case "number":
      return formatReportNumber(
        value,
        Number.isInteger(Number(value)) ? 0 : 2
      );
    case "days":
      return `${formatReportNumber(value, 1)} days`;
    case "hours":
      return `${formatReportNumber(value, 1)} h`;
    case "date":
      return formatDateLabel(value);
    default:
      return String(value);
  }
}

export function formatChartValue(value, unit, currency = "ETB", pointUnit = "") {
  if (value === null || value === undefined) return "—";
  switch (unit) {
    case "currency":
      return formatReportCurrency(value, currency);
    case "percent":
      return `${formatReportNumber(value, 1)}%`;
    case "days":
      return `${formatReportNumber(value, 1)} d`;
    case "hours":
      return `${formatReportNumber(value, 1)} h`;
    case "count":
    case "number":
      return `${formatReportNumber(value, 1)}${pointUnit ? ` ${pointUnit}` : ""}`;
    default:
      return formatReportNumber(value, 1);
  }
}

export function statusBadgeClass(statusKey, statusLabel) {
  const key = String(statusKey || statusLabel || "").toUpperCase();
  if (
    [
      "COMPLETED",
      "APPROVED",
      "DELIVERED",
      "ACTIVE",
      "AVAILABLE",
      "ON_TRACK",
      "GOOD",
    ].includes(key)
  ) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
  }
  if (
    ["IN_PROGRESS", "ASSIGNED", "ON_SITE", "SUBMITTED_FOR_REVIEW"].includes(key)
  ) {
    return "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300";
  }
  if (["DELAYED", "BLOCKED", "OVERDUE", "MAINTENANCE", "UNDER_MAINTENANCE"].includes(key)) {
    return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
  }
  if (["NOT_STARTED", "UPCOMING", "PENDING", "STANDBY"].includes(key)) {
    return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  }
  if (["CANCELLED", "RETURNED"].includes(key)) {
    return "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300";
  }
  return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
}
