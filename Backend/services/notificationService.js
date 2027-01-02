import { EventEmitter } from "events";
import prisma from "../config/prisma.js";
import { emailService } from "./emailService.js";
import {
  deriveCheckpoint,
  EQUIPMENT_CHECKPOINT_KEYS,
  getMutedCategories,
  getMutedCheckpoints,
  isCategoryEnabled,
  isEmailEnabled,
  isInAppAlertsEnabled,
  isNotificationEnabled,
  MATERIAL_CHECKPOINT_KEYS,
} from "../utils/notificationPreferences.js";

const notificationEmitter = new EventEmitter();
notificationEmitter.setMaxListeners(200);

const hasReceiptsTable = () => Boolean(prisma.notificationRead);

function isVisibleTo(notification, { role = null, userId = null, projectIds = null }) {
  if (!notification.recipientRole && !notification.recipientUserId) return true;
  if (notification.recipientUserId) {
    return Boolean(userId && notification.recipientUserId === userId);
  }
  if (role && notification.recipientRole === role) {
    if (projectIds && notification.projectId) return projectIds.has(notification.projectId);
    return true;
  }
  return false;
}

async function loadUserPreferences(userId) {
  if (!userId) return null;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { preferences: true },
    });
    return user?.preferences && typeof user.preferences === "object" ? user.preferences : {};
  } catch {
    return {};
  }
}

function notFoundError(message = "Notification not found") {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

const TRANSIENT_DB_CODES = new Set(["P1001", "P1017", "P2028"]);

async function withDbRetry(operation, attempts = 2) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!TRANSIENT_DB_CODES.has(error?.code) || attempt === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
  throw lastError;
}

export const notificationService = {
  isVisibleTo,

  async createNotification({
    recipientRole = null,
    recipientUserId = null,
    userId = null,
    projectId = null,
    title,
    message,
    type = "INFO",
    category = "GENERAL",
    link = null,
    location = null,
    ownership = null,
    checkpoint = null,
  }) {
    const stampedCheckpoint =
      checkpoint || deriveCheckpoint({ title, message, category, link });
    const stampedOwnership = ownership ? String(ownership).toUpperCase() : null;
    try {
      let resolvedRecipientUserId = recipientUserId || userId;
      // If targeting ACCOUNTANT role for a specific project without an explicit user, target that project's active Accountant
      if (!resolvedRecipientUserId && recipientRole === "ACCOUNTANT" && projectId) {
        const assignment = await prisma.projectStaffAssignment.findFirst({
          where: {
            projectId,
            role: "ACCOUNTANT",
            status: "ACTIVE",
          },
          select: { userId: true },
        });
        if (assignment?.userId) {
          resolvedRecipientUserId = assignment.userId;
        }
      }

      const notification = await prisma.notification.create({
        data: {
          recipientRole,
          recipientUserId: resolvedRecipientUserId,
          title,
          message,
          type,
          category,
          link,
          projectId: projectId || null,
          location: location ? String(location).slice(0, 120) : null,
          ownership:
            stampedOwnership === "RENTED" || stampedOwnership === "COMPANY_OWNED" ? stampedOwnership : null,
          checkpoint: stampedCheckpoint || null,
        },
      });

      notificationEmitter.emit("new_notification", notification);

      if (recipientUserId) {
        const preferences = await loadUserPreferences(recipientUserId);
        if (preferences && isEmailEnabled(preferences, category, stampedCheckpoint)) {
          try {
            const recipient = await prisma.user.findUnique({
              where: { id: recipientUserId },
              select: { email: true },
            });
            if (recipient?.email) {
              void emailService.sendNotificationEmail({
                to: recipient.email,
                title,
                message,
                link,
                category,
              });
            }
          } catch (emailError) {
            console.warn("Notification email dispatch warning:", emailError.message);
          }
        }
      }

      return notification;
    } catch (error) {
      console.error("Failed to create notification:", error);
      return null;
    }
  },

  async buildNotificationWhere({ role = null, userId = null }) {
    if (role === "ACCOUNTANT" && userId) {
      const assignments = await prisma.projectStaffAssignment.findMany({
        where: { userId, role: "ACCOUNTANT", status: "ACTIVE" },
        select: { projectId: true },
      });
      const assignedProjectIds = assignments.map((a) => a.projectId);
      return {
        OR: [
          { recipientRole: null, recipientUserId: null },
          { recipientUserId: userId },
          { recipientRole: "ACCOUNTANT", recipientUserId: null, projectId: null },
          ...(assignedProjectIds.length > 0
            ? [{ recipientRole: "ACCOUNTANT", recipientUserId: null, projectId: { in: assignedProjectIds } }]
            : []),
        ],
      };
    }

    if ((role === "SUPERVISOR" || role === "SUPERVISER") && userId) {
      const [directProjects, staffAssignments] = await Promise.all([
        prisma.project.findMany({
          where: { supervisorId: userId, archivedAt: null },
          select: { id: true },
        }),
        prisma.projectStaffAssignment.findMany({
          where: { userId, role: "SUPERVISOR", status: "ACTIVE" },
          select: { projectId: true },
        }),
      ]);
      const assignedProjectIds = Array.from(
        new Set([...directProjects.map((p) => p.id), ...staffAssignments.map((a) => a.projectId)])
      );
      return {
        AND: [
          { category: { not: "FINANCIAL_REPORT" } },
          {
            OR: [
              { recipientRole: null, recipientUserId: null },
              { recipientUserId: userId },
              { recipientRole: "SUPERVISOR", recipientUserId: null, projectId: null },
              ...(assignedProjectIds.length > 0
                ? [{ recipientRole: "SUPERVISOR", recipientUserId: null, projectId: { in: assignedProjectIds } }]
                : []),
            ],
          },
        ],
      };
    }

    if ((role === "PROJECT_MANAGER" || role === "SITE_ENGINEER") && userId) {
      const roleConst = role;
      const directField = roleConst === "PROJECT_MANAGER" ? "projectManagerId" : "siteEngineerId";
      const [directProjects, staffAssignments] = await Promise.all([
        prisma.project.findMany({
          where: { [directField]: userId, archivedAt: null },
          select: { id: true },
        }),
        prisma.projectStaffAssignment.findMany({
          where: { userId, role: roleConst, status: "ACTIVE" },
          select: { projectId: true },
        }),
      ]);
      const scopedProjectIds = Array.from(
        new Set([...directProjects.map((p) => p.id), ...staffAssignments.map((a) => a.projectId)])
      );
      return {
        OR: [
          { recipientRole: null, recipientUserId: null },
          { recipientUserId: userId },
          { recipientRole: roleConst, recipientUserId: null, projectId: null },
          ...(scopedProjectIds.length > 0
            ? [{ recipientRole: roleConst, recipientUserId: null, projectId: { in: scopedProjectIds } }]
            : []),
        ],
      };
    }

    return {
      OR: [
        { recipientRole: null, recipientUserId: null },
        ...(role ? [{ recipientRole: role }] : []),
        ...(userId ? [{ recipientUserId: userId }] : []),
      ],
    };
  },

  async getNotifications({
    role = null,
    userId = null,
    limit = 20,
    page = 1,
    isRead = null,
    category = null,
    type = null,
    search = null,
    projectId = null,
    location = null,
    ownership = null,
    section = null,
  }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 20));
    const skip = (pageNum - 1) * limitNum;
    const receiptsAvailable = hasReceiptsTable();

    const preferences = await loadUserPreferences(userId);
    const mutedCategories = preferences ? getMutedCategories(preferences) : [];
    const mutedCheckpoints = preferences ? getMutedCheckpoints(preferences) : [];

    const baseFilters = [];
    if (mutedCategories.length > 0) {
      baseFilters.push({ category: { notIn: mutedCategories } });
    }
    if (mutedCheckpoints.length > 0) {
      // Legacy rows have checkpoint=null; keep them visible (NULL NOT IN
      // would wrongly exclude them in SQL), mute only stamped checkpoints.
      baseFilters.push({
        OR: [{ checkpoint: null }, { checkpoint: { notIn: mutedCheckpoints } }],
      });
    }
    if (receiptsAvailable && userId) {
      baseFilters.push({ reads: { none: { userId, dismissedAt: { not: null } } } });
    }

    // Scope filters define the KPI/count universe for sectioned inboxes
    // (section + project + site + ownership). Legacy callers (GM page) pass
    // category/search without section and keep global counts as before.
    // The list view additionally applies category/search/type/read filters.
    const scopeFilters = [...baseFilters];
    if (section && String(section).toLowerCase() !== "all") {
      if (String(section).toLowerCase() === "materials") {
        scopeFilters.push({
          OR: [
            { category: { in: ["MATERIAL_REQUESTS", "MATERIALS", "MATERIAL", "INVENTORY", "RESOURCE_REQUESTS"] } },
            { checkpoint: { in: MATERIAL_CHECKPOINT_KEYS } },
          ],
        });
      } else if (String(section).toLowerCase() === "equipment") {
        scopeFilters.push({
          OR: [{ category: "EQUIPMENT" }, { checkpoint: { in: EQUIPMENT_CHECKPOINT_KEYS } }],
        });
      }
    }
    if (projectId && String(projectId) !== "ALL") {
      scopeFilters.push({ projectId: String(projectId) });
    }
    if (location && String(location) !== "ALL") {
      scopeFilters.push({ location: { contains: String(location), mode: "insensitive" } });
    }
    if (ownership && String(ownership) !== "ALL") {
      scopeFilters.push({ ownership: String(ownership).toUpperCase() });
    }

    const listFilters = [...scopeFilters];
    if (category && String(category) !== "ALL") {
      const categories = String(category)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      if (categories.length === 1) {
        listFilters.push({ category: categories[0] });
      } else if (categories.length > 1) {
        listFilters.push({ category: { in: categories } });
      }
    }
    if (search && String(search).trim()) {
      const term = String(search).trim();
      listFilters.push({
        OR: [
          { title: { contains: term, mode: "insensitive" } },
          { message: { contains: term, mode: "insensitive" } },
        ],
      });
    }
    if (type && String(type) !== "ALL") {
      const types = String(type)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      if (types.length === 1) {
        listFilters.push({ type: types[0] });
      } else if (types.length > 1) {
        listFilters.push({ type: { in: types } });
      }
    }
    const isReadProvided = isRead !== null && isRead !== undefined && isRead !== "";
    const isReadValue = isRead === "true" || isRead === true;
    if (isReadProvided) {
      if (receiptsAvailable && userId) {
        if (isReadValue) {
          listFilters.push({ OR: [{ isRead: true }, { reads: { some: { userId } } }] });
        } else {
          listFilters.push({ AND: [{ isRead: false }, { reads: { none: { userId } } }] });
        }
      } else {
        listFilters.push({ isRead: isReadValue });
      }
    }

    const scopeClause = await this.buildNotificationWhere({ role, userId });
    const where = { AND: [scopeClause, ...listFilters] };

    const unreadWhereParts = [...scopeFilters, { isRead: false }];
    if (receiptsAvailable && userId) {
      unreadWhereParts.push({ reads: { none: { userId } } });
    }
    const unreadWhere = { AND: [scopeClause, ...unreadWhereParts] };

    const [rows, total, unreadCount, categoryGroups, typeGroups] = await withDbRetry(() =>
      Promise.all([
        prisma.notification.findMany({
          where,
          skip,
          take: limitNum,
          orderBy: { createdAt: "desc" },
        }),
        prisma.notification.count({ where }),
        prisma.notification.count({ where: unreadWhere }),
        prisma.notification.groupBy({
          by: ["category"],
          where: { AND: [scopeClause, ...scopeFilters] },
          _count: { _all: true },
        }),
        prisma.notification.groupBy({
          by: ["type"],
          where: { AND: [scopeClause, ...scopeFilters] },
          _count: { _all: true },
        }),
      ])
    );

    let notifications = rows;
    if (receiptsAvailable && userId && rows.length > 0) {
      const receipts = await prisma.notificationRead.findMany({
        where: { userId, notificationId: { in: rows.map((row) => row.id) } },
        select: { notificationId: true },
      });
      const readIds = new Set(receipts.map((receipt) => receipt.notificationId));
      notifications = rows.map((row) => ({
        ...row,
        isRead: Boolean(row.isRead || readIds.has(row.id)),
      }));
    }

    const categoryCounts = {};
    for (const group of categoryGroups) {
      categoryCounts[group.category] = group._count?._all ?? 0;
    }
    const typeCounts = {};
    for (const group of typeGroups) {
      typeCounts[group.type] = group._count?._all ?? 0;
    }

    return {
      notifications,
      unreadCount,
      totalCount: categoryGroups.reduce((sum, group) => sum + (group._count?._all ?? 0), 0),
      categoryCounts,
      typeCounts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  async markAsRead(id, { role = null, userId = null } = {}) {
    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) throw notFoundError();
    if (!isVisibleTo(notification, { role, userId })) {
      throw notFoundError();
    }

    if (hasReceiptsTable() && userId) {
      await prisma.notificationRead.upsert({
        where: { notificationId_userId: { notificationId: id, userId } },
        create: { notificationId: id, userId, readAt: new Date() },
        update: { readAt: new Date() },
      });
      if (notification.recipientUserId === userId) {
        await prisma.notification.update({ where: { id }, data: { isRead: true } });
      }
      return { ...notification, isRead: true };
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    return updated;
  },

  async dismissNotification(id, { role = null, userId = null } = {}) {
    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) throw notFoundError();
    if (!isVisibleTo(notification, { role, userId })) {
      throw notFoundError();
    }

    if (hasReceiptsTable() && userId) {
      const now = new Date();
      await prisma.notificationRead.upsert({
        where: { notificationId_userId: { notificationId: id, userId } },
        create: { notificationId: id, userId, readAt: now, dismissedAt: now },
        update: { readAt: now, dismissedAt: now },
      });
      return { ...notification, isRead: true, dismissed: true };
    }

    if (notification.recipientUserId === userId) {
      await prisma.notification.delete({ where: { id } });
      return { ...notification, isRead: true, dismissed: true };
    }

    if (userId) {
      throw notFoundError("Dismiss is unavailable before the per-user read migration is applied");
    }
    throw notFoundError();
  },

  async markAllAsRead({ role = null, userId = null } = {}) {
    const scopeClause = await this.buildNotificationWhere({ role, userId });

    if (hasReceiptsTable() && userId) {
      const unreadFilters = [{ isRead: false }, { reads: { none: { userId } } }];
      const where = { AND: [scopeClause, ...unreadFilters] };
      const unread = await prisma.notification.findMany({
        where,
        select: { id: true, recipientUserId: true },
        take: 1000,
        orderBy: { createdAt: "desc" },
      });

      if (unread.length === 0) return { count: 0 };

      await prisma.notificationRead.createMany({
        data: unread.map((row) => ({ notificationId: row.id, userId, readAt: new Date() })),
        skipDuplicates: true,
      });

      const ownUnreadIds = unread.filter((row) => row.recipientUserId === userId).map((row) => row.id);
      if (ownUnreadIds.length > 0) {
        await prisma.notification.updateMany({
          where: { id: { in: ownUnreadIds } },
          data: { isRead: true },
        });
      }

      return { count: unread.length };
    }

    const where = {
      isRead: false,
      ...scopeClause,
    };
    const result = await prisma.notification.updateMany({
      where,
      data: { isRead: true },
    });

    return result;
  },

  handleSSE(req, res, userRole, userId) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ status: "connected" })}\n\n`);

    let subscriberPreferences = null;
    let preferencesLoaded = false;
    const preferencesPromise = loadUserPreferences(userId)
      .then((preferences) => {
        subscriberPreferences = preferences || {};
        preferencesLoaded = true;
      })
      .catch(() => {
        subscriberPreferences = {};
        preferencesLoaded = true;
      });

    let scopedProjectIds = null;
    let scopeLoaded = false;
    const scopePromise = (async () => {
      if ((userRole === "PROJECT_MANAGER" || userRole === "SITE_ENGINEER") && userId) {
        const field = userRole === "PROJECT_MANAGER" ? "projectManagerId" : "siteEngineerId";
        const [projects, assignments] = await Promise.all([
          prisma.project.findMany({
            where: { [field]: userId, archivedAt: null },
            select: { id: true },
          }),
          prisma.projectStaffAssignment.findMany({
            where: { userId, role: userRole, status: "ACTIVE" },
            select: { projectId: true },
          }),
        ]);
        scopedProjectIds = new Set([
          ...projects.map((p) => p.id),
          ...assignments.map((a) => a.projectId),
        ]);
      }
      scopeLoaded = true;
    })().catch(() => {
      scopeLoaded = true;
    });

    const listener = (notification) => {
      const handle = () => {
        if (
          !isVisibleTo(notification, {
            role: userRole,
            userId,
            projectIds: scopedProjectIds,
          })
        ) {
          return;
        }
        if (preferencesLoaded && subscriberPreferences) {
          if (!isInAppAlertsEnabled(subscriberPreferences)) return;
          if (!isNotificationEnabled(subscriberPreferences, notification)) return;
        }
        res.write(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`);
      };
      if (preferencesLoaded && scopeLoaded) {
        handle();
      } else {
        void Promise.all([preferencesPromise, scopePromise]).then(handle);
      }
    };

    notificationEmitter.on("new_notification", listener);

    const keepAlive = setInterval(() => {
      res.write(": keepalive\n\n");
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      notificationEmitter.off("new_notification", listener);
      res.end();
    });
  },
};
