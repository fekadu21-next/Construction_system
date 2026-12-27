import prisma from "../config/prisma.js";
import {
  buildDefaultPreferences,
  mergePreferences,
} from "../utils/notificationPreferences.js";

const STRING_KEYS = [
  "theme",
  "language",
  "dateFormat",
  "timeFormat",
  "timeZone",
  "currency",
  "defaultPage",
  "fiscalYear",
  "reorderThresholdBuffer",
  "rentalExpiryReminderDays",
  "accentColor",
];

export const preferencesController = {
  async getPreferences(req, res, next) {
    try {
      const userId = req.userId;

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          preferences: true,
          role: { select: { name: true } },
        },
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const defaults = buildDefaultPreferences(user.role?.name);
      const preferences = mergePreferences(defaults, user.preferences);

      res.json({
        success: true,
        data: preferences,
      });
    } catch (error) {
      console.error("Get preferences error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch preferences. Please try again.",
      });
    }
  },

  async updatePreferences(req, res, next) {
    try {
      const userId = req.userId;
      const incoming = req.body && typeof req.body === "object" ? req.body : {};

      const existing = await prisma.user.findUnique({
        where: { id: userId },
        select: { preferences: true },
      });

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const stored =
        existing.preferences && typeof existing.preferences === "object" ? existing.preferences : {};
      const merged = { ...stored };

      for (const key of STRING_KEYS) {
        if (typeof incoming[key] === "string" && incoming[key].length <= 80) {
          merged[key] = incoming[key];
        }
      }

      for (const [key, value] of Object.entries(incoming)) {
        if (key === "notifications" || STRING_KEYS.includes(key)) continue;
        if (typeof value === "string" && value.length <= 80) merged[key] = value;
        if (typeof value === "number" && Number.isFinite(value)) merged[key] = value;
        if (typeof value === "boolean") merged[key] = value;
      }

      if (incoming.notifications && typeof incoming.notifications === "object") {
        const notifications = {
          ...(stored.notifications && typeof stored.notifications === "object"
            ? stored.notifications
            : {}),
        };
        for (const [key, value] of Object.entries(incoming.notifications)) {
          if (typeof value === "boolean") notifications[key] = value;
        }
        merged.notifications = notifications;
      }

      const user = await prisma.user.update({
        where: { id: userId },
        data: { preferences: merged },
        select: { preferences: true, role: { select: { name: true } } },
      });

      const preferences = mergePreferences(buildDefaultPreferences(user.role?.name), user.preferences);

      res.json({
        success: true,
        data: preferences,
        message: "Preferences updated successfully",
      });
    } catch (error) {
      console.error("Update preferences error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to update preferences. Please try again.",
      });
    }
  },
};
