/* eslint-disable react-refresh/only-export-components -- status metadata intentionally lives with the badge */
const TONES = {
  success:  { badge: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60", dot: "bg-emerald-500" },
  info:     { badge: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60", dot: "bg-blue-500" },
  sky:      { badge: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60", dot: "bg-sky-500" },
  indigo:   { badge: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60", dot: "bg-indigo-500" },
  cyan:     { badge: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800/60", dot: "bg-cyan-500" },
  warning:  { badge: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60", dot: "bg-amber-500" },
  danger:   { badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60", dot: "bg-rose-500" },
  critical: { badge: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/60 dark:text-rose-200 dark:border-rose-700", dot: "bg-rose-600" },
  purple:   { badge: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60", dot: "bg-purple-500" },
  neutral:  { badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700", dot: "bg-slate-400" },
};

// status key -> tone. Labels are generated from the key ("ON_TRACK" -> "On Track").
const GROUPS = {
  success: ["COMPLETED", "APPROVED", "ACTIVE", "VERIFIED", "AVAILABLE", "DELIVERED", "REVIEWED", "PAID", "EXCELLENT", "GOOD", "HEALTHY", "ON_TRACK", "NORMAL_STOCK","FULFILLED"],
  info: ["IN_PROGRESS", "ASSIGNED", "ON_SITE", "MEDIUM", "NORMAL", "ACCEPTED"],
  sky: ["PLANNED", "UPCOMING", "NOT_STARTED"],
  indigo: ["SENT_TO_PROCUREMENT", "PROCESSING"],
  cyan: ["STANDBY"],
  warning: ["PENDING", "PENDING_REVIEW", "UNDER_REVIEW", "SUBMITTED", "PARTIALLY_APPROVED", "CHANGES_REQUESTED", "REVISION_REQUESTED", "REQUIRES_REVISION", "MAINTENANCE", "UNDER_MAINTENANCE", "LOW_STOCK", "FAIR", "UNPAID", "HIGH", "BUDGET_WARNING", "PENDING_ACCEPTANCE", "PENDING_VERIFICATION"],
  danger: ["REJECTED", "CANCELLED", "DELAYED", "OVERDUE", "BLOCKED", "BEHIND_SCHEDULE", "FLAGGED", "OVER_BUDGET", "OUT_OF_STOCK", "POOR", "DAMAGED", "NEEDS_REPAIR", "URGENT", "CRITICAL"],
  critical: ["EMERGENCY"],
  purple: ["ON_HOLD"],
  neutral: ["DRAFT", "RETURNED", "LOW"],
};

const LABEL_OVERRIDES = {
  NORMAL_STOCK: "In Stock",
  SENT_TO_PROCUREMENT: "Sent to Procurement",
  MAINTENANCE: "Under Maintenance",
  LOW: "Low Priority",
  MEDIUM: "Medium Priority",
  HIGH: "High Priority",
  BUDGET_WARNING: "Near Budget Limit",
};

const DOT_ANIMATION = {
  IN_PROGRESS: "animate-pulse",
  PENDING_REVIEW: "animate-pulse",
  UNDER_REVIEW: "animate-pulse",
  OVERDUE: "animate-pulse",
  URGENT: "animate-pulse",
  EMERGENCY: "animate-ping",
};

const titleCase = (s) =>
  s.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export const STATUS_VARIANTS = Object.fromEntries(
  Object.entries(GROUPS).flatMap(([tone, keys]) =>
    keys.map((key) => [
      key,
      {
        label: LABEL_OVERRIDES[key] ?? titleCase(key),
        badge: TONES[tone].badge,
        dot: `${TONES[tone].dot} ${DOT_ANIMATION[key] ?? ""}`.trim(),
      },
    ])
  )
);

const SIZES = {
  sm: "text-[11px] px-2 py-0.5 gap-1.5",
  md: "text-xs px-2.5 py-0.5 gap-1.5 font-semibold",
  lg: "text-xs px-3 py-1 gap-2 font-bold",
};

export default function StatusBadge({ status, label, showDot = true, size = "md", className = "" }) {
  if (!status) return null;

  const key = String(status).toUpperCase().replace(/[\s-]/g, "_");
  const variant = STATUS_VARIANTS[key] ?? {
    label: titleCase(key),
    badge: TONES.neutral.badge,
    dot: TONES.neutral.dot,
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border whitespace-nowrap tracking-wide leading-none ${SIZES[size] ?? SIZES.md} ${variant.badge} ${className}`}
    >
      {showDot && <span aria-hidden="true" className={`shrink-0 w-1.5 h-1.5 rounded-full ${variant.dot}`} />}
      <span>{label || variant.label}</span>
    </span>
  );
}