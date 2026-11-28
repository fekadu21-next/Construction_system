// features/material-requests/constants.js
// Status groups drive the KPI cards, the status filter and the table.
export const STATUS_GROUPS = {
  PENDING: ["PENDING", "SUBMITTED"],
  APPROVED: ["APPROVED", "PARTIALLY_APPROVED"],
  REJECTED: ["REJECTED", "CHANGES_REQUESTED"],
  PROCUREMENT: ["SENT_TO_PROCUREMENT", "PROCESSING", "FULFILLED"],
  OTHER: ["DRAFT", "CANCELLED"],
};

const GROUP_BY_STATUS = Object.fromEntries(
  Object.entries(STATUS_GROUPS).flatMap(([group, statuses]) => statuses.map((s) => [s, group]))
);
export const groupOf = (status) => GROUP_BY_STATUS[String(status).toUpperCase()] ?? "OTHER";

// Row action rules. Adjust here if the backend allows more or less.
export const CAN_REVIEW = new Set(STATUS_GROUPS.PENDING);
export const CAN_EDIT = new Set(["DRAFT", "CHANGES_REQUESTED"]);
export const CAN_CANCEL = new Set(["DRAFT", "PENDING", "SUBMITTED"]);

// ⚠ Confirm against the backend enum: the PM page used EMERGENCY, the SE form used CRITICAL.
export const URGENCY_OPTIONS = ["LOW", "NORMAL", "HIGH", "EMERGENCY"];
export const labelOf = (value) => value.charAt(0) + value.slice(1).toLowerCase();

export const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected / changes requested" },
  { value: "PROCUREMENT", label: "In procurement" },
  { value: "OTHER", label: "Draft / cancelled" },
];
export const URGENCY_FILTER_OPTIONS = [
  { value: "ALL", label: "All priorities" },
  ...URGENCY_OPTIONS.map((value) => ({ value, label: labelOf(value) })),
];

export const UNIT_OPTIONS = ["Bags", "Tons", "Pieces", "m³", "Liters", "Meters", "Kg"];
export const DEFAULT_CATEGORY = "Raw Materials";