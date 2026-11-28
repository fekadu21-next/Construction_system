export const SE_TABS = [
  { id: "pending", label: "To accept", stages: ["PENDING_ACCEPTANCE"], empty: "No new assignments are waiting for your acceptance." },
  { id: "in_progress", label: "In progress", stages: ["ACCEPTED", "IN_PROGRESS"], empty: "You have no activities in progress." },
  { id: "under_review", label: "In review", stages: ["UNDER_REVIEW"], empty: "Nothing is waiting for the project manager's review." },
  { id: "revision_requested", label: "Needs revision", stages: ["REVISION_REQUESTED"], empty: "No activities were sent back for revision." },
  { id: "completed", label: "Completed", stages: ["COMPLETED"], empty: "No completed activities yet." },
];

export const PRIORITY_FILTER_OPTIONS = [
  { value: "ALL", label: "All priorities" },
  { value: "URGENT", label: "Urgent" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];
export const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];