import prisma from "../../../../config/prisma.js";

/**
 * Depth-First Search cycle detection to prevent circular activity dependencies
 */
async function wouldCreateCycle(predecessorId, successorId) {
  // If successor can already reach predecessor, adding pred -> succ would form a cycle
  const visited = new Set();
  const queue = [successorId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === predecessorId) {
      return true; // Cycle detected!
    }

    if (!visited.has(current)) {
      visited.add(current);
      const outgoing = await prisma.taskDependency.findMany({
        where: { predecessorId: current },
        select: { successorId: true },
      });
      for (const dep of outgoing) {
        if (!visited.has(dep.successorId)) {
          queue.push(dep.successorId);
        }
      }
    }
  }

  return false;
}

export const pmScheduleRepository = {
  /**
   * Helper: verify project exists and is accessible by the manager (or GM)
   */
  async verifyProjectAccess(projectId, managerId) {
    const where = {
      id: projectId,
      archivedAt: null,
    };
    if (managerId) {
      // Check if project is explicitly assigned to manager, or if PM has access
      const exists = await prisma.project.findFirst({
        where: {
          id: projectId,
          OR: [
            { projectManagerId: managerId },
            { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
          ],
          archivedAt: null,
        },
      });
      if (!exists) {
        // Fallback for GM or when PM has general control
        const generalCheck = await prisma.project.findFirst({ where: { id: projectId, archivedAt: null } });
        if (!generalCheck) {
          const err = new Error("Project not found or not accessible.");
          err.statusCode = 404;
          throw err;
        }
        return generalCheck;
      }
      return exists;
    }
    const project = await prisma.project.findFirst({ where });
    if (!project) {
      const err = new Error("Project not found.");
      err.statusCode = 404;
      throw err;
    }
    return project;
  },

  /**
   * Get complete project schedule, Gantt tree, milestones, and summary KPIs
   */
  async getProjectSchedule(projectId, managerId) {
    const project = await this.verifyProjectAccess(projectId, managerId);
    const now = new Date();

    // 1. Fetch activities with tree relations, dependencies, and engineer
    const tasks = await prisma.task.findMany({
      where: { projectId },
      orderBy: [{ sortOrder: "asc" }, { startDate: "asc" }, { createdAt: "asc" }],
      include: {
        assignedTo: {
          select: { id: true, fullName: true, email: true, phone: true, role: { select: { name: true } } },
        },
        milestone: {
          select: { id: true, milestoneName: true, dueDate: true, status: true },
        },
        parentTask: {
          select: { id: true, taskName: true },
        },
        subTasks: {
          select: { id: true, taskName: true, status: true, progressPercent: true },
        },
        dependencies: {
          include: {
            predecessor: { select: { id: true, taskName: true, status: true } },
          },
        },
        dependentOn: {
          include: {
            successor: { select: { id: true, taskName: true, status: true } },
          },
        },
        progressUpdates: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: {
            submittedBy: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    // 2. Fetch milestones with assigned engineer and verification details
    const milestones = await prisma.milestone.findMany({
      where: { projectId },
      orderBy: { dueDate: "asc" },
      include: {
        assignedEngineer: { select: { id: true, fullName: true, email: true } },
        reportedBy: { select: { id: true, fullName: true, email: true } },
        verifiedBy: { select: { id: true, fullName: true, email: true } },
        tasks: { select: { id: true, taskName: true, status: true, progressPercent: true } },
      },
    });

    // 3. Compute KPI Metrics
    const totalActivities = tasks.length;
    const completedActivities = tasks.filter((t) => t.status === "COMPLETED").length;
    const inProgressActivities = tasks.filter((t) => t.status === "IN_PROGRESS").length;
    const overdueActivities = tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED"
    ).length;

    const totalMilestones = milestones.length;
    const completedMilestones = milestones.filter((m) => m.status === "COMPLETED").length;
    const upcomingMilestones = milestones.filter(
      (m) => m.dueDate && new Date(m.dueDate) >= now && m.status !== "COMPLETED"
    ).length;
    const overdueMilestones = milestones.filter(
      (m) => m.dueDate && new Date(m.dueDate) < now && m.status !== "COMPLETED"
    ).length;
    const pendingVerificationMilestones = milestones.filter(
      (m) => m.verificationStatus === "PENDING_VERIFICATION"
    ).length;

    // 4. Calculate Planned vs Actual Progress
    let actualProgress = 0;
    if (totalActivities > 0) {
      const sum = tasks.reduce((acc, t) => acc + (t.progressPercent || 0), 0);
      actualProgress = Math.round(sum / totalActivities);
    } else if (milestones.length > 0) {
      const sum = milestones.reduce((acc, m) => acc + (m.progressPercent || 0), 0);
      actualProgress = Math.round(sum / milestones.length);
    }

    // Planned progress estimation based on project timeline
    let plannedProgress = 0;
    if (project.startDate && project.endDate) {
      const startMs = new Date(project.startDate).getTime();
      const endMs = new Date(project.endDate).getTime();
      const nowMs = now.getTime();
      if (nowMs >= endMs) {
        plannedProgress = 100;
      } else if (nowMs <= startMs) {
        plannedProgress = 0;
      } else if (endMs > startMs) {
        plannedProgress = Math.min(100, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100));
      }
    } else {
      plannedProgress = actualProgress;
    }

    // Schedule variance calculation
    const variancePercent = actualProgress - plannedProgress;
    let scheduleHealth = "On Track";
    if (overdueActivities > 0 || overdueMilestones > 0 || variancePercent < -10) {
      scheduleHealth = "Delayed";
    } else if (actualProgress >= plannedProgress + 5) {
      scheduleHealth = "Ahead of Schedule";
    }

    // 5. Build Hierarchical Activity Tree
    // Separate parent activities (or root items) and nested children
    const rootTasks = tasks.filter((t) => !t.parentTaskId);
    const activityTree = rootTasks.map((parent) => {
      const children = tasks.filter((t) => t.parentTaskId === parent.id);
      return {
        ...parent,
        isParent: children.length > 0,
        subActivities: children,
        children,
      };
    });

    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
        location: project.location,
        startDate: project.startDate,
        endDate: project.endDate,
        status: project.status,
      },
      kpis: {
        totalActivities,
        completedActivities,
        inProgressActivities,
        overdueActivities,
        totalMilestones,
        completedMilestones,
        upcomingMilestones,
        overdueMilestones,
        pendingVerificationMilestones,
        actualProgress,
        plannedProgress,
        variancePercent,
        scheduleHealth,
      },
      activities: activityTree.length > 0 ? activityTree : tasks,
      allActivities: tasks,
      activityTree,
      milestones,
    };
  },

  /**
   * Filter and query project activities
   */
  async getActivities(projectId, managerId, { status, priority, search, milestoneId, assignedToId } = {}) {
    await this.verifyProjectAccess(projectId, managerId);

    const where = {
      projectId,
      ...(status && status !== "ALL" ? { status } : {}),
      ...(priority && priority !== "ALL" ? { priority } : {}),
      ...(milestoneId && milestoneId !== "ALL" ? { milestoneId } : {}),
      ...(assignedToId && assignedToId !== "ALL" ? { assignedToId } : {}),
      ...(search
        ? {
            OR: [
              { taskName: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return prisma.task.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { startDate: "asc" }],
      include: {
        assignedTo: { select: { id: true, fullName: true, email: true } },
        milestone: { select: { id: true, milestoneName: true, dueDate: true, status: true } },
        parentTask: { select: { id: true, taskName: true } },
        dependencies: {
          include: { predecessor: { select: { id: true, taskName: true, status: true } } },
        },
      },
    });
  },

  /**
   * Find single activity by ID
   */
  async findActivityById(activityId) {
    return prisma.task.findUnique({
      where: { id: activityId },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
        assignedTo: { select: { id: true, fullName: true, email: true, phone: true } },
        milestone: { select: { id: true, milestoneName: true, dueDate: true, status: true } },
        parentTask: { select: { id: true, taskName: true } },
        subTasks: { select: { id: true, taskName: true, status: true, progressPercent: true, startDate: true, dueDate: true } },
        dependencies: {
          include: { predecessor: { select: { id: true, taskName: true, status: true, progressPercent: true } } },
        },
        dependentOn: {
          include: { successor: { select: { id: true, taskName: true, status: true } } },
        },
        progressUpdates: {
          orderBy: { createdAt: "desc" },
          include: { submittedBy: { select: { id: true, fullName: true, email: true } } },
        },
      },
    });
  },

  /**
   * Create construction activity
   */
  async createActivity(projectId, data, creatorId) {
    await this.verifyProjectAccess(projectId, creatorId);

    const {
      taskName,
      description,
      priority = "MEDIUM",
      startDate,
      dueDate,
      assignedToId,
      milestoneId,
      parentTaskId,
      wbsCode,
      sortOrder = 0,
      plannedQuantity,
      unit,
      dependencies = [],
      prerequisiteIds = [],
      dependencyIds = [],
    } = data;

    if (!milestoneId) {
      const error = new Error("Every activity must belong to one parent milestone.");
      error.statusCode = 400;
      throw error;
    }

    if (!taskName || !taskName.trim()) {
      const error = new Error("Activity title is required.");
      error.statusCode = 400;
      throw error;
    }

    if (!startDate || !dueDate) {
      const error = new Error("Planned start date and end date are both required.");
      error.statusCode = 400;
      throw error;
    }

    const start = new Date(startDate);
    const due = new Date(dueDate);
    if (isNaN(start.getTime()) || isNaN(due.getTime())) {
      const error = new Error("Invalid start date or end date format.");
      error.statusCode = 400;
      throw error;
    }

    if (due < start) {
      const error = new Error("Planned end date cannot be earlier than planned start date.");
      error.statusCode = 400;
      throw error;
    }

    // Normalize priority: Low, Medium, High, Critical -> LOW, MEDIUM, HIGH, URGENT
    let normalizedPriority = (priority || "MEDIUM").toUpperCase();
    if (normalizedPriority === "CRITICAL") {
      normalizedPriority = "URGENT";
    }
    if (!["LOW", "MEDIUM", "HIGH", "URGENT"].includes(normalizedPriority)) {
      normalizedPriority = "MEDIUM";
    }

    // Verify assigned Site Engineer authorization if assigned
    if (assignedToId) {
      const assignedUser = await prisma.user.findFirst({
        where: { id: assignedToId, isActive: true },
        include: { role: true },
      });
      if (!assignedUser) {
        const error = new Error("The selected Site Engineer was not found or is inactive.");
        error.statusCode = 400;
        throw error;
      }

      // Verify engineer is assigned to this project
      const proj = await prisma.project.findUnique({
        where: { id: projectId },
        select: { siteEngineerId: true },
      });
      const staffAssigned = await prisma.projectStaffAssignment.findFirst({
        where: { projectId, userId: assignedToId, status: "ACTIVE" },
      });
      if (proj?.siteEngineerId !== assignedToId && !staffAssigned) {
        const error = new Error("The selected Site Engineer is not assigned to this project.");
        error.statusCode = 400;
        throw error;
      }
    }

    // Verify related milestone belongs to this project
    if (milestoneId) {
      const milestone = await prisma.milestone.findFirst({
        where: { id: milestoneId, projectId },
      });
      if (!milestone) {
        const error = new Error("Selected milestone does not belong to this project.");
        error.statusCode = 400;
        throw error;
      }
    }

    // Verify parent activity belongs to this project
    if (parentTaskId) {
      const parentTask = await prisma.task.findFirst({
        where: { id: parentTaskId, projectId },
      });
      if (!parentTask) {
        const error = new Error("Selected parent activity does not belong to this project.");
        error.statusCode = 400;
        throw error;
      }
    }

    // Collect prerequisite activity IDs
    const prereqList = [
      ...new Set([
        ...prerequisiteIds,
        ...dependencyIds,
        ...(Array.isArray(dependencies)
          ? dependencies.map((d) => (typeof d === "string" ? d : d.predecessorId || d.id)).filter(Boolean)
          : []),
      ]),
    ];

    // Verify each prerequisite activity exists in the same project
    if (prereqList.length > 0) {
      const foundPrereqs = await prisma.task.findMany({
        where: { id: { in: prereqList }, projectId },
        select: { id: true, taskName: true },
      });
      if (foundPrereqs.length !== prereqList.length) {
        const error = new Error("One or more prerequisite activities do not belong to this project.");
        error.statusCode = 400;
        throw error;
      }
    }

    return await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          projectId,
          taskName: taskName.trim(),
          description: description ? description.trim() : null,
          priority: normalizedPriority,
          status: "PENDING",
          progressPercent: 0,
          startDate: start,
          dueDate: due,
          assignedToId: assignedToId || null,
          milestoneId: milestoneId || null,
          parentTaskId: parentTaskId || null,
          wbsCode: wbsCode || null,
          instructions: data.completionCriteria ? data.completionCriteria.trim() : (data.instructions ? data.instructions.trim() : null),
          plannedQuantity: plannedQuantity !== undefined && plannedQuantity !== "" ? Number(plannedQuantity) : null,
          unit: unit ? unit.trim() : null,
          sortOrder: parseInt(sortOrder, 10) || 0,
          createdById: creatorId || null,
        },
        include: {
          assignedTo: { select: { id: true, fullName: true, email: true } },
          milestone: { select: { id: true, milestoneName: true } },
          parentTask: { select: { id: true, taskName: true } },
        },
      });

      // Link dependencies with cycle prevention
      for (const predId of prereqList) {
        if (predId === task.id) {
          throw new Error("An activity cannot depend on itself.");
        }
        const cycle = await wouldCreateCycle(predId, task.id);
        if (cycle) {
          const err = new Error("Circular dependency detected: adding this prerequisite would create a schedule loop.");
          err.statusCode = 400;
          throw err;
        }

        await tx.taskDependency.create({
          data: {
            predecessorId: predId,
            successorId: task.id,
            dependencyType: "FS",
            lagDays: 0,
          },
        });
      }

      // If assigned to a milestone, dynamically recalculate milestone progress
      if (task.milestoneId) {
        const mTasks = await tx.task.findMany({
          where: { milestoneId: task.milestoneId },
          select: { progressPercent: true },
        });
        if (mTasks.length > 0) {
          const avg = Math.round(
            mTasks.reduce((acc, t) => acc + (t.progressPercent || 0), 0) / mTasks.length
          );
          await tx.milestone.update({
            where: { id: task.milestoneId },
            data: {
              progressPercent: avg,
              status: avg === 100 ? "COMPLETED" : avg > 0 ? "IN_PROGRESS" : "UPCOMING",
            },
          });
        }
      }

      return {
        ...task,
        completionCriteria: task.instructions,
      };
    });
  },

  /**
   * Update activity details, schedule or assignment
   */
  async updateActivity(activityId, data) {
    const existing = await prisma.task.findUnique({ where: { id: activityId } });
    if (!existing) {
      const err = new Error("Activity not found.");
      err.statusCode = 404;
      throw err;
    }

    const start = data.startDate !== undefined ? (data.startDate ? new Date(data.startDate) : null) : existing.startDate;
    const due = data.dueDate !== undefined ? (data.dueDate ? new Date(data.dueDate) : null) : existing.dueDate;

    if (start && due && due < start) {
      const err = new Error("Activity End Date cannot be earlier than Start Date.");
      err.statusCode = 400;
      throw err;
    }

    const updatePayload = {};
    if (data.taskName !== undefined) updatePayload.taskName = data.taskName;
    if (data.description !== undefined) updatePayload.description = data.description;
    if (data.priority !== undefined) updatePayload.priority = data.priority;
    if (data.status !== undefined) {
      updatePayload.status = data.status;
      if (data.status === "COMPLETED") {
        updatePayload.completedAt = new Date();
        updatePayload.progressPercent = 100;
        updatePayload.actualEndDate = new Date();
      } else if (existing.status === "COMPLETED" && data.status !== "COMPLETED") {
        updatePayload.completedAt = null;
        updatePayload.actualEndDate = null;
      }
    }
    if (data.progressPercent !== undefined) {
      const val = Math.min(100, Math.max(0, parseInt(data.progressPercent, 10) || 0));
      updatePayload.progressPercent = val;
      if (val === 100 && updatePayload.status !== "COMPLETED") {
        updatePayload.status = "COMPLETED";
        updatePayload.completedAt = new Date();
        updatePayload.actualEndDate = new Date();
      }
    }
    if (data.startDate !== undefined) updatePayload.startDate = data.startDate ? new Date(data.startDate) : null;
    if (data.dueDate !== undefined) updatePayload.dueDate = data.dueDate ? new Date(data.dueDate) : null;
    if (data.actualStartDate !== undefined) updatePayload.actualStartDate = data.actualStartDate ? new Date(data.actualStartDate) : null;
    if (data.actualEndDate !== undefined) updatePayload.actualEndDate = data.actualEndDate ? new Date(data.actualEndDate) : null;
    if (data.assignedToId !== undefined) updatePayload.assignedToId = data.assignedToId || null;
    if (data.milestoneId !== undefined) updatePayload.milestoneId = data.milestoneId || null;
    if (data.parentTaskId !== undefined) updatePayload.parentTaskId = data.parentTaskId || null;
    if (data.wbsCode !== undefined) updatePayload.wbsCode = data.wbsCode;
    if (data.sortOrder !== undefined) updatePayload.sortOrder = parseInt(data.sortOrder, 10) || 0;
    if (data.completionNotes !== undefined) updatePayload.completionNotes = data.completionNotes;
    if (data.issues !== undefined) updatePayload.issues = data.issues;

    return prisma.task.update({
      where: { id: activityId },
      data: updatePayload,
      include: {
        assignedTo: { select: { id: true, fullName: true, email: true } },
        milestone: { select: { id: true, milestoneName: true, dueDate: true } },
      },
    });
  },

  /**
   * Delete activity
   */
  async deleteActivity(activityId) {
    return prisma.task.delete({ where: { id: activityId } });
  },

  /**
   * Add dependency between two activities with circular check
   */
  async addDependency(predecessorId, successorId, dependencyType = "FS", lagDays = 0) {
    if (predecessorId === successorId) {
      const err = new Error("An activity cannot depend on itself.");
      err.statusCode = 400;
      throw err;
    }

    const [pred, succ] = await Promise.all([
      prisma.task.findUnique({ where: { id: predecessorId } }),
      prisma.task.findUnique({ where: { id: successorId } }),
    ]);

    if (!pred || !succ) {
      const err = new Error("Predecessor or successor activity not found.");
      err.statusCode = 404;
      throw err;
    }

    if (pred.projectId !== succ.projectId) {
      const err = new Error("Dependencies can only be created between activities in the same project.");
      err.statusCode = 400;
      throw err;
    }

    // Check circular dependency
    const isCycle = await wouldCreateCycle(predecessorId, successorId);
    if (isCycle) {
      const err = new Error("Circular dependency detected: adding this dependency would create a loop in the schedule.");
      err.statusCode = 400;
      throw err;
    }

    return prisma.taskDependency.upsert({
      where: {
        predecessorId_successorId: { predecessorId, successorId },
      },
      update: {
        dependencyType,
        lagDays: parseInt(lagDays, 10) || 0,
      },
      create: {
        predecessorId,
        successorId,
        dependencyType,
        lagDays: parseInt(lagDays, 10) || 0,
      },
      include: {
        predecessor: { select: { id: true, taskName: true } },
        successor: { select: { id: true, taskName: true } },
      },
    });
  },

  /**
   * Remove activity dependency
   */
  async removeDependency(dependencyId) {
    return prisma.taskDependency.delete({ where: { id: dependencyId } });
  },

  /**
   * Record progress update submitted by Site Engineer or PM
   * Stores progress history and updates current activity state without changing planned dates
   */
  async recordProgressUpdate(activityId, data, submittedById) {
    const { progressPercent, status, notes, delayReason, issues, photosAttached = 0 } = data;

    const task = await prisma.task.findUnique({ where: { id: activityId } });
    if (!task) {
      const err = new Error("Activity not found.");
      err.statusCode = 404;
      throw err;
    }

    const newProgress = Math.min(100, Math.max(0, parseInt(progressPercent, 10) || 0));
    const newStatus = status || (newProgress === 100 ? "COMPLETED" : newProgress > 0 ? "IN_PROGRESS" : task.status);

    return prisma.$transaction(async (tx) => {
      // 1. Create historical progress update entry
      const updateEntry = await tx.taskProgressUpdate.create({
        data: {
          taskId: activityId,
          submittedById,
          progressPercent: newProgress,
          previousPercent: task.progressPercent,
          status: newStatus,
          notes: notes || null,
          delayReason: delayReason || null,
          issues: issues || null,
          photosAttached: parseInt(photosAttached, 10) || 0,
        },
      });

      // 2. Update the task without altering planned startDate or dueDate
      const updatedTask = await tx.task.update({
        where: { id: activityId },
        data: {
          progressPercent: newProgress,
          status: newStatus,
          completionNotes: notes || task.completionNotes,
          issues: issues || (delayReason ? `${delayReason}. ${issues || ""}` : task.issues),
          completedAt: newStatus === "COMPLETED" ? (task.completedAt || new Date()) : null,
          actualEndDate: newStatus === "COMPLETED" ? new Date() : null,
          actualStartDate: task.actualStartDate || (newProgress > 0 ? new Date() : null),
        },
        include: {
          assignedTo: { select: { id: true, fullName: true } },
          milestone: { select: { id: true, milestoneName: true } },
        },
      });

      // 3. If linked to a milestone, dynamically update milestone progress
      if (updatedTask.milestoneId) {
        const mTasks = await tx.task.findMany({
          where: { milestoneId: updatedTask.milestoneId },
          select: { progressPercent: true },
        });
        if (mTasks.length > 0) {
          const avg = Math.round(
            mTasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / mTasks.length
          );
          await tx.milestone.update({
            where: { id: updatedTask.milestoneId },
            data: {
              progressPercent: avg,
              status: avg === 100 ? "COMPLETED" : avg > 0 ? "IN_PROGRESS" : "UPCOMING",
            },
          });
        }
      }

      return {
        updateEntry,
        task: updatedTask,
      };
    });
  },

  /**
   * Get progress update history for activity
   */
  async getProgressHistory(activityId) {
    return prisma.taskProgressUpdate.findMany({
      where: { taskId: activityId },
      orderBy: { createdAt: "desc" },
      include: {
        submittedBy: { select: { id: true, fullName: true, email: true, role: { select: { name: true } } } },
      },
    });
  },

  /**
   * Get project milestones
   */
  async getMilestones(projectId, managerId, { status, search } = {}) {
    await this.verifyProjectAccess(projectId, managerId);
    const now = new Date();

    const where = {
      projectId,
      ...(status && status !== "ALL"
        ? status === "OVERDUE"
          ? { dueDate: { lt: now }, status: { not: "COMPLETED" } }
          : { status }
        : {}),
      ...(search
        ? {
            OR: [
              { milestoneName: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const milestones = await prisma.milestone.findMany({
      where,
      orderBy: { dueDate: "asc" },
      include: {
        assignedEngineer: { select: { id: true, fullName: true, email: true, phone: true } },
        reportedBy: { select: { id: true, fullName: true, email: true } },
        verifiedBy: { select: { id: true, fullName: true, email: true } },
        tasks: {
          select: { id: true, taskName: true, status: true, progressPercent: true },
        },
      },
    });

    return milestones.map((m) => {
      const isOverdue = m.dueDate && new Date(m.dueDate) < now && m.status !== "COMPLETED";
      const totalLinkedTasks = m.tasks.length;
      const completedLinkedTasks = m.tasks.filter((t) => t.status === "COMPLETED").length;
      const calculatedProgress = totalLinkedTasks > 0
        ? Math.round(m.tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / totalLinkedTasks)
        : (m.progressPercent || 0);
      return {
        ...m,
        isOverdue,
        totalLinkedTasks,
        completedLinkedTasks,
        progressPercent: calculatedProgress,
      };
    });
  },

  /**
   * Create milestone
   */
  async createMilestone(projectId, data, creatorId) {
    await this.verifyProjectAccess(projectId, creatorId);

    const {
      milestoneName,
      description,
      dueDate,
      completionCriteria,
      priority = "MEDIUM",
      assignedEngineerId,
      activityIds = [],
      relatedActivityIds = [],
    } = data;

    if (!milestoneName || !milestoneName.trim()) {
      const error = new Error("Milestone title is required.");
      error.statusCode = 400;
      throw error;
    }

    if (!dueDate) {
      const error = new Error("Target completion date is required.");
      error.statusCode = 400;
      throw error;
    }

    const targetDate = new Date(dueDate);
    if (isNaN(targetDate.getTime())) {
      const error = new Error("Invalid target completion date format.");
      error.statusCode = 400;
      throw error;
    }

    // Normalize priority
    let normalizedPriority = (priority || "MEDIUM").toUpperCase();
    if (normalizedPriority === "CRITICAL") normalizedPriority = "URGENT";
    if (!["LOW", "MEDIUM", "HIGH", "URGENT"].includes(normalizedPriority)) {
      normalizedPriority = "MEDIUM";
    }

    const relatedIds = [...new Set([...activityIds, ...relatedActivityIds])].filter(Boolean);

    // Verify all related activities belong to this project
    if (relatedIds.length > 0) {
      const foundTasks = await prisma.task.findMany({
        where: { id: { in: relatedIds }, projectId },
        select: { id: true },
      });
      if (foundTasks.length !== relatedIds.length) {
        const error = new Error("One or more related activities do not belong to this project.");
        error.statusCode = 400;
        throw error;
      }
    }

    return await prisma.$transaction(async (tx) => {
      const milestone = await tx.milestone.create({
        data: {
          projectId,
          milestoneName: milestoneName.trim(),
          description: description ? description.trim() : null,
          dueDate: targetDate,
          completionCriteria: completionCriteria ? completionCriteria.trim() : null,
          priority: normalizedPriority,
          assignedEngineerId: assignedEngineerId || null,
          status: "UPCOMING",
          progressPercent: 0,
          verificationStatus: "NOT_SUBMITTED",
          createdById: creatorId || null,
        },
        include: {
          assignedEngineer: { select: { id: true, fullName: true, email: true } },
        },
      });

      if (relatedIds.length > 0) {
        await tx.task.updateMany({
          where: { id: { in: relatedIds }, projectId },
          data: { milestoneId: milestone.id },
        });
      }

      // Automatically calculate milestone progress from related activities
      const tasks = await tx.task.findMany({
        where: { milestoneId: milestone.id },
        select: { id: true, taskName: true, status: true, progressPercent: true },
      });

      let calculatedProgress = 0;
      let milestoneStatus = "UPCOMING";
      if (tasks.length > 0) {
        calculatedProgress = Math.round(
          tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length
        );
        if (calculatedProgress === 100) {
          milestoneStatus = "COMPLETED";
        } else if (calculatedProgress > 0) {
          milestoneStatus = "IN_PROGRESS";
        }

        await tx.milestone.update({
          where: { id: milestone.id },
          data: {
            progressPercent: calculatedProgress,
            status: milestoneStatus,
          },
        });
      }

      return {
        ...milestone,
        progressPercent: calculatedProgress,
        status: milestoneStatus,
        tasks,
      };
    });
  },

  /**
   * Update milestone
   */
  async updateMilestone(milestoneId, data) {
    const updatePayload = {};
    if (data.milestoneName !== undefined) updatePayload.milestoneName = data.milestoneName;
    if (data.description !== undefined) updatePayload.description = data.description;
    if (data.dueDate !== undefined) updatePayload.dueDate = new Date(data.dueDate);
    if (data.assignedEngineerId !== undefined) updatePayload.assignedEngineerId = data.assignedEngineerId || null;
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.progressPercent !== undefined) {
      updatePayload.progressPercent = Math.min(100, Math.max(0, parseInt(data.progressPercent, 10) || 0));
    }

    return prisma.milestone.update({
      where: { id: milestoneId },
      data: updatePayload,
      include: {
        assignedEngineer: { select: { id: true, fullName: true } },
      },
    });
  },

  /**
   * Delete milestone
   */
  async deleteMilestone(milestoneId) {
    const linkedTasksCount = await prisma.task.count({ where: { milestoneId } });
    if (linkedTasksCount > 0) {
      const err = new Error("Cannot delete a milestone that has associated activities. Please reassign or remove the activities first.");
      err.statusCode = 400;
      throw err;
    }

    const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId } });
    if (milestone && milestone.status === "COMPLETED") {
      const err = new Error("Completed milestones cannot be deleted as they form part of official project history.");
      err.statusCode = 400;
      throw err;
    }

    return prisma.milestone.delete({ where: { id: milestoneId } });
  },

  /**
   * Site Engineer reports milestone completion
   */
  async reportMilestoneCompletion(milestoneId, data, reporterId) {
    const { actualDate = new Date(), notes } = data;

    return prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        actualCompletionDate: new Date(actualDate),
        reportedById: reporterId,
        reportedAt: new Date(),
        reportNotes: notes || null,
        verificationStatus: "PENDING_VERIFICATION",
        status: "IN_PROGRESS",
        progressPercent: 95,
      },
      include: {
        reportedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  /**
   * Project Manager verifies or rejects milestone completion
   */
  async verifyMilestone(milestoneId, { decision, notes }, verifierId) {
    const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId } });
    if (!milestone) {
      const err = new Error("Milestone not found.");
      err.statusCode = 404;
      throw err;
    }

    if (decision === "VERIFY" || decision === "APPROVE" || decision === "VERIFIED") {
      return prisma.milestone.update({
        where: { id: milestoneId },
        data: {
          status: "COMPLETED",
          progressPercent: 100,
          verificationStatus: "VERIFIED",
          verifiedById: verifierId,
          verifiedAt: new Date(),
          verificationNotes: notes || "Verified and approved by Project Manager",
          rejectionReason: null,
          actualCompletionDate: milestone.actualCompletionDate || new Date(),
        },
        include: {
          verifiedBy: { select: { id: true, fullName: true } },
          reportedBy: { select: { id: true, fullName: true } },
        },
      });
    } else {
      // REJECT
      return prisma.milestone.update({
        where: { id: milestoneId },
        data: {
          verificationStatus: "REJECTED",
          status: "BEHIND_SCHEDULE",
          verifiedById: verifierId,
          verifiedAt: new Date(),
          rejectionReason: notes || "Completion rejected by Project Manager. Action required.",
        },
        include: {
          verifiedBy: { select: { id: true, fullName: true } },
          reportedBy: { select: { id: true, fullName: true } },
        },
      });
    }
  },

  /**
   * Get calendar events for activities and milestones
   */
  async getCalendarEvents(projectId, managerId, { month, year } = {}) {
    await this.verifyProjectAccess(projectId, managerId);

    const tasks = await prisma.task.findMany({
      where: { projectId },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        milestone: { select: { id: true, milestoneName: true } },
      },
    });

    const milestones = await prisma.milestone.findMany({
      where: { projectId },
      include: {
        assignedEngineer: { select: { id: true, fullName: true } },
      },
    });

    const now = new Date();
    const events = [];

    // Map tasks to events
    for (const t of tasks) {
      if (t.startDate) {
        events.push({
          id: `task-start-${t.id}`,
          taskId: t.id,
          title: `${t.taskName} (Start)`,
          date: t.startDate.toISOString().split("T")[0],
          endDate: t.dueDate ? t.dueDate.toISOString().split("T")[0] : null,
          type: "ACTIVITY",
          category: "Activity Start",
          status: t.status,
          priority: t.priority,
          progress: t.progressPercent,
          assignedTo: t.assignedTo?.fullName,
          color: t.status === "COMPLETED" ? "green" : t.status === "IN_PROGRESS" ? "blue" : "slate",
        });
      }
      if (t.dueDate) {
        const isOverdue = new Date(t.dueDate) < now && t.status !== "COMPLETED";
        events.push({
          id: `task-due-${t.id}`,
          taskId: t.id,
          title: `${t.taskName} (Deadline)`,
          date: t.dueDate.toISOString().split("T")[0],
          type: "DEADLINE",
          category: isOverdue ? "Overdue Activity" : "Activity Deadline",
          status: t.status,
          priority: t.priority,
          progress: t.progressPercent,
          assignedTo: t.assignedTo?.fullName,
          color: isOverdue ? "red" : "blue",
        });
      }
    }

    // Map milestones to events
    for (const m of milestones) {
      const isOverdue = m.dueDate && new Date(m.dueDate) < now && m.status !== "COMPLETED";
      events.push({
        id: `milestone-${m.id}`,
        milestoneId: m.id,
        title: `${m.milestoneName} (Milestone)`,
        date: m.dueDate.toISOString().split("T")[0],
        type: "MILESTONE",
        category: "Milestone Target",
        status: m.status,
        progress: m.progressPercent,
        verificationStatus: m.verificationStatus,
        assignedTo: m.assignedEngineer?.fullName,
        color: m.status === "COMPLETED" ? "green" : isOverdue ? "red" : "amber",
      });
    }

    return events;
  },

  /**
   * Compute comprehensive schedule monitoring metrics calculated from actual DB records
   */
  async getScheduleMonitoring(projectId, managerId) {
    const project = await this.verifyProjectAccess(projectId, managerId);
    const now = new Date();

    const [tasks, milestones, dependencies] = await Promise.all([
      prisma.task.findMany({
        where: { projectId },
        include: {
          assignedTo: { select: { id: true, fullName: true } },
          milestone: { select: { id: true, milestoneName: true } },
          dependencies: true,
          dependentOn: true,
        },
      }),
      prisma.milestone.findMany({
        where: { projectId },
        include: { assignedEngineer: { select: { id: true, fullName: true } } },
      }),
      prisma.taskDependency.findMany({
        where: { predecessor: { projectId } },
        include: {
          predecessor: { select: { id: true, taskName: true, status: true, dueDate: true } },
          successor: { select: { id: true, taskName: true, status: true, startDate: true } },
        },
      }),
    ]);

    const totalActivities = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === "COMPLETED");
    const completedOnTime = completedTasks.filter((t) => {
      if (!t.dueDate || !t.completedAt) return true;
      return new Date(t.completedAt) <= new Date(t.dueDate);
    }).length;

    const delayedActivities = tasks.filter((t) => {
      if (t.status === "COMPLETED") return false;
      return t.dueDate && new Date(t.dueDate) < now;
    });

    const upcomingDeadlines = tasks.filter((t) => {
      if (t.status === "COMPLETED" || !t.dueDate) return false;
      const due = new Date(t.dueDate);
      const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 14; // due within 14 days
    });

    // Overdue milestones
    const overdueMilestones = milestones.filter(
      (m) => m.dueDate && new Date(m.dueDate) < now && m.status !== "COMPLETED"
    );

    // Dependency risks: predecessor is delayed or blocked while successor is scheduled soon
    const dependencyRisks = dependencies.filter((dep) => {
      const predDelayed = dep.predecessor.status !== "COMPLETED" && dep.predecessor.dueDate && new Date(dep.predecessor.dueDate) < now;
      return predDelayed;
    }).map((dep) => ({
      dependencyId: dep.id,
      predecessor: dep.predecessor.taskName,
      successor: dep.successor.taskName,
      riskNote: `Predecessor "${dep.predecessor.taskName}" is delayed, posing immediate risk to "${dep.successor.taskName}".`,
      type: dep.dependencyType,
    }));

    // Critical activities (activities that block others or are urgent)
    const criticalActivities = tasks.filter((t) => {
      const blocksOthers = t.dependentOn && t.dependentOn.length > 0;
      return (t.priority === "URGENT" || t.priority === "HIGH" || blocksOthers) && t.status !== "COMPLETED";
    });

    // Actual progress vs planned progress
    const actualProgress = totalActivities > 0
      ? Math.round(tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / totalActivities)
      : 0;

    let plannedProgress = 0;
    if (project.startDate && project.endDate) {
      const startMs = new Date(project.startDate).getTime();
      const endMs = new Date(project.endDate).getTime();
      const nowMs = now.getTime();
      if (nowMs >= endMs) plannedProgress = 100;
      else if (nowMs <= startMs) plannedProgress = 0;
      else plannedProgress = Math.min(100, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100));
    } else {
      plannedProgress = actualProgress;
    }

    // Schedule Performance Index (SPI) = Actual Progress / Planned Progress
    const spi = plannedProgress > 0 ? parseFloat((actualProgress / plannedProgress).toFixed(2)) : 1.0;
    const scheduleVarianceDays = delayedActivities.reduce((max, t) => {
      if (!t.dueDate) return max;
      const days = Math.ceil((now - new Date(t.dueDate)) / (1000 * 60 * 60 * 24));
      return Math.max(max, days);
    }, 0);

    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
      },
      actualProgress,
      plannedProgress,
      spi,
      scheduleVarianceDays,
      totalActivities,
      completedOnTime,
      onTimeCompletionRate: completedTasks.length > 0 ? Math.round((completedOnTime / completedTasks.length) * 100) : 100,
      delayedActivitiesCount: delayedActivities.length,
      delayedActivities: delayedActivities.map((t) => ({
        id: t.id,
        taskName: t.taskName,
        dueDate: t.dueDate,
        progressPercent: t.progressPercent,
        assignedTo: t.assignedTo?.fullName,
        issues: t.issues,
        daysOverdue: Math.ceil((now - new Date(t.dueDate)) / (1000 * 60 * 60 * 24)),
      })),
      upcomingDeadlines: upcomingDeadlines.map((t) => ({
        id: t.id,
        taskName: t.taskName,
        dueDate: t.dueDate,
        priority: t.priority,
        progressPercent: t.progressPercent,
        assignedTo: t.assignedTo?.fullName,
      })),
      overdueMilestones: overdueMilestones.map((m) => ({
        id: m.id,
        milestoneName: m.milestoneName,
        dueDate: m.dueDate,
        assignedEngineer: m.assignedEngineer?.fullName,
        status: m.status,
      })),
      dependencyRisks,
      criticalActivitiesCount: criticalActivities.length,
      criticalActivities: criticalActivities.map((t) => ({
        id: t.id,
        taskName: t.taskName,
        priority: t.priority,
        status: t.status,
        progressPercent: t.progressPercent,
        dueDate: t.dueDate,
        blockingSuccessorCount: t.dependentOn?.length || 0,
      })),
    };
  },

  async findTaskProjectId(taskId) {
    return prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
  },

  async findMilestoneProjectId(milestoneId) {
    return prisma.milestone.findUnique({ where: { id: milestoneId }, select: { projectId: true } });
  },

  async findDependencyProjectId(dependencyId) {
    return prisma.taskDependency.findUnique({
      where: { id: dependencyId },
      include: { successor: { select: { projectId: true } } },
    });
  },
};
