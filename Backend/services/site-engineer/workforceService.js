import { seWorkforceRepository as repo } from "../../repositories/site-engineer/workforceRepository.js";
import { notificationService } from "../notificationService.js";

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value) => String(value || "").trim();
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};

const mapRegistration = (row) => ({
  id: row.id,
  registrationNumber: row.registrationNumber,
  projectId: row.projectId,
  projectName: row.projectName || "",
  fullName: row.fullName,
  phone: row.phone,
  trade: row.trade,
  dailyRate: row.dailyRate === null || row.dailyRate === undefined ? null : toNumber(row.dailyRate),
  notes: row.notes || "",
  status: row.status,
  reviewNotes: row.reviewNotes || "",
  reviewedAt: row.reviewedAt || null,
  reviewedByName: row.reviewedByName || null,
  employeeId: row.employeeId || null,
  employeeCode: row.employeeCode || null,
  createdAt: row.createdAt,
});

export const seWorkforceService = {
  async getWorkspace(engineerId, { projectId } = {}) {
    const projects = await repo.findAssignedProjects(engineerId);
    let project = null;

    if (projectId) {
      project = await repo.findAssignedProject(engineerId, projectId);
      if (!project) fail(403, "Project not found or not assigned to you");
    } else if (projects.length > 0) {
      project = await repo.findAssignedProject(engineerId, projects[0].id);
    }

    if (!project) {
      return {
        projects,
        project: null,
        summary: { plannedWorkers: 0, registeredWorkers: 0, pending: 0, approved: 0 },
        planning: [],
        registrations: [],
      };
    }

    const [planRows, employeeCounts, registrationRows] = await Promise.all([
      repo.findPlanItems(project.id),
      repo.countProjectEmployeesByTrade(project.id),
      repo.listMyRegistrations(engineerId, project.id),
    ]);

    const counts = new Map(
      employeeCounts.map((row) => [text(row.trade).toLowerCase(), Number(row.employeeCount || 0)])
    );
    const planning = planRows.map((row) => {
      const plannedWorkers = Number(row.plannedWorkers || 0);
      const registeredWorkers = counts.get(text(row.trade).toLowerCase()) || 0;
      return {
        id: row.id,
        trade: row.trade,
        plannedWorkers,
        registeredWorkers,
        gap: plannedWorkers - registeredWorkers,
        notes: row.notes || "",
      };
    });
    const registrations = registrationRows.map(mapRegistration);

    return {
      projects,
      project,
      summary: {
        plannedWorkers: planning.reduce((sum, line) => sum + line.plannedWorkers, 0),
        registeredWorkers: planning.reduce((sum, line) => sum + line.registeredWorkers, 0),
        pending: registrations.filter((item) => item.status === "PENDING").length,
        approved: registrations.filter((item) => item.status === "APPROVED").length,
      },
      planning,
      registrations,
    };
  },

  async register(engineerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Select a project");

    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "You are not assigned to this project");
    if (!project.projectManagerId) fail(400, "This project has no Project Manager assigned");

    const fullName = text(payload.fullName);
    if (fullName.length < 2) fail(400, "Enter the worker's full name");

    const phone = text(payload.phone);
    if (phone.length < 7) fail(400, "Enter a valid phone number");

    const trade = text(payload.trade);
    if (!trade) fail(400, "Select the worker's trade");

    let dailyRate = null;
    if (payload.dailyRate !== undefined && payload.dailyRate !== null && payload.dailyRate !== "") {
      const parsed = Number(payload.dailyRate);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) {
        fail(400, "Daily rate must be a valid amount");
      }
      dailyRate = Math.round(parsed * 100) / 100;
    }

    const notes = text(payload.notes).slice(0, 500);

    const duplicate = await repo.findDuplicateRegistration(projectId, phone);
    if (duplicate) {
      fail(409, `This worker already has a registration on the project (${duplicate.registrationNumber})`);
    }

    const registration = await repo.insertRegistration({
      projectId,
      requestedById: engineerId,
      fullName,
      phone,
      trade,
      dailyRate,
      notes,
    });

    await notificationService.createNotification({
      recipientUserId: project.projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: `Workforce registration ${registration.registrationNumber}`,
      message: `${fullName} (${trade}) was registered for ${project.projectName} and is waiting for your approval.`,
      type: "INFO",
      category: "WORKFORCE",
      link: "/project-manager/workforce",
    });

    return mapRegistration(registration);
  },
};
