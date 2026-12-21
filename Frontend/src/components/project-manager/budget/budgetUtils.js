export const CATEGORY_META = {
  LABOR: { label: "Labor & Wages", color: "#6366f1" },
  MATERIALS: { label: "Materials", color: "#3b82f6" },
  EQUIPMENT: { label: "Equipment", color: "#8b5cf6" },
  TRANSPORTATION: { label: "Transportation", color: "#06b6d4" },
  FUEL: { label: "Fuel", color: "#f59e0b" },
  MAINTENANCE: { label: "Maintenance", color: "#f43f5e" },
  UTILITIES: { label: "Utilities", color: "#10b981" },
  OTHER: { label: "Other", color: "#64748b" },
};

const FALLBACK_META = { label: "Other", color: "#64748b" };

const CATEGORY_ALIASES = {
  OVERHEAD: "UTILITIES",
  SUBCONTRACTOR: "OTHER",
  SUBCONTRACTORS: "OTHER",
};

export function getCategoryMeta(key) {
  const normalized = String(key || "").trim().toUpperCase();
  return CATEGORY_META[CATEGORY_ALIASES[normalized] || normalized] || FALLBACK_META;
}

export function formatCurrency(value, currency = "ETB") {
  return `${currency} ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatCompactCurrency(value, currency = "ETB") {
  const amount = Number(value || 0);
  const abs = Math.abs(amount);
  let display = String(Math.round(amount));
  let suffix = "";
  if (abs >= 1_000_000_000) {
    display = (amount / 1_000_000_000).toFixed(1);
    suffix = "B";
  } else if (abs >= 1_000_000) {
    display = (amount / 1_000_000).toFixed(1);
    suffix = "M";
  } else if (abs >= 1_000) {
    display = (amount / 1_000).toFixed(0);
    suffix = "K";
  }
  return `${currency} ${display}${suffix}`;
}

export function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export function getUtilizationTone(utilization = 0) {
  if (utilization > 100) {
    return { label: "Over Budget", className: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300", bar: "bg-rose-500" };
  }
  if (utilization >= 85) {
    return { label: "At Risk", className: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300", bar: "bg-amber-500" };
  }
  return { label: "On Track", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300", bar: "bg-emerald-500" };
}

export function getApprovalBadge(status) {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    case "SUBMITTED":
      return "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300";
    case "PENDING":
    case "PENDING_APPROVAL":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
    case "REJECTED":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  }
}
