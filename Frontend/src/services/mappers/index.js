// services/mappers/index.js
// The ONLY place that knows about the API's alternate field names.
import { shortId } from "../../lib/format.js";

const projectNameOf = (x) => x.projectName ?? x.project?.projectName ?? "—";

export const mapProject = (p = {}) => ({
  id: p.id,
  code: p.projectCode ?? p.code ?? "",
  name: p.projectName ?? p.name ?? "Untitled project",
  location: p.location ?? "",
  status: p.status,
  scheduleStatus: p.scheduleStatus,
  endDate: p.expectedEndDate ?? p.endDate ?? null,
  plannedBudget: Number(p.plannedBudget ?? p.budget ?? 0),
  actualExpenditure: Number(p.actualExpenditure ?? 0),
  completionPercent: Number(p.completionPercent ?? p.completionPercentage ?? 0),
  siteEngineer: p.siteEngineer ?? null, // { fullName, phone }
  raw: p, // the original object, for modals that still expect the API shape
});

export const mapMaterialRequest = (r = {}) => {
  const items = (r.items ?? []).map((it) => ({
    id: it.id,
    name: it.itemName ?? it.materialName ?? "Material",
    quantity: Number(it.quantity ?? 0),
    unit: it.unit ?? "PCS",
  }));
  return {
    id: r.id,
    number: r.requestNumber || shortId(r.id),
    status: r.status,
    urgency: r.urgency,
    projectName: projectNameOf(r),
    requestedBy: typeof r.siteEngineer === "string" ? r.siteEngineer : r.siteEngineer?.fullName ?? "—",
    requiredBy: r.requiredByDate ?? null,
    summary: r.requestedMaterials || items.map((i) => `${i.name} × ${i.quantity}`).join(", "),
    justification: r.justification ?? "",
    reviewNotes: r.reviewNotes ?? "",
    items,
  };
};

export const mapReport = (r = {}) => ({
  id: r.id,
  title: r.reportTitle ?? "Progress report",
  projectName: projectNameOf(r),
  submittedBy: r.siteEngineer ?? "—",
  submittedOn: r.submissionDate ?? null,
  status: r.status ?? r.reviewStatus,
  isPending: r.status === "PENDING_REVIEW" || r.reviewStatus === "Pending Review",
  completedWork: r.completedWork ?? "",
  issues: r.issuesOrDelays ?? "",
});

export const mapMilestone = (m = {}) => ({
  id: m.id,
  name: m.milestoneName ?? "Milestone",
  projectName: m.projectName ?? "—",
  dueDate: m.dueDate ?? null,
  status: m.status ?? m.completionStatus,
  progress: Number(m.progressPercent ?? 0),
});

export const mapTask = (t = {}) => ({
  id: t.id,
  code: t.wbsCode || shortId(t.id),
  name: t.taskName ?? "Untitled task",
  projectName: projectNameOf(t),
  status: t.status,
  priority: t.priority,
  dueDate: t.dueDate ?? null,
  progress: Number(t.progressPercent ?? 0),
  notes: t.completionNotes ?? "",
  issues: t.issues ?? "",
  instructions: t.instructions ?? "",
});

export const mapActivity = (a = {}) => ({
  id: a.id,
  title: a.task?.taskName ?? a.workCompleted?.substring(0, 35) ?? "Field activity",
  projectName: projectNameOf(a),
  date: a.activityDate ?? null,
  status: a.status ?? "SUBMITTED",
  laborCount: a.laborCount ?? null,
  weather: a.weatherConditions ?? "",
  progress: Number(a.progressAchieved ?? 0),
  workCompleted: a.workCompleted ?? "",
});