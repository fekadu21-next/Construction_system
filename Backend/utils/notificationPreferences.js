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

// ---------------------------------------------------------------------------
// Procurement Settings checkpoints (fine-grained, per-user toggles).
// A checkpoint is stamped onto every procurement notification at creation
// (explicitly by the creating service, or derived from title/message/link).
// Unchecking a checkpoint in Procurement Settings then reliably stops those
// alerts for that user — in-app list, SSE popups AND email — while other
// users (SE/PM/GM) keep their own settings. Keys mirror the checkboxes on
// Frontend/src/pages/procurement/SettingsPage.jsx.
// ---------------------------------------------------------------------------
export const PROCUREMENT_CHECKPOINTS = {
  // Materials section
  lowStockMaterials: "materials",
  outOfStockMaterials: "materials",
  newApprovedMaterialRequests: "materials",
  materialRequestUpdates: "materials",
  purchaseOrderApprovalsRejections: "materials",
  upcomingOrOverdueDeliveries: "materials",
  damagedOrMissingDeliveryItems: "materials",
  deliveryReceivedOrPartiallyReceived: "materials",
  storeIssuanceReturns: "materials",
  // Equipment section (rented + company-owned share request/dispatch flow)
  equipmentRequests: "equipment",
  equipmentDispatch: "equipment",
  equipmentReturns: "equipment",
  rentalExpiryReminders: "equipment",
  equipmentMaintenance: "equipment",
};

export const PROCUREMENT_CHECKPOINT_KEYS = Object.keys(PROCUREMENT_CHECKPOINTS);

export const MATERIAL_CHECKPOINT_KEYS = PROCUREMENT_CHECKPOINT_KEYS.filter(
  (key) => PROCUREMENT_CHECKPOINTS[key] === "materials"
);
export const EQUIPMENT_CHECKPOINT_KEYS = PROCUREMENT_CHECKPOINT_KEYS.filter(
  (key) => PROCUREMENT_CHECKPOINTS[key] === "equipment"
);

export function deriveCheckpoint({ title = "", message = "", category = "GENERAL", link = "" } = {}) {
  const text = `${title} ${message}`.toLowerCase();
  const target = String(link || "").toLowerCase();
  const cat = String(category || "GENERAL").toUpperCase();
  const equipmentContext =
    cat === "EQUIPMENT" || /equipment|unit|machinery|excavator|crane|loader/.test(text) || target.includes("equipment");

  if (/returned to store|return to store|unused materials returned/.test(text)) return "storeIssuanceReturns";
  if (equipmentContext && /off-hire|off hire|returned to (the )?yard|received back|unit returned|off-hired/.test(text)) {
    return "equipmentReturns";
  }
  if (equipmentContext && /rental.*(expir|ends|ending|due)|lease expir|contract.*expir/.test(text)) {
    return "rentalExpiryReminders";
  }
  if (equipmentContext && /maintenance|workshop|repair due/.test(text)) return "equipmentMaintenance";
  if (equipmentContext && /dispatched|dispatch ref|deployed|allocated|rented unit|mobilis|mobiliz/.test(text)) {
    return "equipmentDispatch";
  }
  if (/(damaged|missing|discrepancy|shortage)/.test(text) && /(deliver|receiv|grn|inspection|gate)/.test(text)) {
    return "damagedOrMissingDeliveryItems";
  }
  if (/(in transit|expected delivery|overdue deliver|upcoming deliver|delivery due|shipment)/.test(text)) {
    return "upcomingOrOverdueDeliveries";
  }
  if (/(goods received|received at gate|\bgrn\b|partially received|delivery received|edin|equipment received|materials received)/.test(text)) {
    return "deliveryReceivedOrPartiallyReceived";
  }
  if (target.includes("purchase-orders") || /purchase order|\bpo-\d|\brent-\d|\bmob-\d/.test(text)) {
    return "purchaseOrderApprovalsRejections";
  }
  if (/(store issue|\bsiv\b|issued from (warehouse )?stock|gate pass)/.test(text)) return "storeIssuanceReturns";
  if (/out of stock|zero stock|stock exhausted/.test(text)) return "outOfStockMaterials";
  if (/low stock|below (the )?(reorder|minimum|safety)|reorder (point|level|threshold)/.test(text)) {
    return "lowStockMaterials";
  }
  if (equipmentContext && (/request|requisition|fulfil|fulfill|rejected|completed/.test(text) || cat === "EQUIPMENT")) {
    return "equipmentRequests";
  }
  if (["MATERIAL_REQUESTS", "MATERIALS", "MATERIAL", "INVENTORY", "RESOURCE_REQUESTS"].includes(cat)) {
    if (/approved/.test(text)) return "newApprovedMaterialRequests";
    return "materialRequestUpdates";
  }
  if (target.includes("/procurement/material-requests")) {
    return equipmentContext ? "equipmentRequests" : "materialRequestUpdates";
  }
  return null;
}

export function getMutedCheckpoints(preferences) {
  const settings = getNotificationSettings(preferences);
  return PROCUREMENT_CHECKPOINT_KEYS.filter((key) => settings[key] === false);
}

export function isCheckpointEnabled(preferences, checkpoint) {
  if (!checkpoint) return true;
  return getNotificationSettings(preferences)[checkpoint] !== false;
}

export function isNotificationEnabled(preferences, notification) {
  if (!notification) return true;
  return (
    isCategoryEnabled(preferences, notification.category) &&
    isCheckpointEnabled(preferences, notification.checkpoint)
  );
}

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
          materialRequestUpdates: true,
          storeIssuanceReturns: true,
          equipmentRequests: true,
          equipmentDispatch: true,
          equipmentReturns: true,
          rentalExpiryReminders: true,
          equipmentMaintenance: true,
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
    reorderThresholdBuffer: "15",
    rentalExpiryReminderDays: "2",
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

export function isEmailEnabled(preferences, category, checkpoint = null) {
  const settings = getNotificationSettings(preferences);
  if (settings.email === false) return false;
  return isCategoryEnabled(preferences, category) && isCheckpointEnabled(preferences, checkpoint);
}

export function getMutedCategories(preferences) {
  const settings = getNotificationSettings(preferences);
  const muted = [];
  for (const [key, categories] of Object.entries(PREFERENCE_KEY_CATEGORIES)) {
    if (settings[key] === false) muted.push(...categories);
  }
  return muted;
}
