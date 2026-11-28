import { STATUS_GROUPS } from "../../../shared/materialRequests/constants.js";

const CATEGORY_KEYWORDS = [
  ["Cement", ["cement", "opc", "concrete"]],
  ["Steel", ["steel", "rebar", "iron"]],
  ["Sand", ["sand", "aggregate"]],
  ["Bricks", ["brick", "block", "hcb"]],
  ["Gravel", ["gravel", "stone"]],
];

export function buildKpis(statusCounts) {
  const byStatus = Object.fromEntries(statusCounts.map((g) => [g.status, g._count._all]));
  const sum = (statuses) => statuses.reduce((n, s) => n + (byStatus[s] || 0), 0);

  return {
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    pending: sum(STATUS_GROUPS.PENDING),
    approved: sum(STATUS_GROUPS.APPROVED),
    rejected: sum(STATUS_GROUPS.REJECTED),
    processing: sum(STATUS_GROUPS.PROCESSING),
    // TODO: placeholder values from the old code. Compute real period-over-period trends.
    trends: { total: "+12%", pending: "0%", approved: "+7%", rejected: "+8%" },
  };
}

export function buildMaterialDistribution(rows) {
  const counts = Object.fromEntries([...CATEGORY_KEYWORDS.map(([name]) => [name, 0]), ["Others", 0]]);

  for (const row of rows) {
    const text = `${row.requestedMaterials || ""} ${(row.items || []).map((i) => i.itemName).join(" ")}`.toLowerCase();
    const hit = CATEGORY_KEYWORDS.find(([, keywords]) => keywords.some((k) => text.includes(k)));
    counts[hit ? hit[0] : "Others"] += 1;
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(counts).map(([name, count]) => ({
    name,
    count,
    percentage: Math.round((count / total) * 100),
  }));
}

export function buildRecentActivity(recent, limit = 5) {
  const activity = [];

  for (const r of recent) {
    const engineer = r.requestedBy?.fullName || "Site Engineer";
    const reviewer = r.reviewedBy?.fullName || "Project Manager";
    const base = { engineer, timestamp: r.reviewedAt || r.createdAt };

    if (r.status === "PENDING") {
      activity.push({ ...base, id: `act-sub-${r.id}`, timestamp: r.createdAt, type: "PENDING",
        message: `Request ${r.requestNumber} is pending approval from you` });
    } else if (["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT"].includes(r.status)) {
      // Approved requests are auto-forwarded, so SENT_TO_PROCUREMENT is how approvals appear now.
      const partial =
        r.status === "PARTIALLY_APPROVED" ||
        (r.items || []).some((i) => i.approvedQuantity != null && Number(i.approvedQuantity) < Number(i.quantity));
      activity.push({ ...base, id: `act-app-${r.id}`, type: "APPROVED",
        message: `Request ${r.requestNumber} ${partial ? "partially " : ""}approved by ${reviewer}` });
    } else if (r.status === "CHANGES_REQUESTED") {
      activity.push({ ...base, id: `act-cr-${r.id}`, type: "CHANGES_REQUESTED",
        message: `Changes requested on ${r.requestNumber} by ${reviewer} - ${r.reviewNotes || "Please revise"}` });
    } else if (r.status === "REJECTED") {
      activity.push({ ...base, id: `act-rej-${r.id}`, type: "REJECTED",
        message: `Request ${r.requestNumber} rejected by ${reviewer} - ${r.reviewNotes || "Insufficient justification"}` });
    }
  }

  return activity.slice(0, limit);
}