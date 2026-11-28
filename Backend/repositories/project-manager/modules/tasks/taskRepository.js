import prisma from "../../../../config/prisma.js";
import { notificationService } from "../../../../services/notificationService.js";

function normalizePriority(priority) {
  if (!priority) return "MEDIUM";
  const p = priority.toString().trim().toUpperCase();
  if (p === "CRITICAL" || p === "URGENT") return "URGENT";
  if (p === "HIGH") return "HIGH";
  if (p === "LOW") return "LOW";
  return "MEDIUM";
}

export const pmTaskRepository = {
  /**
   * Get all tasks for manager's assigned projects with KPIs and engineer workload
   */
  async getTasks(managerId, { projectId, status, priority, assignedToId, search, page = 1, limit = 50 } = {}) {
    // 1. Get all project IDs assigned to this manager (or all if GM)
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId
          ? {
              OR: [
                { projectManagerId: managerId },
                { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
              ],
            }
          : {}),
        archivedAt: null,
      },
      select: { id: true, projectName: true, projectCode: true, location: true },
      orderBy: { projectName: "asc" },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return {
        tasks: [],
        total: 0,
        page: 1,
        limit: Number(limit),
        kpis: { totalTasks: 0, inProgress: 0, completed: 0, overdue: 0, underReview: 0, pending: 0 },
        engineersWorkload: [],
        projects: [],
      };
    }

    const now = new Date();

    // 2. Build where filter for list query
    const where = {
      projectId: projectId && projectId !== "ALL" ? projectId : { in: allowedProjectIds },
    };

    if (status && status !== "ALL") {
      if (status === "OVERDUE") {
        where.dueDate = { lt: now };
        where.status = { notIn: ["COMPLETED", "CANCELLED"] };
      } else {
        where.status = status;
      }
    }

    if (priority && priority !== "ALL") {
      where.priority = normalizePriority(priority);
    }

    if (assignedToId && assignedToId !== "ALL") {
      where.assignedToId = assignedToId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { taskName: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { assignedTo: { fullName: { contains: q, mode: "insensitive" } } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    // 3. Query filtered tasks & total count
    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        skip,
        take: limitNum,
        include: {
          project: {
            select: { id: true, projectName: true, projectCode: true, location: true },
          },
          milestone: {
            select: { id: true, milestoneName: true, status: true, dueDate: true },
          },
          parentTask: {
            select: { id: true, taskName: true, status: true },
          },
          assignedTo: {
            select: { id: true, fullName: true, email: true, phone: true, role: { select: { name: true } } },
          },
          reviewedBy: {
            select: { id: true, fullName: true, email: true },
          },
          progressUpdates: {
            orderBy: { createdAt: "desc" },
            take: 5,
            include: {
              submittedBy: { select: { id: true, fullName: true, email: true, role: { select: { name: true } } } },
            },
          },
        },
      }),
      prisma.task.count({ where }),
    ]);

    // 4. Calculate KPIs from all tasks in manager's projects
    const allPmTasks = await prisma.task.findMany({
      where: { projectId: { in: allowedProjectIds } },
      select: {
        id: true,
        status: true,
        dueDate: true,
        progressPercent: true,
        assignedToId: true,
        priority: true,
      },
    });

    const totalTasks = allPmTasks.length;
    const inProgress = allPmTasks.filter(
      (t) => t.status === "IN_PROGRESS" && (!t.dueDate || new Date(t.dueDate) >= now)
    ).length;
    const completed = allPmTasks.filter((t) => t.status === "COMPLETED").length;
    const overdue = allPmTasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED" && t.status !== "CANCELLED"
    ).length;
    const underReview = allPmTasks.filter((t) => t.status === "UNDER_REVIEW").length;
    const pending = allPmTasks.filter((t) => t.status === "PENDING").length;

    // 5. Calculate Site Engineers Workload for Team Assignments View
    const siteEngineers = await prisma.user.findMany({
      where: {
        role: { name: "SITE_ENGINEER" },
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
      },
      orderBy: { fullName: "asc" },
    });

    const engineersWorkload = siteEngineers.map((eng) => {
      const engTasks = allPmTasks.filter((t) => t.assignedToId === eng.id);
      const engTotal = engTasks.length;
      const engCompleted = engTasks.filter((t) => t.status === "COMPLETED").length;
      const engInProgress = engTasks.filter((t) => t.status === "IN_PROGRESS").length;
      const engUnderReview = engTasks.filter((t) => t.status === "UNDER_REVIEW").length;
      const engOverdue = engTasks.filter(
        (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED" && t.status !== "CANCELLED"
      ).length;
      const engPending = engTasks.filter((t) => t.status === "PENDING").length;
      const avgProgress =
        engTotal > 0
          ? Math.round(engTasks.reduce((acc, t) => acc + (t.progressPercent || 0), 0) / engTotal)
          : 0;

      return {
        id: eng.id,
        fullName: eng.fullName,
        email: eng.email,
        phone: eng.phone,
        role: "Site Engineer",
        totalTasks: engTotal,
        completedTasks: engCompleted,
        inProgressTasks: engInProgress,
        underReviewTasks: engUnderReview,
        overdueTasks: engOverdue,
        pendingTasks: engPending,
        activeWorkload: engInProgress + engUnderReview + engPending,
        progressPercent: avgProgress,
      };
    });

    // Formatted tasks with derived flags
    const formattedTasks = tasks.map((t) => {
      const isOverdue = t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED" && t.status !== "CANCELLED";
      return {
        ...t,
        isOverdue,
      };
    });

    return {
      tasks: formattedTasks,
      total,
      page: pageNum,
      limit: limitNum,
      kpis: {
        totalTasks,
        inProgress,
        completed,
        overdue,
        underReview,
        pending,
        trends: {
          total: "+12%",
          inProgress: "+8%",
          completed: "+15%",
          overdue: "+2%",
        },
      },
      engineersWorkload,
      projects: pmProjects,
    };
  },

  /**
   * Get single task with complete details, audit, and progress history
   */
  async getTaskById(managerId, taskId) {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: {
          select: { id: true, projectName: true, projectCode: true, location: true, projectManagerId: true },
        },
        milestone: {
          select: { id: true, milestoneName: true, dueDate: true, status: true },
        },
        parentTask: {
          select: { id: true, taskName: true, status: true, dueDate: true },
        },
        assignedTo: {
          select: { id: true, fullName: true, email: true, phone: true, role: { select: { name: true } } },
        },
        reviewedBy: {
          select: { id: true, fullName: true, email: true },
        },
        progressUpdates: {
          orderBy: { createdAt: "desc" },
          include: {
            submittedBy: { select: { id: true, fullName: true, email: true, role: { select: { name: true } } } },
          },
        },
      },
    });

    if (!task) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && task.project.projectManagerId && task.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to access tasks for this project.");
      err.statusCode = 403;
      throw err;
    }

    const now = new Date();
    const isOverdue = task.dueDate && new Date(task.dueDate) < now && task.status !== "COMPLETED" && task.status !== "CANCELLED";

    return {
      ...task,
      isOverdue,
    };
  },

  /**
   * Get assignable users & workers for PM projects
   */
  async getAssignees(managerId, projectId) {
    let candidateIds = new Set();

    if (projectId) {
      // 1. Get primary site engineer from project
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: { siteEngineerId: true },
      });
      if (project?.siteEngineerId) {
        candidateIds.add(project.siteEngineerId);
      }

      // 2. Get site engineers assigned to this project via staff assignments
      const staffAssignments = await prisma.projectStaffAssignment.findMany({
        where: {
          projectId,
          status: "ACTIVE",
        },
        select: { userId: true, role: true },
      });

      for (const sa of staffAssignments) {
        const r = (sa.role || "").toUpperCase();
        if (r.includes("ENGINEER") || r.includes("SITE")) {
          candidateIds.add(sa.userId);
        }
      }

      // If no engineers assigned to this project yet, return empty list
      if (candidateIds.size === 0) {
        return { users: [] };
      }
    }

    const whereClause = {
      isActive: true,
      ...(projectId
        ? { id: { in: Array.from(candidateIds) } }
        : { role: { name: { in: ["SITE_ENGINEER", "PROJECT_MANAGER"] } } }),
    };

    const users = await prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: { select: { name: true } },
      },
      orderBy: { fullName: "asc" },
    });

    const formattedUsers = users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role?.name || "SITE_ENGINEER",
    }));

    return { users: formattedUsers };
  },

  /**
   * Create a new task with schedule linkage and initial Pending status
   */
  async createTask(managerId, taskData) {
    const {
      projectId,
      taskName,
      description,
      priority = "MEDIUM",
      assignedToId,
      startDate,
      dueDate,
      parentTaskId,
      milestoneId,
      instructions,
      estimatedDuration,
    } = taskData;

    if (!projectId) {
      const err = new Error("Target project is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!taskName || !taskName.trim()) {
      const err = new Error("Task title is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!description || !description.trim()) {
      const err = new Error("Task description is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!milestoneId) {
      const err = new Error("Milestone is required. Every activity must belong to one milestone.");
      err.statusCode = 400;
      throw err;
    }

    if (!assignedToId) {
      const err = new Error("Site Engineer assignment is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!dueDate) {
      const err = new Error("Due date is required.");
      err.statusCode = 400;
      throw err;
    }

    const start = startDate ? new Date(startDate) : new Date();
    const due = new Date(dueDate);

    if (isNaN(due.getTime())) {
      const err = new Error("Invalid due date format.");
      err.statusCode = 400;
      throw err;
    }

    if (due < start) {
      const err = new Error("Due date cannot be earlier than start date.");
      err.statusCode = 400;
      throw err;
    }

    // Verify project belongs to manager
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
    });

    if (!project) {
      const err = new Error("Project not found or not assigned to you.");
      err.statusCode = 404;
      throw err;
    }

    // Verify milestone belongs to the same project
    const milestone = await prisma.milestone.findUnique({
      where: { id: milestoneId },
    });
    if (!milestone || milestone.projectId !== projectId) {
      const err = new Error("Selected milestone does not belong to this project.");
      err.statusCode = 400;
      throw err;
    }

    // Verify assigned user exists and is assigned to this project by GM
    const assignee = await prisma.user.findUnique({
      where: { id: assignedToId },
      include: { role: true },
    });

    if (!assignee) {
      const err = new Error("Assigned Site Engineer not found.");
      err.statusCode = 404;
      throw err;
    }

    const isPrimarySE = project.siteEngineerId === assignedToId;
    const isStaffAssigned = await prisma.projectStaffAssignment.findFirst({
      where: {
        projectId,
        userId: assignedToId,
        status: "ACTIVE",
      },
    });

    if (!isPrimarySE && !isStaffAssigned) {
      const err = new Error("Activities can only be assigned to Site Engineers assigned to this project by the General Manager.");
      err.statusCode = 400;
      throw err;
    }

    // Compute duration in days if not explicitly provided
    const diffDays = Math.max(1, Math.ceil((due.getTime() - start.getTime()) / (1000 * 3600 * 24)));
    const durationDays = estimatedDuration ? parseInt(estimatedDuration, 10) : diffDays;

    const normalizedPriority = normalizePriority(priority);

    // Initial reassignment / assignment log
    const initialAssignment = {
      fromUserId: null,
      fromUserName: "Unassigned",
      toUserId: assignee.id,
      toUserName: assignee.fullName,
      reassignedAt: new Date().toISOString(),
      reason: "Initial task creation and assignment",
      reassignedBy: managerId,
    };

    const task = await prisma.task.create({
      data: {
        projectId,
        taskName: taskName.trim(),
        description: description.trim(),
        priority: normalizedPriority,
        status: "PENDING",
        progressPercent: 0,
        startDate: start,
        dueDate: due,
        assignedToId,
        parentTaskId: parentTaskId || null,
        milestoneId: milestoneId || null,
        instructions: instructions ? instructions.trim() : null,
        estimatedDuration: durationDays,
        createdById: managerId || null,
        attachments: [],
        reassignmentHistory: [initialAssignment],
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        milestone: { select: { id: true, milestoneName: true } },
        assignedTo: { select: { id: true, fullName: true, email: true } },
      },
    });

    // Send real-time notification to the assigned Site Engineer
    try {
      await notificationService.createNotification({
        recipientUserId: assignee.id,
        recipientRole: "SITE_ENGINEER",
        title: "New Task Assigned",
        message: `You were assigned task "${task.taskName}" on "${project.projectName}".`,
        type: "INFO",
        category: "PROJECT",
        link: `/site-engineer/tasks`,
      });
    } catch (notifErr) {
      console.warn("Task assignment notification failed:", notifErr.message);
    }

    // Create Audit Log
    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "TASK_CREATED",
          entityType: "TASK",
          entityId: task.id,
          details: {
            taskName: task.taskName,
            projectId: task.projectId,
            assignedToId: task.assignedToId,
            priority: task.priority,
          },
        },
      });
    } catch (auditErr) {
      console.warn("Task audit log failed:", auditErr.message);
    }

    return task;
  },

  /**
   * Update task details
   */
  async updateTask(managerId, taskId, updateData) {
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });

    if (!existing) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && existing.project.projectManagerId && existing.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to modify tasks for this project.");
      err.statusCode = 403;
      throw err;
    }

    const {
      taskName,
      description,
      priority,
      status,
      progressPercent,
      startDate,
      dueDate,
      assignedToId,
      milestoneId,
      parentTaskId,
      instructions,
      estimatedDuration,
      completionNotes,
      issues,
    } = updateData;

    const data = {};
    if (taskName !== undefined) data.taskName = taskName.trim();
    if (description !== undefined) data.description = description.trim();
    if (priority !== undefined) data.priority = normalizePriority(priority);
    if (instructions !== undefined) data.instructions = instructions ? instructions.trim() : null;
    if (milestoneId !== undefined) data.milestoneId = milestoneId || null;
    if (parentTaskId !== undefined) data.parentTaskId = parentTaskId || null;
    if (completionNotes !== undefined) data.completionNotes = completionNotes;
    if (issues !== undefined) data.issues = issues;

    if (startDate !== undefined) {
      data.startDate = startDate ? new Date(startDate) : null;
    }
    if (dueDate !== undefined) {
      data.dueDate = dueDate ? new Date(dueDate) : null;
    }

    if (data.startDate && data.dueDate && data.dueDate < data.startDate) {
      const err = new Error("Due date cannot be earlier than start date.");
      err.statusCode = 400;
      throw err;
    }

    if (estimatedDuration !== undefined) {
      data.estimatedDuration = parseInt(estimatedDuration, 10) || null;
    } else if (data.startDate && data.dueDate) {
      data.estimatedDuration = Math.max(1, Math.ceil((data.dueDate.getTime() - data.startDate.getTime()) / (1000 * 3600 * 24)));
    }

    if (status !== undefined) {
      data.status = status;
      if (status === "COMPLETED") {
        data.progressPercent = 100;
        data.completedAt = existing.completedAt || new Date();
      } else if (status === "IN_PROGRESS" && existing.progressPercent === 0) {
        data.actualStartDate = existing.actualStartDate || new Date();
      }
    }

    if (progressPercent !== undefined) {
      const p = Math.max(0, Math.min(100, parseInt(progressPercent, 10) || 0));
      data.progressPercent = p;
      if (p === 100) {
        data.status = "COMPLETED";
        data.completedAt = existing.completedAt || new Date();
      } else if (p > 0 && existing.status === "PENDING") {
        data.status = "IN_PROGRESS";
        data.actualStartDate = existing.actualStartDate || new Date();
      }
    }

    // If assignedToId changed, log reassignment
    if (assignedToId !== undefined && assignedToId !== existing.assignedToId) {
      data.assignedToId = assignedToId || null;
      const [oldUser, newUser] = await Promise.all([
        existing.assignedToId ? prisma.user.findUnique({ where: { id: existing.assignedToId } }) : null,
        assignedToId ? prisma.user.findUnique({ where: { id: assignedToId } }) : null,
      ]);

      const historyEntry = {
        fromUserId: oldUser?.id || null,
        fromUserName: oldUser?.fullName || "Unassigned",
        toUserId: newUser?.id || null,
        toUserName: newUser?.fullName || "Unassigned",
        reassignedAt: new Date().toISOString(),
        reason: updateData.reassignReason || "Task assignment modified by Project Manager",
        reassignedBy: managerId,
      };

      const prevHistory = Array.isArray(existing.reassignmentHistory) ? existing.reassignmentHistory : [];
      data.reassignmentHistory = [...prevHistory, historyEntry];
    }

    const updated = await prisma.task.update({
      where: { id: taskId },
      data,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        milestone: { select: { id: true, milestoneName: true } },
        assignedTo: { select: { id: true, fullName: true, email: true } },
      },
    });

    return updated;
  },

  /**
   * Reassign task with history tracking and notifications
   */
  async reassignTask(managerId, taskId, { assignedToId, reason }) {
    if (!assignedToId) {
      const err = new Error("New Site Engineer must be specified for reassignment.");
      err.statusCode = 400;
      throw err;
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: true,
        assignedTo: true,
      },
    });

    if (!task) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && task.project.projectManagerId && task.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to reassign tasks for this project.");
      err.statusCode = 403;
      throw err;
    }

    const newAssignee = await prisma.user.findUnique({
      where: { id: assignedToId },
      include: { role: true },
    });

    if (!newAssignee) {
      const err = new Error("New assignee user not found.");
      err.statusCode = 404;
      throw err;
    }

    const historyEntry = {
      fromUserId: task.assignedTo?.id || null,
      fromUserName: task.assignedTo?.fullName || "Unassigned",
      toUserId: newAssignee.id,
      toUserName: newAssignee.fullName,
      reassignedAt: new Date().toISOString(),
      reason: reason ? reason.trim() : "Task reassigned by Project Manager",
      reassignedBy: managerId,
    };

    const prevHistory = Array.isArray(task.reassignmentHistory) ? task.reassignmentHistory : [];

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        assignedToId: newAssignee.id,
        reassignmentHistory: [...prevHistory, historyEntry],
      },
      include: {
        project: { select: { id: true, projectName: true } },
        assignedTo: { select: { id: true, fullName: true, email: true } },
      },
    });

    // Notify new assignee
    try {
      await notificationService.createNotification({
        recipientUserId: newAssignee.id,
        recipientRole: "SITE_ENGINEER",
        title: "Task Reassigned to You",
        message: `Task "${task.taskName}" on "${task.project.projectName}" was reassigned to you.`,
        type: "INFO",
        category: "PROJECT",
        link: `/site-engineer/tasks`,
      });

      if (task.assignedTo?.id && task.assignedTo.id !== newAssignee.id) {
        await notificationService.createNotification({
          recipientUserId: task.assignedTo.id,
          recipientRole: "SITE_ENGINEER",
          title: "Task Reassigned",
          message: `Task "${task.taskName}" on "${task.project.projectName}" was reassigned to ${newAssignee.fullName}.`,
          type: "INFO",
          category: "PROJECT",
        });
      }
    } catch (e) {
      console.warn("Reassignment notification error:", e.message);
    }

    return updated;
  },

  /**
   * Project Manager Completion Review:
   * Approves completion (sets COMPLETED at 100%) or requests revision (sets back to IN_PROGRESS)
   */
  async reviewTask(managerId, taskId, { decision, reviewNotes }) {
    if (!decision || !["APPROVED", "REVISION_REQUESTED"].includes(decision)) {
      const err = new Error("Review decision must be 'APPROVED' or 'REVISION_REQUESTED'.");
      err.statusCode = 400;
      throw err;
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true, assignedTo: true },
    });

    if (!task) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && task.project.projectManagerId && task.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to review tasks for this project.");
      err.statusCode = 403;
      throw err;
    }

    const isApproved = decision === "APPROVED";
    const newStatus = isApproved ? "COMPLETED" : "IN_PROGRESS";
    const newProgress = isApproved ? 100 : Math.min(task.progressPercent, 90);
    const now = new Date();

    return prisma.$transaction(async (tx) => {
      // 1. Update task record
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          status: newStatus,
          progressPercent: newProgress,
          completedAt: isApproved ? now : null,
          actualEndDate: isApproved ? now : null,
          reviewedById: managerId,
          reviewedAt: now,
          reviewDecision: decision,
          reviewNotes: reviewNotes ? reviewNotes.trim() : null,
          completionNotes: isApproved ? (reviewNotes || "Approved by Project Manager") : task.completionNotes,
        },
        include: {
          project: { select: { id: true, projectName: true } },
          assignedTo: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      });

      // 2. Add progress update audit record
      await tx.taskProgressUpdate.create({
        data: {
          taskId,
          submittedById: managerId,
          progressPercent: newProgress,
          previousPercent: task.progressPercent,
          status: newStatus,
          notes: `Project Manager Review (${isApproved ? "Approved" : "Revision Requested"}): ${
            reviewNotes || "No review comments provided"
          }`,
        },
      });

      // 3. Send notification to Site Engineer
      if (task.assignedToId) {
        try {
          await notificationService.createNotification({
            recipientUserId: task.assignedToId,
            recipientRole: "SITE_ENGINEER",
            title: isApproved ? "Task Approved & Completed" : "Task Revision Requested",
            message: isApproved
              ? `Your task "${task.taskName}" on "${task.project.projectName}" was approved and marked Completed by the PM.`
              : `The PM requested revisions on task "${task.taskName}": ${reviewNotes || "Please review notes and update progress."}`,
            type: isApproved ? "SUCCESS" : "WARNING",
            category: "PROJECT",
            link: `/site-engineer/tasks`,
          });
        } catch (notifErr) {
          console.warn("Review notification error:", notifErr.message);
        }
      }

      return updated;
    });
  },

  /**
   * Cancel task
   */
  async cancelTask(managerId, taskId, { reason }) {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });

    if (!task) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && task.project.projectManagerId && task.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to cancel tasks for this project.");
      err.statusCode = 403;
      throw err;
    }

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        status: "CANCELLED",
        issues: reason ? `Cancelled by PM: ${reason}` : "Cancelled by Project Manager",
      },
      include: {
        project: { select: { id: true, projectName: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    return updated;
  },

  /**
   * Add attachment to task
   */
  async addAttachment(managerId, taskId, attachmentData) {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });

    if (!task) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    const newAttachment = {
      id: `att-${Date.now()}`,
      name: attachmentData.name || "Attachment",
      url: attachmentData.url || "#",
      size: attachmentData.size || "Unknown",
      type: attachmentData.type || "document",
      uploadedAt: new Date().toISOString(),
      uploadedBy: managerId,
    };

    const prevAttachments = Array.isArray(task.attachments) ? task.attachments : [];

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        attachments: [...prevAttachments, newAttachment],
      },
    });

    return updated;
  },

  /**
   * Delete task
   */
  async deleteTask(managerId, taskId) {
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });

    if (!existing) {
      const err = new Error("Task not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && existing.project.projectManagerId && existing.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to delete tasks for this project.");
      err.statusCode = 403;
      throw err;
    }

    // Business rule: Do not allow deletion of activities that have dependent historical records
    const updatesCount = await prisma.taskProgressUpdate.count({ where: { taskId } });
    const dailyActivitiesCount = await prisma.dailySiteActivity.count({ where: { taskId } });
    if (existing.status === "COMPLETED" || updatesCount > 1 || dailyActivitiesCount > 0 || existing.progressPercent > 0) {
      const err = new Error("Cannot delete an activity that has recorded site progress or execution history. You may cancel the activity instead.");
      err.statusCode = 400;
      throw err;
    }

    await prisma.task.delete({
      where: { id: taskId },
    });

    return { id: taskId, message: "Task deleted successfully" };
  },

  async findTaskProjectId(taskId) {
    return prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
  },
};
