import { notificationService } from "../../notificationService.js";

// Notifications are best-effort and sent AFTER the DB transaction commits.
// A failure is logged, never thrown, and never rolls back the request.
async function send(payload) {
  try {
    await notificationService.createNotification(payload);
  } catch (err) {
    console.warn(`[material-request] notification failed (${payload.category}):`, err.message);
  }
}

const truncate = (text, max = 50) => (text.length > max ? `${text.slice(0, max)}...` : text);

const ENGINEER_DECISION = {
  APPROVED: {
    title: "Material Request Approved",
    type: "SUCCESS",
    message: (n) => `Your request ${n} has been approved and forwarded to Procurement.`,
  },
  PARTIALLY_APPROVED: {
    title: "Material Request Partially Approved",
    type: "WARNING",
    message: (n) => `Your request ${n} has been partially approved and forwarded to Procurement.`,
  },
  CHANGES_REQUESTED: {
    title: "Changes Requested on Material Request",
    type: "WARNING",
    message: (n, notes) => `Project Manager requested changes on ${n}: ${notes}`,
  },
  REJECTED: {
    title: "Material Request Rejected",
    type: "ERROR",
    message: (n, notes) => `Your request ${n} was rejected by the PM: ${notes}`,
  },
};

export const materialRequestNotifications = {
  /** SE -> PM when a request is submitted or resubmitted */
  async toProjectManager({ projectManagerId, projectName, requestNumber, summary = "", resubmitted = false }) {
    if (!projectManagerId) return;
    await send({
      recipientUserId: projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: resubmitted ? `Material Request Updated: ${requestNumber}` : `Material Request: ${requestNumber}`,
      message: resubmitted
        ? `Site Engineer updated and resubmitted requisition for ${projectName}.`
        : `Site Engineer submitted requisition for '${truncate(summary)}' on ${projectName}.`,
      type: resubmitted ? "INFO" : "WARNING",
      category: "MATERIAL_REQUESTS",
      link: "/project-manager/material-requests",
    });
  },

  /** PM -> SE after a decision */
  async toSiteEngineer({ request, decision, notes }) {
    const cfg = ENGINEER_DECISION[decision];
    if (!cfg) return;
    await send({
      recipientUserId: request.requestedById,
      recipientRole: "SITE_ENGINEER",
      title: cfg.title,
      message: cfg.message(request.requestNumber, notes),
      type: cfg.type,
      category: "MATERIAL",
      link: "/site-engineer/material-requests",
    });
  },

  /** System -> Procurement when the request is auto-forwarded */
  async toProcurement({ recipients, request, decision }) {
    await Promise.all(
      recipients.map((user) =>
        send({
          recipientUserId: user.id,
          recipientRole: user.role?.name || "PROCUREMENT_OFFICER",
          title: "New Material Requisition for Procurement",
          message: `Requisition ${request.requestNumber} for ${request.project.projectName} was ${decision
            .toLowerCase()
            .replace(/_/g, " ")} by PM and is ready for purchase order creation.`,
          type: "INFO",
          category: "PROCUREMENT",
          link: "/procurement/material-requests",
        })
      )
    );
  },
};