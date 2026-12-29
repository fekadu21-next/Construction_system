export const CATEGORY_META = {
  MATERIAL: { label: "Material", color: "#3b82f6" },
  EQUIPMENT: { label: "Equipment", color: "#8b5cf6" },
  WORKFORCE: { label: "Workforce", color: "#10b981" },
  OTHER: { label: "Other", color: "#f59e0b" },
  CONTINGENCY: { label: "Contingency", color: "#ec4899" },
};

const FALLBACK_META = { label: "Other", color: "#f59e0b" };

const CATEGORY_ALIASES = {
  MATERIALS: "MATERIAL",
  PROCUREMENT: "MATERIAL",
  EQUIPMENT_RENTAL: "EQUIPMENT",
  EQUIPMENT_PURCHASE: "EQUIPMENT",
  EQUIPMENT_MAINTENANCE: "EQUIPMENT",
  LABOR: "WORKFORCE",
  LABOUR: "WORKFORCE",
  WAGES: "WORKFORCE",
  PAYROLL: "WORKFORCE",
  SALARY: "WORKFORCE",
  CONTINGENCY_RESERVE: "CONTINGENCY",
  TRANSPORTATION: "OTHER",
  UTILITIES: "OTHER",
  OVERHEAD: "OTHER",
  FUEL: "OTHER",
  MAINTENANCE: "OTHER",
  SUBCONTRACTOR: "OTHER",
  SUBCONTRACTORS: "OTHER",
};

export function normalizeCategoryKey(key) {
  const normalized = String(key || "").trim().toUpperCase();
  return CATEGORY_ALIASES[normalized] || normalized;
}

export function getCategoryMeta(key) {
  const normalized = normalizeCategoryKey(key);
  return CATEGORY_META[normalized] || FALLBACK_META;
}

export function formatCurrency(value, currency = "ETB") {
  const amount = Number(value || 0);
  return `${currency} ${amount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatNumber(value, digits = 0) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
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
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export function formatDateTime(value) {
  if (!value) return "—";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export function toDateInputValue(value) {
  if (!value) return "";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  } catch {
    return "";
  }
}

export function getUtilizationTone(utilization = 0) {
  const value = Number(utilization || 0);
  if (value > 100) {
    return {
      label: "Over Budget",
      className: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
      bar: "bg-rose-500",
    };
  }
  if (value >= 80) {
    return {
      label: "At Risk",
      className: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      bar: "bg-amber-500",
    };
  }
  return {
    label: "On Track",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    bar: "bg-emerald-500",
  };
}

export function getApprovalBadge(status) {
  switch (String(status || "").toUpperCase()) {
    case "APPROVED":
    case "DELIVERED":
    case "CONFIRMED":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    case "SUBMITTED":
      return "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300";
    case "PENDING":
    case "PENDING_APPROVAL":
    case "PARTIAL":
    case "PARTIALLY_DELIVERED":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
    case "REJECTED":
    case "REVERSED":
    case "CANCELLED":
    case "CANCELED":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  }
}

export function expenseTypeLabel(value) {
  return String(value || "MISCELLANEOUS")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
