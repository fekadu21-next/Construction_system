export const ISSUE_CATEGORIES = [
  { value: "ALL", label: "All categories" },
  { value: "DELAY", label: "Delay" },
  { value: "MATERIAL_SHORTAGE", label: "Material shortage" },
  { value: "EQUIPMENT_BREAKDOWN", label: "Equipment breakdown" },
  { value: "QUALITY", label: "Quality" },
  { value: "SAFETY", label: "Safety" },
  { value: "OTHER", label: "Other" },
];

export const ISSUE_STATUSES = [
  { value: "ALL", label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

export const ISSUE_STATUS_EDIT = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

export const SEVERITIES = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

export const isClosed = (issue) => issue.status === "CLOSED" || issue.status === "RESOLVED";