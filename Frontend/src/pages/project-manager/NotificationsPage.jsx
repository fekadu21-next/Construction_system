import NotificationCenter from "../../components/NotificationCenter.jsx";

const MATERIAL_CATEGORIES = new Set([
  "MATERIALS",
  "MATERIAL",
  "MATERIAL_REQUESTS",
  "INVENTORY",
  "RESOURCE_REQUESTS",
]);

const MATERIAL_CHECKPOINTS = [
  "lowStockMaterials",
  "outOfStockMaterials",
  "newApprovedMaterialRequests",
  "materialRequestUpdates",
  "purchaseOrderApprovalsRejections",
  "upcomingOrOverdueDeliveries",
  "damagedOrMissingDeliveryItems",
  "deliveryReceivedOrPartiallyReceived",
  "storeIssuanceReturns",
];

const EQUIPMENT_CHECKPOINTS = [
  "equipmentRequests",
  "equipmentDispatch",
  "equipmentReturns",
  "rentalExpiryReminders",
  "equipmentMaintenance",
];

const resolveLink = (n) => {
  const link = String(n.link || "");
  if (link.startsWith("/project-manager")) return link;
  const category = String(n.category || "").toUpperCase();
  const checkpoint = String(n.checkpoint || "");

  if (category === "EQUIPMENT" || EQUIPMENT_CHECKPOINTS.includes(checkpoint)) {
    return "/project-manager/equipment";
  }
  if (MATERIAL_CATEGORIES.has(category) || MATERIAL_CHECKPOINTS.includes(checkpoint)) {
    return "/project-manager/materials";
  }
  if (["BUDGET", "FINANCE", "FINANCIAL", "LABOR_COSTS"].includes(category)) {
    return "/project-manager/budget";
  }
  if (["WORKFORCE", "ATTENDANCE", "LEAVE", "LABOR"].includes(category)) {
    return "/project-manager/workforce";
  }
  if (["SCHEDULE", "PROJECTS"].includes(category)) {
    return "/project-manager/schedule";
  }
  if (["PROGRESS_REPORTS"].includes(category)) {
    return "/project-manager/site-reports";
  }
  return link.startsWith("/") ? link : null;
};

export default function NotificationsPage() {
  return (
    <NotificationCenter
      title="Notifications & Alerts"
      subtitle="Project updates, material and equipment requests, approvals, deliveries, and budget alerts for your projects."
      settingsPath="/project-manager/settings"
      accent="#2563eb"
      resolveLink={resolveLink}
    />
  );
}
