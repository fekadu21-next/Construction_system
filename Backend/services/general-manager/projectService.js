import { projectRepository } from "../../repositories/general-manager/projectRepository.js";
import { userRepository } from "../../repositories/general-manager/userRepository.js";
import { ALLOWED_STATUS_TRANSITIONS, DEFAULT_CURRENCY } from "../../constants/projectConstants.js";
import { notificationService } from "../notificationService.js";
import prisma from "../../config/prisma.js";

export const projectService = {
  async getProjects({
    page = 1,
    limit = 10,
    search = "",
    status = "",
    managerId = "",
    supervisorId = "",
    startDateFrom = "",
    startDateTo = "",
    sortBy = "createdAt",
    sortOrder = "desc",
    includeArchived = false,
  }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const where = {};

    // Archiving filter: by default exclude archived projects
    if (!includeArchived) {
      where.archivedAt = null;
    }

    // Search filter across projectName, projectCode, location
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { projectName: { contains: q, mode: "insensitive" } },
        { projectCode: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
      ];
    }

    // Status filter
    if (status && status.trim()) {
      where.status = status.trim();
    }

    // Manager filter
    if (managerId === "unassigned") {
      where.projectManagerId = null;
    } else if (managerId && managerId.trim()) {
      where.projectManagerId = managerId.trim();
    }

    // Supervisor filter
    if (supervisorId === "unassigned") {
      where.supervisorId = null;
    } else if (supervisorId && supervisorId.trim()) {
      where.supervisorId = supervisorId.trim();
    }

    // Date range filter
    if (startDateFrom || startDateTo) {
      where.startDate = {};
      if (startDateFrom) {
        where.startDate.gte = new Date(startDateFrom);
      }
      if (startDateTo) {
        where.startDate.lte = new Date(startDateTo);
      }
    }

    // Valid sort columns
    const allowedSortColumns = ["projectName", "projectCode", "startDate", "endDate", "budget", "status", "createdAt"];
    const sortField = allowedSortColumns.includes(sortBy) ? sortBy : "createdAt";
    const orderDirection = sortOrder.toLowerCase() === "asc" ? "asc" : "desc";

    const [projects, total, metrics] = await Promise.all([
      projectRepository.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: orderDirection },
      }),
      projectRepository.count({ where }),
      projectRepository.getMetrics(),
    ]);

    const formattedProjects = projects.map((project) => {
      const activeSiteAssignments = (project.staffAssignments || []).filter(
        (a) => a.role === "SITE_ENGINEER" && a.status === "ACTIVE"
      );
      const siteEngineers = activeSiteAssignments.map((a) => ({
        ...a.user,
        assignmentId: a.id,
        assignedAt: a.assignedAt,
        notes: a.notes,
      }));
      if (siteEngineers.length === 0 && project.siteEngineer) {
        siteEngineers.push(project.siteEngineer);
      }

      return {
        ...project,
        siteEngineers,
      };
    });

    return {
      projects: formattedProjects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      metrics,
    };
  },

  async getProjectMetrics() {
    return projectRepository.getMetrics();
  },

  async getProjectById(id) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new Error("Project not found");
    }

    // Extract active Site Engineers from staffAssignments
    const activeSiteAssignments = (project.staffAssignments || []).filter(
      (a) => a.role === "SITE_ENGINEER" && a.status === "ACTIVE"
    );

    const siteEngineers = activeSiteAssignments.map((a) => ({
      ...a.user,
      assignmentId: a.id,
      assignedAt: a.assignedAt,
      assignedBy: a.assignedBy,
      notes: a.notes,
    }));

    // Active primary PM assignment
    const activePmAssignment = (project.staffAssignments || []).find(
      (a) => a.role === "PROJECT_MANAGER" && a.status === "ACTIVE"
    );

    // Full assignment history
    const assignmentHistory = (project.staffAssignments || []).map((a) => ({
      id: a.id,
      role: a.role,
      status: a.status,
      isPrimary: a.isPrimary,
      assignedAt: a.assignedAt,
      unassignedAt: a.unassignedAt,
      notes: a.notes,
      user: a.user,
      assignedBy: a.assignedBy,
      unassignedBy: a.unassignedBy,
    }));

    return {
      ...project,
      projectManager: activePmAssignment?.user || project.projectManager,
      siteEngineers,
      assignmentHistory,
    };
  },

  async generateNextProjectCode() {
    const latestProjects = await prisma.project.findMany({
      take: 1,
      orderBy: { createdAt: "desc" },
      select: { projectCode: true },
    });

    const prefix = "BM-PRJ-";
    if (latestProjects.length === 0) {
      return `${prefix}0001`;
    }

    const lastCode = latestProjects[0].projectCode;
    const match = lastCode.match(/\d+$/);
    if (match) {
      const nextNum = parseInt(match[0], 10) + 1;
      return `${prefix}${nextNum.toString().padStart(4, "0")}`;
    }

    return `${prefix}${Date.now().toString().slice(-4)}`;
  },

  async createProject(data, actorId) {
    const code = (data.projectCode || "").trim().toUpperCase();
    const region = typeof data.region === "string" ? data.region.trim() : "";
    const city = typeof data.city === "string" ? data.city.trim() : "";
    const resolvedLocation =
      (typeof data.location === "string" ? data.location.trim() : "") ||
      [region, city].filter(Boolean).join(", ");

    // Check unique code
    const existing = await projectRepository.findByCode(code);
    if (existing) {
      throw new Error("Project code already exists");
    }

    // Validate Project Manager if assigned
    const pmId = data.projectManagerId && data.projectManagerId.trim() ? data.projectManagerId.trim() : null;
    let assignedPM = null;
    if (pmId) {
      assignedPM = await userRepository.findById(pmId);
      if (!assignedPM) {
        throw new Error("Project manager not found");
      }
      if (!assignedPM.isActive) {
        throw new Error("Selected project manager is not active");
      }
      if (assignedPM.role?.name !== "PROJECT_MANAGER") {
        throw new Error("Selected user is not a Project Manager");
      }
    }

    // Validate Site Supervisor if assigned
    const supId = data.supervisorId && data.supervisorId.trim() ? data.supervisorId.trim() : null;
    if (supId) {
      const supervisor = await userRepository.findById(supId);
      if (!supervisor) {
        throw new Error("Site supervisor not found");
      }
      if (!supervisor.isActive) {
        throw new Error("Selected site supervisor is not active");
      }
      if (!["SUPERVISOR", "SUPERVISER"].includes(supervisor.role?.name)) {
        throw new Error("Selected user is not a Site Supervisor");
      }
    }

    // Validate Site Engineers if assigned
    let siteEngineerIds = [];
    if (Array.isArray(data.siteEngineerIds)) {
      siteEngineerIds = data.siteEngineerIds.filter(Boolean);
    } else if (data.siteEngineerId) {
      siteEngineerIds = [data.siteEngineerId];
    }

    const validatedEngineers = [];
    for (const seId of siteEngineerIds) {
      const engineer = await userRepository.findById(seId);
      if (!engineer) {
        throw new Error(`Site Engineer with ID "${seId}" not found`);
      }
      if (!engineer.isActive) {
        throw new Error(`Site Engineer "${engineer.fullName}" is not active`);
      }
      if (engineer.role?.name !== "SITE_ENGINEER") {
        throw new Error(`User "${engineer.fullName}" is not a Site Engineer`);
      }
      validatedEngineers.push(engineer);
    }

    // Execute in transaction
    const primarySEId = validatedEngineers[0]?.id || null;

    const resolvedLocation =
      data.location?.trim() ||
      [data.city?.trim(), data.region?.trim()].filter(Boolean).join(", ") ||
      "Addis Ababa";

    const project = await prisma.project.create({
      data: {
        projectName: data.projectName.trim(),
        projectCode: code,
        description: data.description ? data.description.trim() : null,
        location: resolvedLocation,
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : null,
        budget: parseFloat(data.budget),
        currency: (data.currency || DEFAULT_CURRENCY).trim().toUpperCase(),
        status: data.status || "PLANNED",
        projectManagerId: pmId,
        supervisorId: supId,
        siteEngineerId: primarySEId,
        createdById: actorId,
      },
      include: {
        projectManager: {
          select: {
            id: true,
            fullName: true,
            email: true,
            employeeId: true,
            phone: true,
            profilePhotoUrl: true,
          },
        },
        supervisor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            profilePhotoUrl: true,
          },
        },
      },
    });

    // 1. Create PM Staff Assignment if assigned
    const projTypeVal = data.projectType ? data.projectType.trim() : null;
    const regionVal = data.region ? data.region.trim() : null;
    const cityVal = data.city ? data.city.trim() : null;
    if (projTypeVal !== null || regionVal !== null || cityVal !== null) {
      await prisma.$executeRawUnsafe(
        'UPDATE projects SET "projectType" = $1, region = $2, city = $3 WHERE id = $4',
        projTypeVal,
        regionVal,
        cityVal,
        project.id
      );
      project.projectType = projTypeVal;
      project.region = regionVal;
      project.city = cityVal;
    }

    if (pmId) {
      await prisma.projectStaffAssignment.create({
        data: {
          projectId: project.id,
          userId: pmId,
          role: "PROJECT_MANAGER",
          isPrimary: true,
          status: "ACTIVE",
          assignedById: actorId,
          notes: "Primary Project Manager assigned during project creation",
        },
      });
    }

    // 2. Create SE Staff Assignments
    for (const se of validatedEngineers) {
      await prisma.projectStaffAssignment.create({
        data: {
          projectId: project.id,
          userId: se.id,
          role: "SITE_ENGINEER",
          isPrimary: se.id === primarySEId,
          status: "ACTIVE",
          assignedById: actorId,
          notes: "Site Engineer assigned during project creation",
        },
      });
    }

    // 3. Audit log
    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: project.id,
        details: {
          projectName: project.projectName,
          projectCode: project.projectCode,
          location: project.location,
          ...(region ? { region } : {}),
          ...(city ? { city } : {}),
          budget: project.budget.toString(),
          currency: project.currency,
          status: project.status,
          projectManagerId: project.projectManagerId,
          supervisorId: project.supervisorId,
          siteEngineersCount: validatedEngineers.length,
        },
      },
    });

    // Send notifications after transaction commits
    if (pmId) {
      await notificationService.createNotification({
        recipientUserId: pmId,
        title: "New Project Assigned",
        message: `You have been assigned as the Project Manager for ${project.projectName} (${project.projectCode}).`,
        type: "PROJECT_ASSIGNMENT",
        category: "PROJECTS",
        link: "/project-manager/projects",
      });
    }

    if (supId) {
      await notificationService.createNotification({
        recipientUserId: supId,
        title: "New Project Assigned",
        message: `You have been assigned as the Site Supervisor for ${project.projectName} (${project.projectCode}).`,
        type: "PROJECT_ASSIGNMENT",
        category: "PROJECTS",
        link: "/supervisor/dashboard",
      });
    }

    for (const se of validatedEngineers) {
      await notificationService.createNotification({
        recipientUserId: se.id,
        title: "New Project Assigned",
        message: `You have been assigned as a Site Engineer for ${project.projectName} (${project.projectCode}).`,
        type: "PROJECT_ASSIGNMENT",
        category: "PROJECTS",
        link: "/site-engineer/projects",
      });
    }

    return {
      ...project,
      siteEngineers: validatedEngineers,
    };
  },

  async updateProject(id, data, actorId) {
    const current = await projectRepository.findById(id);
    if (!current) {
      throw new Error("Project not found");
    }

    const updateData = {};

    if (data.projectName !== undefined) {
      updateData.projectName = data.projectName.trim();
    }

    if (data.projectCode !== undefined) {
      const code = data.projectCode.trim().toUpperCase();
      if (code !== current.projectCode) {
        const existing = await projectRepository.findByCode(code);
        if (existing && existing.id !== id) {
          throw new Error("Project code already exists");
        }
      }
      updateData.projectCode = code;
    }

    if (data.description !== undefined) {
      updateData.description = data.description ? data.description.trim() : null;
    }

    const region = typeof data.region === "string" ? data.region.trim() : "";
    const city = typeof data.city === "string" ? data.city.trim() : "";
    if (region && city) {
      updateData.location = `${region}, ${city}`;
    } else if (data.location !== undefined) {
      updateData.location = data.location.trim();
    }

    if (data.startDate !== undefined) {
      updateData.startDate = new Date(data.startDate);
    }

    if (data.endDate !== undefined) {
      updateData.endDate = data.endDate ? new Date(data.endDate) : null;
    }

    if (data.budget !== undefined) {
      const budget = parseFloat(data.budget);
      if (isNaN(budget) || budget < 0) {
        throw new Error("Budget must be a non-negative number");
      }
      updateData.budget = budget;
    }

    if (data.currency !== undefined) {
      updateData.currency = data.currency.trim().toUpperCase();
    }

    if (data.status !== undefined) {
      updateData.status = data.status;
    }

    if (data.projectManagerId !== undefined) {
      const pmId = data.projectManagerId && data.projectManagerId.trim() ? data.projectManagerId.trim() : null;
      if (pmId) {
        const manager = await userRepository.findById(pmId);
        if (!manager) {
          throw new Error("Project manager not found");
        }
        if (!manager.isActive) {
          throw new Error("Selected project manager is not active");
        }
        if (manager.role?.name !== "PROJECT_MANAGER") {
          throw new Error("Selected user is not a Project Manager");
        }
      }
      updateData.projectManagerId = pmId;
    }

    if (data.supervisorId !== undefined) {
      const supId = data.supervisorId && data.supervisorId.trim() ? data.supervisorId.trim() : null;
      if (supId) {
        const supervisor = await userRepository.findById(supId);
        if (!supervisor) {
          throw new Error("Site supervisor not found");
        }
        if (!supervisor.isActive) {
          throw new Error("Selected site supervisor is not active");
        }
        if (!["SUPERVISOR", "SUPERVISER"].includes(supervisor.role?.name)) {
          throw new Error("Selected user is not a Site Supervisor");
        }
      }
      updateData.supervisorId = supId;
    }

    const updated = await projectRepository.update(id, updateData);

    if (data.projectType !== undefined || data.region !== undefined || data.city !== undefined) {
      const projTypeVal = data.projectType !== undefined ? (data.projectType ? data.projectType.trim() : null) : current.projectType ?? null;
      const regionVal = data.region !== undefined ? (data.region ? data.region.trim() : null) : current.region ?? null;
      const cityVal = data.city !== undefined ? (data.city ? data.city.trim() : null) : current.city ?? null;
      await prisma.$executeRawUnsafe(
        'UPDATE projects SET "projectType" = $1, region = $2, city = $3 WHERE id = $4',
        projTypeVal,
        regionVal,
        cityVal,
        id
      );
      updated.projectType = projTypeVal;
      updated.region = regionVal;
      updated.city = cityVal;
    }

    // Synchronize site engineers if provided
    if (data.siteEngineerIds !== undefined && Array.isArray(data.siteEngineerIds)) {
      await this.assignStaff(
        id,
        {
          projectManagerId: data.projectManagerId,
          siteEngineerIds: data.siteEngineerIds,
          notes: data.assignmentNotes,
        },
        actorId
      );
    }

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_UPDATED",
        entityType: "Project",
        entityId: id,
        details: { changes: updateData },
      },
    });

    return updated;
  },

  async assignManager(id, projectManagerId, actorId) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new Error("Project not found");
    }

    const pmId = projectManagerId && projectManagerId.trim() ? projectManagerId.trim() : null;
    if (pmId) {
      const manager = await userRepository.findById(pmId);
      if (!manager) {
        throw new Error("Project manager not found");
      }
      if (!manager.isActive) {
        throw new Error("Selected project manager is not active");
      }
      if (manager.role?.name !== "PROJECT_MANAGER") {
        throw new Error("Selected user is not a Project Manager");
      }
    }

    const previousManager = project.projectManager?.fullName || "Unassigned";

    const updated = await projectRepository.update(id, { projectManagerId: pmId });

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_MANAGER_ASSIGNED",
        entityType: "Project",
        entityId: id,
        details: {
          previousManager,
          newManagerId: pmId,
        },
      },
    });

    return updated;
  },

  async assignSupervisor(id, supervisorId, actorId) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new Error("Project not found");
    }

    const supId = supervisorId && supervisorId.trim() ? supervisorId.trim() : null;
    if (supId) {
      const supervisor = await userRepository.findById(supId);
      if (!supervisor) {
        throw new Error("Site supervisor not found");
      }
      if (!supervisor.isActive) {
        throw new Error("Selected site supervisor is not active");
      }
      if (!["SUPERVISOR", "SUPERVISER"].includes(supervisor.role?.name)) {
        throw new Error("Selected user is not a Site Supervisor");
      }
    }

    const previousSupervisor = project.supervisor?.fullName || "Unassigned";

    const updated = await projectRepository.update(id, { supervisorId: supId });

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_SUPERVISOR_ASSIGNED",
        entityType: "Project",
        entityId: id,
        details: {
          previousSupervisor,
          newSupervisorId: supId,
        },
      },
    });

    return updated;
  },

  async updateProjectStatus(id, newStatus, actorId) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new Error("Project not found");
    }

    // Validate transition
    const currentStatus = project.status;
    const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];
    if (allowed && !allowed.includes(newStatus) && currentStatus !== newStatus) {
      // Still allow GM override if required, but log warning
      console.warn(`Non-standard status transition from ${currentStatus} to ${newStatus}`);
    }

    const updated = await projectRepository.update(id, { status: newStatus });

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_STATUS_CHANGED",
        entityType: "Project",
        entityId: id,
        details: {
          previousStatus: currentStatus,
          newStatus,
        },
      },
    });

    return updated;
  },

  async archiveProject(id, actorId) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new Error("Project not found");
    }

    const updated = await projectRepository.archive(id);

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_ARCHIVED",
        entityType: "Project",
        entityId: id,
        details: {
          projectName: project.projectName,
          projectCode: project.projectCode,
        },
      },
    });

    return updated;
  },

  async deleteProject(id, actorId) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new Error("Project not found");
    }

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "PROJECT_DELETED",
        entityType: "Project",
        entityId: id,
        details: {
          projectName: project.projectName,
          projectCode: project.projectCode,
        },
      },
    });

    await projectRepository.delete(id);
    return { success: true };
  },

  /**
   * Assign or update project staff (Primary PM and multiple Site Engineers)
   * Enforces business rules in an isolated database transaction
   */
  async assignStaff(projectId, { projectManagerId, siteEngineerIds, notes }, actorId) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new Error("Project not found");
    }

    const notificationsToSend = [];

    
      // 1. Handle Project Manager assignment
      if (projectManagerId !== undefined) {
        const pmId = projectManagerId && projectManagerId.trim() ? projectManagerId.trim() : null;

        // Current active PM assignment
        const currentActivePmAssignment = await prisma.projectStaffAssignment.findFirst({
          where: {
            projectId,
            role: "PROJECT_MANAGER",
            status: "ACTIVE",
          },
        });

        if (pmId) {
          // Validate PM
          const newPm = await prisma.user.findUnique({
            where: { id: pmId },
            include: { role: true },
          });

          if (!newPm) throw new Error("Selected Project Manager not found");
          if (!newPm.isActive) throw new Error(`Project Manager "${newPm.fullName}" is not active`);
          if (newPm.role?.name !== "PROJECT_MANAGER") {
            throw new Error(`User "${newPm.fullName}" is not a Project Manager`);
          }

          // If different from current PM
          if (currentActivePmAssignment?.userId !== pmId) {
            // Unassign previous PM if any
            if (currentActivePmAssignment) {
              await prisma.projectStaffAssignment.update({
                where: { id: currentActivePmAssignment.id },
                data: {
                  status: "REMOVED",
                  unassignedAt: new Date(),
                  unassignedById: actorId,
                },
              });

              notificationsToSend.push({
                recipientUserId: currentActivePmAssignment.userId,
                title: "Project Assignment Update",
                message: `You have been relieved as Project Manager from project ${project.projectName} (${project.projectCode}).`,
                type: "PROJECT_ASSIGNMENT",
                category: "PROJECTS",
                link: "/project-manager/projects",
              });
            }

            // Create new PM assignment
            await prisma.projectStaffAssignment.create({
              data: {
                projectId,
                userId: pmId,
                role: "PROJECT_MANAGER",
                isPrimary: true,
                status: "ACTIVE",
                assignedById: actorId,
                notes: notes || "Assigned as Primary Project Manager",
              },
            });

            // Update project record
            await prisma.project.update({
              where: { id: projectId },
              data: { projectManagerId: pmId },
            });

            notificationsToSend.push({
              recipientUserId: pmId,
              title: "Project Assignment",
              message: `You have been assigned as the Project Manager for ${project.projectName} (${project.projectCode}).`,
              type: "PROJECT_ASSIGNMENT",
              category: "PROJECTS",
              link: "/project-manager/projects",
            });
          }
        } else if (currentActivePmAssignment) {
          // Unassign without replacement
          await prisma.projectStaffAssignment.update({
            where: { id: currentActivePmAssignment.id },
            data: {
              status: "REMOVED",
              unassignedAt: new Date(),
              unassignedById: actorId,
            },
          });

          await prisma.project.update({
            where: { id: projectId },
            data: { projectManagerId: null },
          });

          notificationsToSend.push({
            recipientUserId: currentActivePmAssignment.userId,
            title: "Project Assignment Update",
            message: `Your assignment as Project Manager for ${project.projectName} has been removed.`,
            type: "PROJECT_ASSIGNMENT",
            category: "PROJECTS",
            link: "/project-manager/projects",
          });
        }
      }

      // 2. Handle Site Engineers assignments
      if (siteEngineerIds !== undefined && Array.isArray(siteEngineerIds)) {
        const targetSeIds = siteEngineerIds.filter(Boolean);

        // Validate all target SEs
        for (const seId of targetSeIds) {
          const se = await prisma.user.findUnique({
            where: { id: seId },
            include: { role: true },
          });
          if (!se) throw new Error(`Site Engineer with ID "${seId}" not found`);
          if (!se.isActive) throw new Error(`Site Engineer "${se.fullName}" is not active`);
          if (se.role?.name !== "SITE_ENGINEER") {
            throw new Error(`User "${se.fullName}" is not a Site Engineer`);
          }
        }

        // Current active SE assignments
        const currentActiveSeAssignments = await prisma.projectStaffAssignment.findMany({
          where: {
            projectId,
            role: "SITE_ENGINEER",
            status: "ACTIVE",
          },
        });

        const currentActiveSeUserIds = currentActiveSeAssignments.map((a) => a.userId);

        // SEs to remove
        const assignmentsToRemove = currentActiveSeAssignments.filter(
          (a) => !targetSeIds.includes(a.userId)
        );

        for (const a of assignmentsToRemove) {
          await prisma.projectStaffAssignment.update({
            where: { id: a.id },
            data: {
              status: "REMOVED",
              unassignedAt: new Date(),
              unassignedById: actorId,
            },
          });

          notificationsToSend.push({
            recipientUserId: a.userId,
            title: "Project Assignment Update",
            message: `Your assignment as Site Engineer for ${project.projectName} (${project.projectCode}) has concluded.`,
            type: "PROJECT_ASSIGNMENT",
            category: "PROJECTS",
            link: "/site-engineer/projects",
          });
        }

        // SEs to add
        const seIdsToAdd = targetSeIds.filter((id) => !currentActiveSeUserIds.includes(id));

        for (const seId of seIdsToAdd) {
          await prisma.projectStaffAssignment.create({
            data: {
              projectId,
              userId: seId,
              role: "SITE_ENGINEER",
              isPrimary: targetSeIds[0] === seId,
              status: "ACTIVE",
              assignedById: actorId,
              notes: notes || "Assigned as Site Engineer",
            },
          });

          notificationsToSend.push({
            recipientUserId: seId,
            title: "Project Assignment",
            message: `You have been assigned as Site Engineer for ${project.projectName} (${project.projectCode}).`,
            type: "PROJECT_ASSIGNMENT",
            category: "PROJECTS",
            link: "/site-engineer/projects",
          });
        }

        // Update project.siteEngineerId for backwards compatibility
        await prisma.project.update({
          where: { id: projectId },
          data: { siteEngineerId: targetSeIds[0] || null },
        });
      }

      // Record audit log
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "PROJECT_STAFF_ASSIGNED",
          entityType: "Project",
          entityId: projectId,
          details: {
            projectManagerId,
            siteEngineerIds,
            notes,
          },
        },
      });
    // Send all notifications
    for (const notif of notificationsToSend) {
      await notificationService.createNotification(notif);
    }

    return this.getProjectById(projectId);
  },

  /**
   * Remove a single staff assignment
   */
  async removeStaffAssignment(projectId, assignmentId, actorId) {
    const assignment = await prisma.projectStaffAssignment.findFirst({
      where: { id: assignmentId, projectId },
      include: { project: true, user: true },
    });

    if (!assignment) {
      throw new Error("Staff assignment not found");
    }

    await prisma.projectStaffAssignment.update({
      where: { id: assignmentId },
      data: {
        status: "REMOVED",
        unassignedAt: new Date(),
        unassignedById: actorId,
      },
    });

    if (assignment.role === "PROJECT_MANAGER" && assignment.status === "ACTIVE") {
      await prisma.project.update({
        where: { id: projectId },
        data: { projectManagerId: null },
      });
    }

    if (assignment.role === "SITE_ENGINEER" && assignment.project.siteEngineerId === assignment.userId) {
      const nextActive = await prisma.projectStaffAssignment.findFirst({
        where: { projectId, role: "SITE_ENGINEER", status: "ACTIVE", id: { not: assignmentId } },
      });
      await prisma.project.update({
        where: { id: projectId },
        data: { siteEngineerId: nextActive?.userId || null },
      });
    }

    await notificationService.createNotification({
      recipientUserId: assignment.userId,
      title: "Project Assignment Removed",
      message: `Your assignment as ${assignment.role === "PROJECT_MANAGER" ? "Project Manager" : "Site Engineer"} on ${assignment.project.projectName} has been removed.`,
      type: "PROJECT_ASSIGNMENT",
      category: "PROJECTS",
      link: assignment.role === "PROJECT_MANAGER" ? "/project-manager/projects" : "/site-engineer/projects",
    });

    return { success: true, message: "Staff assignment removed successfully" };
  },

  /**
   * Get all assignments for a project
   */
  async getProjectAssignments(projectId) {
    const project = await this.getProjectById(projectId);
    return {
      projectManager: project.projectManager,
      siteEngineers: project.siteEngineers,
      assignmentHistory: project.assignmentHistory,
    };
  },

  /**
   * Get staff requests for GM or PM
   */
  async getStaffRequests(projectId = null) {
    const where = projectId ? { projectId } : {};
    return prisma.staffRequest.findMany({
      where,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        requestedBy: { select: { id: true, fullName: true, email: true, employeeId: true } },
        reviewedBy: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * GM reviews staff request (Approve / Reject)
   */
  async reviewStaffRequest(requestId, { status, reviewNotes }, actorId) {
    const request = await prisma.staffRequest.findUnique({
      where: { id: requestId },
      include: { project: true, requestedBy: true },
    });
    if (!request) {
      throw new Error("Staff request not found");
    }

    const updated = await prisma.staffRequest.update({
      where: { id: requestId },
      data: {
        status,
        reviewNotes: reviewNotes || null,
        reviewedById: actorId,
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        requestedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true, email: true } },
      },
    });

    await notificationService.createNotification({
      recipientUserId: request.requestedById,
      title: `Staff Request ${status === "APPROVED" ? "Approved" : "Rejected"}`,
      message: `Your request for ${request.numberOfEngineers} Site Engineer(s) on "${request.project.projectName}" was ${status.toLowerCase()}.${reviewNotes ? ` Note: ${reviewNotes}` : ""}`,
      type: "STAFF_REQUEST",
      category: "PROJECTS",
      link: "/project-manager/projects",
    });

    return updated;
  },
};

export default projectService;
