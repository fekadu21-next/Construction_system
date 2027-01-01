export function formatCurrency(val, currency = "ETB") {
  return `${currency} ${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatDate(dateStr, options = { month: "short", day: "numeric", year: "numeric" }) {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", options);
  } catch {
    return dateStr;
  }
}

export function getInitials(name = "") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "SE";
  return parts
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Normalize assigned site engineers array for a project.
 * Supports multiple engineers with one designated Lead Site Engineer.
 */
export function getProjectSiteEngineers(project) {
  if (!project) return [];
  const raw = Array.isArray(project.siteEngineers) && project.siteEngineers.length > 0
    ? project.siteEngineers
    : project.siteEngineer
    ? [project.siteEngineer]
    : [];

  const deduped = [];
  const seen = new Set();

  for (const eng of raw) {
    if (!eng) continue;
    if (eng.id === "unassigned" || String(eng.fullName || "").trim().toLowerCase() === "unassigned") {
      continue;
    }
    const key = eng.id || eng.email || eng.fullName;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push({
      ...eng,
      avatar: eng.avatar || getInitials(eng.fullName),
      isLead: Boolean(eng.isLead),
      role: eng.isLead ? "Lead Site Engineer" : eng.role || eng.specialty || "Site Engineer",
    });
  }

  if (deduped.length > 0 && !deduped.some((e) => e.isLead)) {
    deduped[0] = { ...deduped[0], isLead: true, role: "Lead Site Engineer" };
  }

  return deduped.sort((a, b) => Number(b.isLead) - Number(a.isLead));
}

/**
 * Return only the Lead Site Engineer for compact project lists.
 * Falls back to the first assigned engineer, then null when unassigned.
 */
export function getLeadSiteEngineer(project) {
  const engineers = getProjectSiteEngineers(project);
  if (engineers.length === 0) return null;
  return engineers.find((engineer) => engineer.isLead) || engineers[0];
}

/**
 * Filter helpers for PM Overview page
 */
export function filterUpcomingMilestonesOnly(milestones = []) {
  return milestones.filter((m) => {
    if (m.isOverdue) return false;
    if (m.status) {
      return m.status === "UPCOMING";
    }
    return m.completionStatus === "Upcoming";
  });
}

export function filterPendingMaterialRequestsOnly(requests = []) {
  return requests.filter((r) => r.status === "PENDING");
}