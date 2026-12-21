export const CATEGORY_PREFERENCE_KEYS = {
  PROJECTS: "projectUpdates",
  SCHEDULE: "projectUpdates",
  PROGRESS_REPORTS: "projectUpdates",
  MATERIALS: "procurementUpdates",
  MATERIAL: "procurementUpdates",
  MATERIAL_REQUESTS: "procurementUpdates",
  INVENTORY: "procurementUpdates",
  RESOURCE_REQUESTS: "procurementUpdates",
  EQUIPMENT: "procurementUpdates",
  BUDGET: "financeAlerts",
  FINANCE: "financeAlerts",
  FINANCIAL: "financeAlerts",
  LABOR_COSTS: "financeAlerts",
  WORKFORCE: "workforceAlerts",
  ATTENDANCE: "workforceAlerts",
  LEAVE: "workforceAlerts",
  LABOR: "workforceAlerts",
  INCIDENT: "incidentAlerts",
  INCIDENTS: "incidentAlerts",
};

export const PREFERENCE_KEY_CATEGORIES = Object.entries(CATEGORY_PREFERENCE_KEYS).reduce(
  (acc, [category, key]) => {
    if (!acc[key]) acc[key] = [];
    acc[key].push(category);
    return acc;
  },
  {}
);

export const ROLE_DEFAULT_PAGES = {
  GENERAL_MANAGER: "/general-manager/dashboard",
  PROJECT_MANAGER: "/project-manager/dashboard",
  HR_MANAGER: "/hr/dashboard",
  SITE_ENGINEER: "/site-engineer/dashboard",
  PROCUREMENT_OFFICER: "/procurement/dashboard",
  ACCOUNTANT: "/accountant/dashboard",
  SUPERVISOR: "/supervisor/dashboard",
  SUPERVISER: "/supervisor/dashboard",
};

export function buildDefaultPreferences(roleName) {
  const notifications =
    roleName === "PROCUREMENT_OFFICER"
      ? {
          email: true,
          inAppAlerts: true,
          lowStockMaterials: true,
          outOfStockMaterials: true,
          newApprovedMaterialRequests: true,
          purchaseOrderApprovalsRejections: true,
          upcomingOrOverdueDeliveries: true,
          damagedOrMissingDeliveryItems: true,
          deliveryReceivedOrPartiallyReceived: true,
        }
      : {
          email: true,
          inAppAlerts: true,
          projectUpdates: true,
          procurementUpdates: true,
          financeAlerts: true,
          workforceAlerts: true,
          incidentAlerts: true,
        };

  return {
    theme: "dark",
    language: "en",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12-hour",
    timeZone: "Africa/Addis_Ababa",
    defaultPage: ROLE_DEFAULT_PAGES[roleName] || "/general-manager/dashboard",
    notifications,
  };
}

export function mergePreferences(defaults, stored) {
  const safeStored = stored && typeof stored === "object" ? stored : {};
  return {
    ...defaults,
    ...safeStored,
    notifications: {
      ...defaults.notifications,
      ...(safeStored.notifications && typeof safeStored.notifications === "object"
        ? safeStored.notifications
        : {}),
    },
  };
}

export function getNotificationSettings(preferences) {
  const notifications =
    preferences && typeof preferences === "object" && preferences.notifications && typeof preferences.notifications === "object"
      ? preferences.notifications
      : {};
  return notifications;
}

export function getPreferenceKeyForCategory(category) {
  return CATEGORY_PREFERENCE_KEYS[String(category || "GENERAL").toUpperCase()] || null;
}

export function isCategoryEnabled(preferences, category) {
  const settings = getNotificationSettings(preferences);
  const key = getPreferenceKeyForCategory(category);
  if (!key) return true;
  return settings[key] !== false;
}

export function isInAppAlertsEnabled(preferences) {
  return getNotificationSettings(preferences).inAppAlerts !== false;
}

export function isEmailEnabled(preferences, category) {
  const settings = getNotificationSettings(preferences);
  if (settings.email === false) return false;
  return isCategoryEnabled(preferences, category);
}

export function getMutedCategories(preferences) {
  const settings = getNotificationSettings(preferences);
  const muted = [];
  for (const [key, categories] of Object.entries(PREFERENCE_KEY_CATEGORIES)) {
    if (settings[key] === false) muted.push(...categories);
  }
  return muted;
}
