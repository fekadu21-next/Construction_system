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
  if (link.startsWith("/site-engineer")) return link;
  const category = String(n.category || "").toUpperCase();
  const checkpoint = String(n.checkpoint || "");

  if (category === "EQUIPMENT" || EQUIPMENT_CHECKPOINTS.includes(checkpoint)) {
    return "/site-engineer/equipment";
  }
  if (MATERIAL_CATEGORIES.has(category) || MATERIAL_CHECKPOINTS.includes(checkpoint)) {
    return "/site-engineer/material-tracking";
  }
  if (["WORKFORCE", "ATTENDANCE", "LEAVE", "LABOR"].includes(category)) {
    return "/site-engineer/workforce";
  }
  if (["PROGRESS_REPORTS", "PROJECTS", "SCHEDULE"].includes(category)) {
    return "/site-engineer/activities";
  }
  return link.startsWith("/") ? link : null;
};

export default function NotificationsPage() {
  return (
    <NotificationCenter
      title="Notifications & Site Alerts"
      subtitle="Field alerts for task assignments, material and equipment requests, site reports, and review feedback."
      settingsPath="/site-engineer/settings"
      accent="#0ea5e9"
      resolveLink={resolveLink}
    />
  );
}
