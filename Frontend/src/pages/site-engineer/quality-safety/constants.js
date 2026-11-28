export const INSPECTION_TYPES = [
  { value: "ROUTINE", label: "Routine Inspection" },
  { value: "MILESTONE", label: "Milestone Inspection" },
  { value: "FINAL", label: "Final Inspection" },
  { value: "SAFETY_AUDIT", label: "Safety Audit" },
];

export const INSPECTION_STATUSES = [
  { value: "PENDING", label: "Pending" },
  { value: "PASSED", label: "Passed" },
  { value: "FAILED", label: "Failed" },
  { value: "CONDITIONAL", label: "Conditional pass" },
];

export const ISSUE_CATEGORIES = [
  { value: "SAFETY", label: "Safety incident" },
  { value: "QUALITY", label: "Quality defect" },
  { value: "DELAY", label: "Schedule delay" },
  { value: "MATERIAL_SHORTAGE", label: "Material shortage" },
  { value: "EQUIPMENT_BREAKDOWN", label: "Equipment breakdown" },
  { value: "OTHER", label: "Other" },
];

export const SEVERITIES = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

export const ISSUE_STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];