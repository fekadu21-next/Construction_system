import prisma from "../config/prisma.js";
import { USER_ROLES } from "../constants/roles.js";

/**
 * Verify that a Project Manager (or General Manager) has access to the given project.
 * If requireWritable is true, throws 403 if the project is formally closed (read-only historical mode).
 */
export async function verifyPMProjectAccess(projectId, userId, userRole, { requireWritable = false } = {}) {
  if (!projectId) {
    const err = new Error("Project ID is required.");
    err.statusCode = 400;
    throw err;
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, archivedAt: null },
    include: {
      projectManager: { select: { id: true, fullName: true, email: true } },
      siteEngineer: { select: { id: true, fullName: true, email: true } },
      staffAssignments: {
        where: { status: "ACTIVE" },
        include: {
          user: { select: { id: true, fullName: true, email: true, role: { select: { name: true } } } },
        },
      },
    },
  });

  if (!project) {
    const err = new Error("Project not found.");
    err.statusCode = 404;
    throw err;
  }

  if (userRole !== USER_ROLES.GENERAL_MANAGER && userId) {
    const isPM =
      project.projectManagerId === userId ||
      project.staffAssignments.some((sa) => sa.userId === userId && sa.role === "PROJECT_MANAGER");
    if (!isPM) {
      const err = new Error("Access denied: you are not assigned as Project Manager for this project.");
      err.statusCode = 403;
      throw err;
    }
  }

  if (requireWritable && project.closedAt) {
    const err = new Error("Project is formally closed and in read-only historical mode.");
    err.statusCode = 403;
    throw err;
  }

  return project;
}

/**
 * Verify that a Site Engineer is assigned to the given project.
 */
export async function verifySEProjectAccess(projectId, userId, { requireWritable = false } = {}) {
  if (!projectId) {
    const err = new Error("Project ID is required.");
    err.statusCode = 400;
    throw err;
  }

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      archivedAt: null,
      OR: [
        { siteEngineerId: userId },
        { staffAssignments: { some: { userId, status: "ACTIVE" } } },
        { milestones: { some: { assignedEngineerId: userId } } },
        { tasks: { some: { assignedToId: userId } } },
      ],
    },
  });

  if (!project) {
    const err = new Error("Access denied: you are not assigned to this project.");
    err.statusCode = 403;
    throw err;
  }

  if (requireWritable && project.closedAt) {
    const err = new Error("Project is formally closed and in read-only historical mode.");
    err.statusCode = 403;
    throw err;
  }

  return project;
}

/**
 * Verify that an engineer userId is actually assigned to the given project by GM.
 */
export async function isEngineerAssignedToProject(projectId, engineerId) {
  if (!engineerId) return false;
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      archivedAt: null,
      OR: [
        { siteEngineerId: engineerId },
        { staffAssignments: { some: { userId: engineerId, status: "ACTIVE" } } },
      ],
    },
    select: { id: true },
  });
  return Boolean(project);
}

/**
 * Build a Prisma `Project` where filter for PM/GM, verifying access if `projectId` is specified.
 */
export async function getPMProjectWhere(userId, userRole, projectId = null) {
  if (projectId && projectId !== "ALL") {
    await verifyPMProjectAccess(projectId, userId, userRole);
    return { id: projectId, archivedAt: null };
  }
  return {
    archivedAt: null,
    ...(userRole !== USER_ROLES.GENERAL_MANAGER && userId
      ? {
          OR: [
            { projectManagerId: userId },
            { staffAssignments: { some: { userId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
          ],
        }
      : {}),
  };
}

/**
 * Build a Prisma `Project` where filter for SE, verifying access if `projectId` is specified.
 */
export async function getSEProjectWhere(userId, projectId = null) {
  if (projectId && projectId !== "ALL") {
    await verifySEProjectAccess(projectId, userId);
    return { id: projectId, archivedAt: null };
  }
  return {
    archivedAt: null,
    OR: [
      { siteEngineerId: userId },
      { staffAssignments: { some: { userId, status: "ACTIVE" } } },
      { milestones: { some: { assignedEngineerId: userId } } },
      { tasks: { some: { assignedToId: userId } } },
    ],
  };
}
