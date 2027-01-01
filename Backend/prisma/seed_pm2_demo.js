import { randomUUID } from "crypto";
import prisma from "../config/prisma.js";

const d = (value) => new Date(`${value}T00:00:00.000Z`);

const PROJECT_CODES = {
  addis: "BM-PRJ-0003",
  debre: "BM-PRJ-0004",
  hawassa: "BM-PRJ-0005",
};

async function seedProjectEngineers(project, engineers, assignedById) {
  const assignments = [
    { siteEngineer: engineers.lead, isLead: true, specialty: "Site Coordination & Structural Works" },
    { siteEngineer: engineers.second, isLead: false, specialty: "Concrete & Foundation Works" },
    { siteEngineer: engineers.third, isLead: false, specialty: "Quality Control & Documentation" },
  ];

  for (const assignment of assignments) {
    await prisma.projectSiteEngineer.upsert({
      where: {
        projectId_siteEngineerId: {
          projectId: project.id,
          siteEngineerId: assignment.siteEngineer.id,
        },
      },
      update: {
        isLead: assignment.isLead,
        specialty: assignment.specialty,
        assignedById,
      },
      create: {
        projectId: project.id,
        siteEngineerId: assignment.siteEngineer.id,
        isLead: assignment.isLead,
        specialty: assignment.specialty,
        assignedById,
      },
    });
  }
}

async function upsertMilestone(projectId, data, createdById) {
  const existing = await prisma.milestone.findFirst({
    where: { projectId, milestoneName: data.milestoneName },
    select: { id: true },
  });

  const payload = {
    description: data.description,
    startDate: data.startDate ? d(data.startDate) : null,
    plannedStartDate: data.plannedStartDate ? d(data.plannedStartDate) : null,
    dueDate: d(data.dueDate),
    weight: data.weight,
    status: data.status,
    progressPercent: data.progressPercent,
    priority: data.priority || "MEDIUM",
    completionCriteria: data.completionCriteria,
    assignedEngineerId: data.assignedEngineerId || null,
    createdById,
  };

  if (existing) {
    return prisma.milestone.update({ where: { id: existing.id }, data: payload });
  }
  return prisma.milestone.create({ data: { projectId, milestoneName: data.milestoneName, ...payload } });
}

async function upsertActivity(projectId, data, createdById, assignedById) {
  const existing = await prisma.activity.findFirst({
    where: { projectId, title: data.title },
    select: { id: true },
  });

  const payload = {
    milestoneId: data.milestoneId,
    description: data.description,
    priority: data.priority || "MEDIUM",
    status: data.status,
    plannedStartDate: data.plannedStartDate ? d(data.plannedStartDate) : null,
    plannedEndDate: data.plannedEndDate ? d(data.plannedEndDate) : null,
    plannedQuantity: data.plannedQuantity,
    quantityUnit: data.quantityUnit,
    isMeasurable: true,
    completionCriteria: data.completionCriteria,
    progressPercent: data.progressPercent,
    leadAssigneeId: data.assignees[0].id,
    blockerReason: data.blockerReason || null,
    reviewNotes: data.reviewNotes || null,
    submittedForReviewAt: ["SUBMITTED_FOR_REVIEW", "COMPLETED"].includes(data.status) ? d("2026-12-30") : null,
    completedAt: data.status === "COMPLETED" ? d("2026-12-29") : null,
    createdById,
  };

  let activity;
  if (existing) {
    activity = await prisma.activity.update({ where: { id: existing.id }, data: payload });
  } else {
    activity = await prisma.activity.create({ data: { projectId, title: data.title, ...payload } });
  }

  for (const [index, engineer] of data.assignees.entries()) {
    const isLead = index === 0;
    const acceptanceStatus = data.status === "PENDING_ACCEPTANCE" ? "PENDING" : "ACCEPTED";
    await prisma.activityAssignee.upsert({
      where: {
        activityId_siteEngineerId: {
          activityId: activity.id,
          siteEngineerId: engineer.id,
        },
      },
      update: {
        isLead,
        isActive: true,
        removedAt: null,
        acceptanceStatus,
        acceptedAt: acceptanceStatus === "ACCEPTED" ? d("2026-12-28") : null,
        assignedById,
      },
      create: {
        activityId: activity.id,
        siteEngineerId: engineer.id,
        isLead,
        isActive: true,
        acceptanceStatus,
        acceptedAt: acceptanceStatus === "ACCEPTED" ? d("2026-12-28") : null,
        assignedById,
      },
    });
  }

  return activity;
}

async function upsertClarification(projectId, activityId, data, respondedById) {
  const existing = await prisma.activityClarification.findFirst({
    where: { projectId, activityId, question: data.question },
    select: { id: true },
  });

  const resolved = data.status === "RESOLVED";
  const payload = {
    topic: data.topic,
    status: data.status,
    response: resolved ? data.response : null,
    respondedById: resolved ? respondedById : null,
    respondedAt: resolved ? d(data.respondedOn || "2026-12-30") : null,
    resolvedAt: resolved ? d(data.respondedOn || "2026-12-30") : null,
    history: data.history || null,
  };

  if (existing) {
    return prisma.activityClarification.update({ where: { id: existing.id }, data: payload });
  }
  return prisma.activityClarification.create({
    data: {
      projectId,
      activityId,
      engineerId: data.engineerId,
      question: data.question,
      ...payload,
    },
  });
}

async function upsertReport(projectId, data, reviewedById) {
  const existing = await prisma.progressReport.findFirst({
    where: { projectId, reportTitle: data.reportTitle },
    select: { id: true },
  });

  const payload = {
    siteEngineerId: data.siteEngineerId,
    reportType: data.reportType,
    periodStart: d(data.periodStart),
    periodEnd: d(data.periodEnd),
    workCompleted: data.workCompleted,
    reportedProgress: data.reportedProgress,
    issuesOrDelays: data.issuesOrDelays || null,
    weatherConditions: data.weatherConditions || "Clear, 24°C",
    laborCount: data.laborCount || 24,
    equipmentActive: data.equipmentActive || "Excavator, concrete mixer",
    photosAttached: data.photosAttached || 0,
    attachmentUrls: data.attachmentUrls || [],
    recommendations: data.recommendations || null,
    majorAccomplishments: data.majorAccomplishments || null,
    budgetObservations: data.budgetObservations || null,
    reviewStatus: data.reviewStatus,
    submittedAt: data.reviewStatus === "DRAFT" ? null : d(data.submittedOn || data.periodEnd),
    reviewedById: ["APPROVED", "RETURNED", "REVIEWED", "FLAGGED"].includes(data.reviewStatus)
      ? reviewedById
      : null,
    reviewedAt: ["APPROVED", "RETURNED", "REVIEWED", "FLAGGED"].includes(data.reviewStatus)
      ? d(data.reviewedOn || "2026-12-30")
      : null,
    reviewerNotes: data.reviewerNotes || null,
  };

  if (existing) {
    return prisma.progressReport.update({ where: { id: existing.id }, data: payload });
  }
  return prisma.progressReport.create({
    data: { projectId, reportTitle: data.reportTitle, ...payload },
  });
}

async function upsertMaterialRequest(data, items) {
  const existing = await prisma.materialRequest.findUnique({
    where: { requestNumber: data.requestNumber },
    select: { id: true },
  });

  const { items: _items, ...payload } = data;
  if (existing) {
    await prisma.materialRequest.update({ where: { id: existing.id }, data: payload });
    await prisma.materialRequestItem.deleteMany({ where: { materialRequestId: existing.id } });
    await prisma.materialRequestItem.createMany({
      data: items.map((item) => ({ ...item, materialRequestId: existing.id })),
    });
    return existing.id;
  }

  const created = await prisma.materialRequest.create({
    data: {
      ...payload,
      items: { create: items },
    },
    select: { id: true },
  });
  return created.id;
}

async function upsertEquipmentRequest(data) {
  const existing = await prisma.equipmentRequest.findUnique({
    where: { requestNumber: data.requestNumber },
    select: { id: true },
  });

  if (existing) {
    return prisma.equipmentRequest.update({ where: { id: existing.id }, data });
  }
  return prisma.equipmentRequest.create({ data });
}

async function upsertWorkforceRequest(data, items) {
  const existingRows = await prisma.$queryRaw`
    SELECT id FROM resource_requests WHERE "requestNumber" = ${data.requestNumber} LIMIT 1
  `;
  let requestId = existingRows[0]?.id;

  if (requestId) {
    await prisma.$executeRaw`
      UPDATE resource_requests
      SET "projectId" = ${data.projectId},
          "activityId" = ${data.activityId || null},
          "requestedById" = ${data.requestedById},
          reason = ${data.reason},
          status = ${data.status},
          "startDate" = ${data.startDate || null}::date,
          "endDate" = ${data.endDate || null}::date,
          priority = ${data.priority || "NORMAL"},
          "reviewedById" = ${data.reviewedById || null},
          "reviewedAt" = ${data.reviewedAt || null},
          "reviewNotes" = ${data.reviewNotes || null},
          "createdAt" = ${data.createdAt || new Date()},
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${requestId}
    `;
    await prisma.$executeRaw`DELETE FROM resource_request_items WHERE "resourceRequestId" = ${requestId}`;
  } else {
    requestId = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO resource_requests (
        id, "requestNumber", "projectId", "activityId", "requestedById",
        reason, status, "startDate", "endDate", priority,
        "reviewedById", "reviewedAt", "reviewNotes", "createdAt", "updatedAt"
      ) VALUES (
        ${requestId}, ${data.requestNumber}, ${data.projectId}, ${data.activityId || null}, ${data.requestedById},
        ${data.reason}, ${data.status}, ${data.startDate || null}::date, ${data.endDate || null}::date,
        ${data.priority || "NORMAL"},
        ${data.reviewedById || null}, ${data.reviewedAt || null}, ${data.reviewNotes || null},
        ${data.createdAt || new Date()}, CURRENT_TIMESTAMP
      )
    `;
  }

  for (const item of items) {
    await prisma.$executeRaw`
      INSERT INTO resource_request_items (
        id, "resourceRequestId", type, "resourceId", "resourceName", unit,
        "requestedQuantity", "approvedQuantity", status, "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}, ${requestId}, ${item.type || "WORKFORCE"}, ${item.resourceId || null},
        ${item.resourceName}, ${item.unit || "workers"}, ${item.requestedQuantity},
        ${item.approvedQuantity || 0}, ${item.status || "PENDING"},
        ${data.createdAt || new Date()}, CURRENT_TIMESTAMP
      )
    `;
  }

  return requestId;
}

async function main() {
  const pm = await prisma.user.findUnique({
    where: { email: "pm2@testconstruction.com" },
    select: { id: true, fullName: true },
  });
  if (!pm) throw new Error("PM2 account pm2@testconstruction.com not found");

  const engineers = await prisma.user.findMany({
    where: {
      role: { name: "SITE_ENGINEER" },
      email: { in: ["se1@testconstruction.com", "se2@testconstruction.com", "se3@testconstruction.com"] },
    },
    select: { id: true, fullName: true, email: true },
  });
  if (engineers.length < 3) throw new Error("Expected se1, se2 and se3 Site Engineer accounts");

  const byEmail = Object.fromEntries(engineers.map((user) => [user.email, user]));
  const se1 = byEmail["se1@testconstruction.com"];
  const se2 = byEmail["se2@testconstruction.com"];
  const se3 = byEmail["se3@testconstruction.com"];

  const addis = await prisma.project.findUnique({ where: { projectCode: PROJECT_CODES.addis } });
  const debre = await prisma.project.findUnique({ where: { projectCode: PROJECT_CODES.debre } });
  if (!addis || !debre) throw new Error("PM2 demo projects not found");

  await prisma.project.update({
    where: { id: addis.id },
    data: { status: "IN_PROGRESS", projectManagerId: pm.id, siteEngineerId: se3.id },
  });
  await prisma.project.update({
    where: { id: debre.id },
    data: { status: "IN_PROGRESS", projectManagerId: pm.id, siteEngineerId: se2.id },
  });

  await seedProjectEngineers(addis, { lead: se3, second: se1, third: se2 }, pm.id);
  await seedProjectEngineers(debre, { lead: se2, second: se1, third: se3 }, pm.id);

  // ---------------- Hawassa Industrial Park Expansion (new PM2 project) ----------------
  const hawassa = await prisma.project.upsert({
    where: { projectCode: PROJECT_CODES.hawassa },
    update: {
      projectName: "Hawassa Industrial Park Expansion",
      description:
        "Design and construction of two additional factory sheds, access roads and utility connections at Hawassa Industrial Park.",
      scopeSummary: "Factory sheds, access roads, drainage and utility connections.",
      clientName: "Hawassa Industrial Parks Development Corporation",
      projectType: "INFRASTRUCTURE",
      region: "Sidama",
      city: "Hawassa",
      location: "Hawassa, Sidama",
      startDate: d("2027-01-05"),
      endDate: d("2027-09-30"),
      budget: 180000000,
      currency: "ETB",
      status: "PLANNED",
      projectManagerId: pm.id,
      siteEngineerId: se1.id,
      archivedAt: null,
    },
    create: {
      projectName: "Hawassa Industrial Park Expansion",
      projectCode: PROJECT_CODES.hawassa,
      description:
        "Design and construction of two additional factory sheds, access roads and utility connections at Hawassa Industrial Park.",
      scopeSummary: "Factory sheds, access roads, drainage and utility connections.",
      clientName: "Hawassa Industrial Parks Development Corporation",
      projectType: "INFRASTRUCTURE",
      region: "Sidama",
      city: "Hawassa",
      location: "Hawassa, Sidama",
      startDate: d("2027-01-05"),
      endDate: d("2027-09-30"),
      budget: 180000000,
      currency: "ETB",
      status: "PLANNED",
      projectManagerId: pm.id,
      siteEngineerId: se1.id,
      createdById: pm.id,
      createdAt: new Date(),
    },
  });

  const hawassaEngineers = [
    { siteEngineer: se1, isLead: true, specialty: "Project Coordination & Civil Works" },
    { siteEngineer: se2, isLead: false, specialty: "Structural & Finishing Works" },
  ];
  for (const assignment of hawassaEngineers) {
    await prisma.projectSiteEngineer.upsert({
      where: {
        projectId_siteEngineerId: {
          projectId: hawassa.id,
          siteEngineerId: assignment.siteEngineer.id,
        },
      },
      update: {
        isLead: assignment.isLead,
        specialty: assignment.specialty,
        assignedById: pm.id,
      },
      create: {
        projectId: hawassa.id,
        siteEngineerId: assignment.siteEngineer.id,
        isLead: assignment.isLead,
        specialty: assignment.specialty,
        assignedById: pm.id,
      },
    });
  }

  const hawassaMilestones = {};
  hawassaMilestones.mobilization = await upsertMilestone(hawassa.id, {
    milestoneName: "Site Mobilization and Clearing",
    description: "Mobilize site offices, clear the site and establish setting-out benchmarks.",
    plannedStartDate: "2027-01-05",
    dueDate: "2027-01-20",
    weight: 15,
    status: "COMPLETED",
    progressPercent: 100,
    completionCriteria: "Site cleared and benchmarks verified by the surveyor.",
    assignedEngineerId: se1.id,
  }, pm.id);
  hawassaMilestones.foundation = await upsertMilestone(hawassa.id, {
    milestoneName: "Factory Shell Foundation",
    description: "Excavate, reinforce and cast foundations for the two factory sheds.",
    plannedStartDate: "2027-01-21",
    dueDate: "2027-03-15",
    weight: 30,
    status: "IN_PROGRESS",
    progressPercent: 35,
    completionCriteria: "All foundations cast, cured and inspected.",
    assignedEngineerId: se2.id,
  }, pm.id);
  hawassaMilestones.erection = await upsertMilestone(hawassa.id, {
    milestoneName: "Pre-Engineered Building Erection",
    description: "Erect steel frames, roof cladding and wall panels for the factory sheds.",
    plannedStartDate: "2027-03-16",
    dueDate: "2027-06-30",
    weight: 35,
    status: "UPCOMING",
    progressPercent: 0,
    completionCriteria: "Steel frames and cladding installed and aligned.",
    assignedEngineerId: se1.id,
  }, pm.id);
  hawassaMilestones.handover = await upsertMilestone(hawassa.id, {
    milestoneName: "Utilities and Handover",
    description: "Complete utility connections, access roads, snagging and handover documentation.",
    plannedStartDate: "2027-07-01",
    dueDate: "2027-09-25",
    weight: 20,
    status: "UPCOMING",
    progressPercent: 0,
    completionCriteria: "Utilities tested, snags closed and handover package accepted.",
    assignedEngineerId: se2.id,
  }, pm.id);

  // ---------------- Addis Business Center ----------------
  const addisMilestones = {};
  addisMilestones.sitePrep = await upsertMilestone(addis.id, {
    milestoneName: "Site Preparation and Foundation",
    description: "Site clearance, excavation, foundation reinforcement and concrete works.",
    plannedStartDate: "2026-12-27",
    dueDate: "2026-12-31",
    weight: 25,
    status: "IN_PROGRESS",
    progressPercent: 42,
    completionCriteria: "All foundation elements cast and inspected.",
    assignedEngineerId: se3.id,
  }, pm.id);
  addisMilestones.structural = await upsertMilestone(addis.id, {
    milestoneName: "Structural Construction",
    description: "Frame, slabs and structural waterproofing works.",
    plannedStartDate: "2027-01-30",
    dueDate: "2027-02-28",
    weight: 35,
    status: "BEHIND_SCHEDULE",
    progressPercent: 18,
    completionCriteria: "Structural frame and slabs completed and signed off.",
    assignedEngineerId: se1.id,
  }, pm.id);
  addisMilestones.mep = await upsertMilestone(addis.id, {
    milestoneName: "MEP Rough-in and Testing",
    description: "Mechanical, electrical and plumbing rough-in works and testing.",
    plannedStartDate: "2027-02-15",
    dueDate: "2027-04-15",
    weight: 15,
    status: "UPCOMING",
    progressPercent: 0,
    completionCriteria: "MEP rough-in inspected and pressure tested.",
    assignedEngineerId: se2.id,
  }, pm.id);
  addisMilestones.finishing = await upsertMilestone(addis.id, {
    milestoneName: "Finishing and Handover",
    description: "Interior finishing, facade works and handover documentation.",
    plannedStartDate: "2027-04-27",
    dueDate: "2027-05-27",
    weight: 25,
    status: "UPCOMING",
    progressPercent: 0,
    completionCriteria: "Snag list closed and handover package accepted.",
    assignedEngineerId: se3.id,
  }, pm.id);

  const addisActivities = {};
  addisActivities.excavation = await upsertActivity(addis.id, {
    title: "Site Excavation",
    description: "Bulk excavation and earthworks for the basement and foundations.",
    milestoneId: addisMilestones.sitePrep.id,
    status: "COMPLETED",
    progressPercent: 100,
    priority: "HIGH",
    plannedStartDate: "2026-12-26",
    plannedEndDate: "2026-12-29",
    plannedQuantity: 1200,
    quantityUnit: "m³",
    assignees: [se3],
    completionCriteria: "Excavation levels confirmed by surveyor.",
  }, pm.id, pm.id);

  addisActivities.rebar = await upsertActivity(addis.id, {
    title: "Foundation Reinforcement and Inspection",
    description: "Fix foundation rebar cages and complete pre-pour inspection.",
    milestoneId: addisMilestones.sitePrep.id,
    status: "IN_PROGRESS",
    progressPercent: 45,
    priority: "HIGH",
    plannedStartDate: "2026-12-28",
    plannedEndDate: "2027-01-04",
    plannedQuantity: 18,
    quantityUnit: "ton",
    assignees: [se1, se3],
    completionCriteria: "Rebar inspected and approved for concrete pouring.",
  }, pm.id, pm.id);

  addisActivities.concrete = await upsertActivity(addis.id, {
    title: "Foundation Concrete Work",
    description: "Pour and cure foundation footings and grade beams.",
    milestoneId: addisMilestones.sitePrep.id,
    status: "SUBMITTED_FOR_REVIEW",
    progressPercent: 80,
    priority: "HIGH",
    plannedStartDate: "2026-12-29",
    plannedEndDate: "2027-01-06",
    plannedQuantity: 420,
    quantityUnit: "m³",
    assignees: [se3, se1],
    completionCriteria: "Concrete cube tests passed and pour records submitted.",
  }, pm.id, pm.id);

  addisActivities.dewatering = await upsertActivity(addis.id, {
    title: "Site Drainage and Dewatering",
    description: "Install perimeter drains and run dewatering pumps during foundation works.",
    milestoneId: addisMilestones.sitePrep.id,
    status: "BLOCKED",
    progressPercent: 55,
    priority: "CRITICAL",
    plannedStartDate: "2026-12-27",
    plannedEndDate: "2027-01-03",
    plannedQuantity: 180,
    quantityUnit: "m",
    blockerReason: "Pump delivery delayed by supplier; temporary sump at capacity.",
    assignees: [se2, se3],
    completionCriteria: "Drainage trench and pumping system operational.",
  }, pm.id, pm.id);

  addisActivities.columns = await upsertActivity(addis.id, {
    title: "Ground Floor Column Reinforcement",
    description: "Cut, bend and install ground floor column reinforcement.",
    milestoneId: addisMilestones.structural.id,
    status: "ACCEPTED",
    progressPercent: 0,
    priority: "MEDIUM",
    plannedStartDate: "2027-01-05",
    plannedEndDate: "2027-01-18",
    plannedQuantity: 12,
    quantityUnit: "ton",
    assignees: [se3, se2],
    completionCriteria: "Column cages inspected and signed off.",
  }, pm.id, pm.id);

  addisActivities.wallFormwork = await upsertActivity(addis.id, {
    title: "Basement Retaining Wall Formwork",
    description: "Erect and align formwork for basement retaining walls.",
    milestoneId: addisMilestones.structural.id,
    status: "IN_PROGRESS",
    progressPercent: 30,
    priority: "HIGH",
    plannedStartDate: "2026-12-30",
    plannedEndDate: "2027-01-12",
    plannedQuantity: 360,
    quantityUnit: "m²",
    assignees: [se1, se2],
    completionCriteria: "Formwork checked for line, level and propping.",
  }, pm.id, pm.id);

  addisActivities.waterproofing = await upsertActivity(addis.id, {
    title: "Roof Slab Waterproofing",
    description: "Apply roof slab membrane and complete water ponding test.",
    milestoneId: addisMilestones.structural.id,
    status: "SUBMITTED_FOR_REVIEW",
    progressPercent: 90,
    priority: "MEDIUM",
    plannedStartDate: "2026-12-30",
    plannedEndDate: "2027-01-10",
    plannedQuantity: 850,
    quantityUnit: "m²",
    assignees: [se2],
    completionCriteria: "Ponding test passed with no leakage.",
  }, pm.id, pm.id);

  addisActivities.mepFirstFix = await upsertActivity(addis.id, {
    title: "Mechanical and Electrical First Fix",
    description: "Install conduits and first-fix piping before slab pours.",
    milestoneId: addisMilestones.mep.id,
    status: "PENDING_ACCEPTANCE",
    progressPercent: 0,
    priority: "MEDIUM",
    plannedStartDate: "2027-01-20",
    plannedEndDate: "2027-02-10",
    plannedQuantity: 1,
    quantityUnit: "lot",
    assignees: [se2, se1],
    completionCriteria: "First-fix installation inspected before closing walls.",
  }, pm.id, pm.id);

  await upsertClarification(addis.id, addisActivities.rebar.id, {
    topic: "Drawing",
    engineerId: se1.id,
    question: "Please confirm the main bar spacing for the foundation beams on grid B.",
    status: "RESOLVED",
    response: "Use 150 mm c/c as noted on structural drawing S-204 revision C.",
    respondedOn: "2026-12-29",
  }, pm.id);
  await upsertClarification(addis.id, addisActivities.rebar.id, {
    topic: "Completion criteria",
    engineerId: se3.id,
    question: "Does the pre-pour inspection require the surveyor's level certificate before we request approval?",
    status: "OPEN",
  }, pm.id);
  await upsertClarification(addis.id, addisActivities.dewatering.id, {
    topic: "Dates",
    engineerId: se2.id,
    question: "Can the dewatering activity deadline be extended by two days due to the pump delay?",
    status: "OPEN",
  }, pm.id);
  await upsertClarification(addis.id, addisActivities.concrete.id, {
    topic: "Scope",
    engineerId: se3.id,
    question: "Please confirm whether the grade beam pour records are included in this activity's submission.",
    status: "RESOLVED",
    response: "Yes, include grade beam pour records and cube test certificates in the submission.",
    respondedOn: "2026-12-30",
  }, pm.id);
  await upsertClarification(addis.id, addisActivities.mepFirstFix.id, {
    topic: "Dependency",
    engineerId: se2.id,
    question: "Can first-fix start before the structural slab is fully cured?",
    status: "OPEN",
  }, pm.id);
  await upsertClarification(addis.id, addisActivities.columns.id, {
    topic: "Drawing",
    engineerId: se2.id,
    question: "Confirm the column starter bar lap length at the ground floor level.",
    status: "RESOLVED",
    response: "Lap length is 50 times the bar diameter per drawing S-301.",
    respondedOn: "2026-12-30",
  }, pm.id);

  const addisReports = [
    {
      reportTitle: "Weekly Site Report — 2026-12-28 to 2027-01-03",
      reportType: "WEEKLY",
      periodStart: "2026-12-28",
      periodEnd: "2027-01-03",
      siteEngineerId: se3.id,
      reviewStatus: "APPROVED",
      workCompleted: "Completed site excavation and started foundation reinforcement installation.",
      reportedProgress: "Excavation 100% complete; rebar installation 45% complete.",
      issuesOrDelays: "Dewatering pump delivery delayed; temporary sump in use.",
      majorAccomplishments: "Excavation handed over to the foundation crew on schedule.",
      recommendations: "Expedite pump delivery to avoid standing water in the footing trench.",
      reviewedOn: "2026-12-31",
      reviewerNotes: "Accepted. Keep monitoring the dewatering pump delivery.",
    },
    {
      reportTitle: "Weekly Site Report — 2026-12-21 to 2026-12-27",
      reportType: "WEEKLY",
      periodStart: "2026-12-21",
      periodEnd: "2026-12-27",
      siteEngineerId: se3.id,
      reviewStatus: "APPROVED",
      workCompleted: "Site mobilization, setting out and topsoil stripping completed.",
      reportedProgress: "Mobilization 100%; excavation commenced on 26 December.",
      majorAccomplishments: "Site offices and temporary utilities connected.",
      reviewedOn: "2026-12-28",
      reviewerNotes: "Good progress on mobilization.",
    },
    {
      reportTitle: "Monthly Site Report — December 2026",
      reportType: "MONTHLY",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
      siteEngineerId: se1.id,
      reviewStatus: "SUBMITTED",
      workCompleted: "Mobilization completed; excavation substantially complete; foundation rebar ongoing.",
      reportedProgress: "Overall project progress 8% against 10% planned.",
      issuesOrDelays: "One day lost to rain; pump delivery delay may impact dewatering.",
      budgetObservations: "Expenditure is within the approved month-one budget.",
      recommendations: "Approve additional dewatering pump rental to protect the excavation.",
    },
    {
      reportTitle: "Weekly Site Report — 2026-12-14 to 2026-12-20",
      reportType: "WEEKLY",
      periodStart: "2026-12-14",
      periodEnd: "2026-12-20",
      siteEngineerId: se2.id,
      reviewStatus: "APPROVED",
      workCompleted: "Approved shop drawings reviewed and site access road graded.",
      reportedProgress: "Pre-construction checks completed.",
      majorAccomplishments: "Site access and laydown areas ready for excavation.",
      reviewedOn: "2026-12-21",
      reviewerNotes: "Reviewed and approved.",
    },
    {
      reportTitle: "Weekly Site Report — 2026-12-07 to 2026-12-13",
      reportType: "WEEKLY",
      periodStart: "2026-12-07",
      periodEnd: "2026-12-13",
      siteEngineerId: se2.id,
      reviewStatus: "RETURNED",
      workCompleted: "Reviewed geotechnical report and prepared excavation plan.",
      reportedProgress: "Planning and permits 80% complete.",
      issuesOrDelays: "Missing survey benchmark certificate.",
      reviewerNotes: "Please attach the survey benchmark certificate and resubmit.",
      reviewedOn: "2026-12-15",
    },
    {
      reportTitle: "Weekly Site Report — 2026-11-30 to 2026-12-06",
      reportType: "WEEKLY",
      periodStart: "2026-11-30",
      periodEnd: "2026-12-06",
      siteEngineerId: se1.id,
      reviewStatus: "SUBMITTED",
      workCompleted: "Site handover meeting held and initial survey benchmarks established.",
      reportedProgress: "Pre-mobilization 100%; site setup started.",
      recommendations: "Confirm the temporary power connection date with the client.",
    },
  ];
  for (const report of addisReports) {
    await upsertReport(addis.id, report, pm.id);
  }

  // ---------------- Debre Birhan Urban Road Development ----------------
  const debreMilestones = {};
  debreMilestones.earthworks = await upsertMilestone(debre.id, {
    milestoneName: "Site Preparation and Earthworks",
    description: "Survey, clearing, earthworks and subgrade preparation for the urban road.",
    plannedStartDate: "2026-12-27",
    dueDate: "2027-01-16",
    weight: 35,
    status: "IN_PROGRESS",
    progressPercent: 35,
    completionCriteria: "Subgrade completed and approved by the supervising engineer.",
    assignedEngineerId: se2.id,
  }, pm.id);
  debreMilestones.drainage = await upsertMilestone(debre.id, {
    milestoneName: "Drainage and Road Construction",
    description: "Storm water drainage, culverts and road base construction.",
    plannedStartDate: "2026-12-31",
    dueDate: "2027-01-07",
    weight: 40,
    status: "BEHIND_SCHEDULE",
    progressPercent: 10,
    completionCriteria: "Drainage structures and road base completed.",
    assignedEngineerId: se1.id,
  }, pm.id);
  debreMilestones.asphalt = await upsertMilestone(debre.id, {
    milestoneName: "Asphalt Paving and Road Markings",
    description: "Prime coat, asphalt wearing course and road markings.",
    plannedStartDate: "2027-01-10",
    dueDate: "2027-01-24",
    weight: 25,
    status: "UPCOMING",
    progressPercent: 0,
    completionCriteria: "Asphalt laid to line and level with road markings complete.",
    assignedEngineerId: se3.id,
  }, pm.id);

  const debreActivities = {};
  debreActivities.survey = await upsertActivity(debre.id, {
    title: "Topographic Survey and Setting Out",
    description: "Establish benchmarks and set out the road centerline and chainage.",
    milestoneId: debreMilestones.earthworks.id,
    status: "COMPLETED",
    progressPercent: 100,
    priority: "HIGH",
    plannedStartDate: "2026-12-27",
    plannedEndDate: "2026-12-29",
    plannedQuantity: 4.2,
    quantityUnit: "km",
    assignees: [se2],
    completionCriteria: "Centerline pegs and benchmarks verified by the surveyor.",
  }, pm.id, pm.id);

  debreActivities.earthworks = await upsertActivity(debre.id, {
    title: "Bulk Earthworks and Cut-and-Fill",
    description: "Excavate, haul and compact fill to the approved road profile.",
    milestoneId: debreMilestones.earthworks.id,
    status: "IN_PROGRESS",
    progressPercent: 45,
    priority: "HIGH",
    plannedStartDate: "2026-12-29",
    plannedEndDate: "2027-01-10",
    plannedQuantity: 18500,
    quantityUnit: "m³",
    assignees: [se2, se1],
    completionCriteria: "Compaction tests pass at the required frequency.",
  }, pm.id, pm.id);

  debreActivities.subgrade = await upsertActivity(debre.id, {
    title: "Subgrade Preparation and Compaction",
    description: "Shape, water and compact the subgrade before drainage and base works.",
    milestoneId: debreMilestones.earthworks.id,
    status: "ACCEPTED",
    progressPercent: 0,
    priority: "MEDIUM",
    plannedStartDate: "2027-01-06",
    plannedEndDate: "2027-01-15",
    plannedQuantity: 4.2,
    quantityUnit: "km",
    assignees: [se1, se3],
    completionCriteria: "Subgrade level and compaction verified.",
  }, pm.id, pm.id);

  debreActivities.drainage = await upsertActivity(debre.id, {
    title: "Storm Water Drainage Excavation",
    description: "Excavate side drains and storm water channels along both road sides.",
    milestoneId: debreMilestones.drainage.id,
    status: "BLOCKED",
    progressPercent: 25,
    priority: "CRITICAL",
    plannedStartDate: "2026-12-30",
    plannedEndDate: "2027-01-08",
    plannedQuantity: 2600,
    quantityUnit: "m³",
    blockerReason: "Existing utility line encountered at chainage 1+250; relocation approval pending.",
    assignees: [se2, se3],
    completionCriteria: "Drainage excavation completed to design invert levels.",
  }, pm.id, pm.id);

  debreActivities.culvert = await upsertActivity(debre.id, {
    title: "Box Culvert Reinforcement",
    description: "Fabricate and install reinforcement for the 2x2 m box culvert.",
    milestoneId: debreMilestones.drainage.id,
    status: "SUBMITTED_FOR_REVIEW",
    progressPercent: 85,
    priority: "HIGH",
    plannedStartDate: "2026-12-29",
    plannedEndDate: "2027-01-04",
    plannedQuantity: 14,
    quantityUnit: "ton",
    assignees: [se3, se1],
    completionCriteria: "Reinforcement cage approved for formwork and concrete.",
  }, pm.id, pm.id);

  debreActivities.baseCourse = await upsertActivity(debre.id, {
    title: "Road Base Course Placement",
    description: "Place, compact and test the granular base course.",
    milestoneId: debreMilestones.drainage.id,
    status: "PENDING_ACCEPTANCE",
    progressPercent: 0,
    priority: "MEDIUM",
    plannedStartDate: "2027-01-09",
    plannedEndDate: "2027-01-18",
    plannedQuantity: 4200,
    quantityUnit: "m³",
    assignees: [se1],
    completionCriteria: "Base course thickness and compaction accepted.",
  }, pm.id, pm.id);

  debreActivities.primeCoat = await upsertActivity(debre.id, {
    title: "Asphalt Prime Coat Trial Section",
    description: "Lay a trial prime coat section to verify asphalt plant output and rate.",
    milestoneId: debreMilestones.asphalt.id,
    status: "PENDING_ACCEPTANCE",
    progressPercent: 0,
    priority: "MEDIUM",
    plannedStartDate: "2027-01-12",
    plannedEndDate: "2027-01-16",
    plannedQuantity: 1,
    quantityUnit: "section",
    assignees: [se3],
    completionCriteria: "Trial section accepted by the supervising engineer.",
  }, pm.id, pm.id);

  await upsertClarification(debre.id, debreActivities.earthworks.id, {
    topic: "Scope",
    engineerId: se2.id,
    question: "Please confirm the compaction test frequency for the fill layers on the road widening section.",
    status: "RESOLVED",
    response: "One field density test per 200 m² per layer as per the specification.",
    respondedOn: "2026-12-30",
  }, pm.id);
  await upsertClarification(debre.id, debreActivities.earthworks.id, {
    topic: "Dependency",
    engineerId: se1.id,
    question: "Can subgrade works start on the first 500 m before bulk earthworks are fully complete?",
    status: "OPEN",
  }, pm.id);
  await upsertClarification(debre.id, debreActivities.drainage.id, {
    topic: "Dates",
    engineerId: se2.id,
    question: "The utility line at chainage 1+250 is blocking drainage excavation — can we get a two-day extension?",
    status: "OPEN",
  }, pm.id);
  await upsertClarification(debre.id, debreActivities.culvert.id, {
    topic: "Drawing",
    engineerId: se3.id,
    question: "Confirm the cover bar spacing for the top slab of the box culvert.",
    status: "RESOLVED",
    response: "Use 150 mm c/c both ways on the top slab as per drawing DR-114.",
    respondedOn: "2026-12-30",
  }, pm.id);
  await upsertClarification(debre.id, debreActivities.baseCourse.id, {
    topic: "Completion criteria",
    engineerId: se1.id,
    question: "Is a plate load test required in addition to field density tests for base course acceptance?",
    status: "OPEN",
  }, pm.id);
  await upsertClarification(debre.id, debreActivities.primeCoat.id, {
    topic: "Dates",
    engineerId: se3.id,
    question: "Can the asphalt prime coat trial run one day earlier if the base course is ready?",
    status: "RESOLVED",
    response: "Yes, notify the PM and supervising engineer at least 24 hours in advance.",
    respondedOn: "2026-12-30",
  }, pm.id);

  const debreReports = [
    {
      reportTitle: "Weekly Site Report — 2026-12-28 to 2027-01-03",
      reportType: "WEEKLY",
      periodStart: "2026-12-28",
      periodEnd: "2027-01-03",
      siteEngineerId: se2.id,
      reviewStatus: "SUBMITTED",
      workCompleted: "Completed topographic survey and started bulk earthworks and drainage excavation.",
      reportedProgress: "Survey 100%; earthworks 45%; drainage excavation 25%.",
      issuesOrDelays: "Existing utility line at chainage 1+250 blocks drainage excavation.",
      majorAccomplishments: "Road centerline set out and benchmark pegs verified.",
      recommendations: "Coordinate utility relocation with the municipality to avoid further delay.",
    },
    {
      reportTitle: "Monthly Site Report — December 2026",
      reportType: "MONTHLY",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
      siteEngineerId: se2.id,
      reviewStatus: "APPROVED",
      workCompleted: "Mobilized site team, completed survey and commenced earthworks.",
      reportedProgress: "Overall progress 12% against 15% planned.",
      issuesOrDelays: "Utility relocation and late equipment mobilization affected drainage works.",
      budgetObservations: "Costs are within the approved December budget.",
      reviewedOn: "2026-12-31",
      reviewerNotes: "Approved. Follow up on the utility relocation request.",
    },
  ];
  for (const report of debreReports) {
    await upsertReport(debre.id, report, pm.id);
  }

  // ---------------- Pending & processed request examples for PM2 ----------------
  await upsertMaterialRequest(
    {
      requestNumber: "MR-2026-PM2-101",
      projectId: hawassa.id,
      requestedById: se1.id,
      requestedMaterials: "500 Bags Portland Cement & 12 Tons Rebar 16mm",
      totalEstimatedCost: 1901000,
      urgency: "HIGH",
      status: "PENDING",
      justification: "Required for factory shell foundation works starting next week.",
      deliveryLocation: "Hawassa Site Store",
      requiredDate: d("2027-01-15"),
      createdAt: new Date("2026-12-31T09:10:00Z"),
    },
    [
      {
        itemName: "Portland Cement (Grade 42.5R)",
        quantity: 500,
        unit: "Bags",
        estimatedUnitCost: 1450,
        category: "CEMENT",
      },
      {
        itemName: "High-Yield Deformed Steel 16mm",
        quantity: 12,
        unit: "Tons",
        estimatedUnitCost: 98000,
        category: "REBAR",
      },
    ]
  );

  await upsertMaterialRequest(
    {
      requestNumber: "MR-2026-PM2-102",
      projectId: debre.id,
      requestedById: se2.id,
      requestedMaterials: "200 Tons Crushed Base Course Aggregate",
      totalEstimatedCost: 640000,
      urgency: "NORMAL",
      status: "APPROVED",
      justification: "Base course material for the road section.",
      deliveryLocation: "Debre Birhan Site Yard",
      requiredDate: d("2027-01-06"),
      reviewedById: pm.id,
      reviewedAt: d("2026-12-29"),
      reviewNotes: "Approved for procurement.",
      createdAt: new Date("2026-12-28T08:20:00Z"),
    },
    [
      {
        itemName: "Crushed Base Course Aggregate",
        quantity: 200,
        unit: "Tons",
        estimatedUnitCost: 3200,
        category: "AGGREGATE",
      },
    ]
  );

  await upsertEquipmentRequest({
    requestNumber: "EQ-2026-PM2-101",
    projectId: hawassa.id,
    requestedById: se1.id,
    equipmentType: "COMPACTING",
    equipmentName: "Plate Compactor",
    quantity: 2,
    startDate: d("2027-01-12"),
    endDate: d("2027-02-15"),
    location: "Hawassa Site",
    priority: "HIGH",
    ownershipPreference: "RENTED",
    justification: "Need compactors for foundation backfill and site access roads.",
    status: "PENDING_PM",
    createdAt: new Date("2026-12-31T08:45:00Z"),
  });

  await upsertEquipmentRequest({
    requestNumber: "EQ-2026-PM2-102",
    projectId: debre.id,
    requestedById: se2.id,
    equipmentType: "CONCRETE",
    equipmentName: "Concrete Vibrator",
    quantity: 3,
    startDate: d("2027-01-04"),
    endDate: d("2027-02-20"),
    location: "Debre Birhan Site",
    priority: "NORMAL",
    ownershipPreference: "COMPANY_OWNED",
    justification: "Concrete compaction for drainage structures and culverts.",
    relatedActivityId: debreActivities.drainage.id,
    relatedActivityName: debreActivities.drainage.title,
    status: "APPROVED",
    approvalDecision: "APPROVED",
    approvedQuantity: 3,
    reviewedById: pm.id,
    reviewedAt: d("2026-12-29"),
    reviewNotes: "Approved for allocation.",
    createdAt: new Date("2026-12-28T09:30:00Z"),
  });

  await upsertWorkforceRequest(
    {
      requestNumber: "RR-2026-PM2-101",
      projectId: hawassa.id,
      activityId: null,
      requestedById: se1.id,
      reason: "Additional steel fixers and masons required for the factory shell foundation works.",
      status: "PENDING",
      startDate: "2027-01-10",
      endDate: "2027-03-10",
      priority: "HIGH",
      createdAt: new Date("2026-12-31T09:30:00Z"),
    },
    [
      {
        type: "WORKFORCE",
        resourceName: "Steel Fixer",
        unit: "workers",
        requestedQuantity: 12,
        approvedQuantity: 0,
        status: "PENDING",
      },
      {
        type: "WORKFORCE",
        resourceName: "Mason",
        unit: "workers",
        requestedQuantity: 8,
        approvedQuantity: 0,
        status: "PENDING",
      },
    ]
  );

  await upsertWorkforceRequest(
    {
      requestNumber: "RR-2026-PM2-102",
      projectId: debre.id,
      activityId: debreActivities.earthworks.id,
      requestedById: se2.id,
      reason: "Additional earthworks laborers to accelerate subgrade preparation.",
      status: "APPROVED",
      startDate: "2027-01-02",
      endDate: "2027-02-10",
      priority: "NORMAL",
      reviewedById: pm.id,
      reviewedAt: d("2026-12-29"),
      reviewNotes: "Approved for site needs.",
      createdAt: new Date("2026-12-28T10:00:00Z"),
    },
    [
      {
        type: "WORKFORCE",
        resourceName: "Earthworks Laborer",
        unit: "workers",
        requestedQuantity: 10,
        approvedQuantity: 10,
        status: "APPROVED",
      },
    ]
  );

  const counts = {
    addis: {
      engineers: await prisma.projectSiteEngineer.count({ where: { projectId: addis.id } }),
      milestones: await prisma.milestone.count({ where: { projectId: addis.id } }),
      activities: await prisma.activity.count({ where: { projectId: addis.id } }),
      clarifications: await prisma.activityClarification.count({ where: { projectId: addis.id } }),
      reports: await prisma.progressReport.count({ where: { projectId: addis.id } }),
    },
    debre: {
      engineers: await prisma.projectSiteEngineer.count({ where: { projectId: debre.id } }),
      milestones: await prisma.milestone.count({ where: { projectId: debre.id } }),
      activities: await prisma.activity.count({ where: { projectId: debre.id } }),
      clarifications: await prisma.activityClarification.count({ where: { projectId: debre.id } }),
      reports: await prisma.progressReport.count({ where: { projectId: debre.id } }),
    },
    hawassa: {
      engineers: await prisma.projectSiteEngineer.count({ where: { projectId: hawassa.id } }),
      milestones: await prisma.milestone.count({ where: { projectId: hawassa.id } }),
      materialRequests: await prisma.materialRequest.count({ where: { projectId: hawassa.id } }),
      equipmentRequests: await prisma.equipmentRequest.count({ where: { projectId: hawassa.id } }),
    },
  };

  console.log("PM2 demo seed completed:", JSON.stringify(counts, null, 2));
}

main()
  .catch((error) => {
    console.error("PM2 demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
