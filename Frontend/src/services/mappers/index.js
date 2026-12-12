import { activityStage, milestoneStatus } from "../../lib/schedule.js";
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
    approvedQuantity: it.approvedQuantity == null ? null : Number(it.approvedQuantity),
    unit: it.unit ?? "PCS",
    category: it.category ?? "",
    purpose: it.purpose ?? "",
  }));
  const cost = Number(r.totalEstimatedCost);

  return {
    id: r.id,
    number: r.requestNumber || shortId(r.id),
    status: r.status,
    urgency: r.urgency,
    projectId: r.projectId ?? r.project?.id ?? "",
    projectName: projectNameOf(r),
    requestedBy:
      r.requestedBy?.fullName ??
      (typeof r.siteEngineer === "string" ? r.siteEngineer : r.siteEngineer?.fullName) ??
      "—",
    requiredBy: r.requiredDate ?? r.requiredByDate ?? null,
    submittedOn: r.createdAt ?? null,
    deliveryLocation: r.deliveryLocation ?? "",
    category: r.category ?? "",
    estimatedCost: cost > 0 ? cost : null,
    summary: r.requestedMaterials || items.map((i) => `${i.name} × ${i.quantity}`).join(", "),
    justification: r.justification ?? "",
    reviewNotes: r.reviewNotes ?? r.reviewComments ?? "",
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

export const mapTask = (t = {}) => {
  const task = {
    id: t.id,
    code: t.wbsCode || shortId(t.id),
    name: t.taskName ?? "Untitled activity",
    projectId: t.projectId ?? t.project?.id ?? "",
    projectName: projectNameOf(t),
    milestoneId: t.milestoneId ?? t.milestone?.id ?? "",
    milestoneName: t.milestone?.milestoneName ?? "",
    assigneeId: t.assignedToId ?? t.assignedTo?.id ?? "",
    assigneeName: t.assignedTo?.fullName ?? "",
    status: t.status,
    reviewDecision: t.reviewDecision ?? null,
    priority: t.priority,
    startDate: t.startDate ?? null,
    dueDate: t.dueDate ?? null,
    actualStartDate: t.actualStartDate ?? null,
    completedAt: t.completedAt ?? null,
    progress: Number(t.progressPercent ?? 0),
    notes: t.completionNotes ?? "",
    issues: t.issues ?? "",
    instructions: t.instructions ?? "",
    description: t.description ?? "",
    reviewNotes: t.reviewNotes ?? "",
    progressUpdates: t.progressUpdates ?? [],   
  };
  return { ...task, stage: activityStage(task) };
};

export const mapMilestone = (m = {}) => {
  const milestone = {
    id: m.id,
    name: m.milestoneName ?? "Milestone",
    projectId: m.projectId ?? "",
    projectName: m.projectName ?? "—",
    dueDate: m.dueDate ?? null,
    status: m.status ?? m.completionStatus,
    progress: Number(m.progressPercent ?? 0),
    priority: m.priority ?? "MEDIUM",
    criteria: m.completionCriteria ?? "",
    description: m.description ?? "",
    verificationStatus: m.verificationStatus ?? null,
    reportNotes: m.reportNotes ?? "",
  };
  return { ...milestone, effectiveStatus: milestoneStatus(milestone) };
};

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