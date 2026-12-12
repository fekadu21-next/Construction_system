function getInitials(name = "") {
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
 * Normalize assigned site engineers for a project across projectSiteEngineers,
 * legacy project.siteEngineer, and milestone/report fallbacks.
 * Guarantees at most one Lead Site Engineer sorted first.
 */
export function normalizeProjectSiteEngineers(project) {
  const byId = new Map();

  const addEngineer = (user, { isLead = false, specialty = null, assignedAt = null } = {}) => {
    if (!user || !user.id) return;
    const existing = byId.get(user.id);
    if (existing) {
      if (isLead && !existing.isLead) {
        existing.isLead = true;
        existing.role = "Lead Site Engineer";
      }
      if (specialty && !existing.specialty) {
        existing.specialty = specialty;
      }
      return;
    }

    byId.set(user.id, {
      id: user.id,
      fullName: user.fullName || "Site Engineer",
      email: user.email || "",
      phone: user.phone || "—",
      profilePhotoUrl: user.profilePhotoUrl || null,
      isLead: Boolean(isLead),
      specialty: specialty || (isLead ? "Lead Site Engineer" : "Site Engineer"),
      role: isLead ? "Lead Site Engineer" : specialty || "Site Engineer",
      avatar: getInitials(user.fullName),
      assignedAt: assignedAt || null,
    });
  };

  if (Array.isArray(project?.projectSiteEngineers)) {
    for (const assignment of project.projectSiteEngineers) {
      if (assignment?.siteEngineer) {
        addEngineer(assignment.siteEngineer, {
          isLead: Boolean(assignment.isLead),
          specialty: assignment.specialty || null,
          assignedAt: assignment.assignedAt || null,
        });
      }
    }
  }

  if (project?.siteEngineer) {
    const hasLeadAlready = Array.from(byId.values()).some((e) => e.isLead);
    addEngineer(project.siteEngineer, {
      isLead: !hasLeadAlready,
    });
  }

  // Activity assignees are project site engineers too — include them so the
  // project view never hides engineers who only appear on activity teams.
  if (Array.isArray(project?.activities)) {
    for (const activity of project.activities) {
      for (const assignee of activity?.assignees || []) {
        if (assignee?.siteEngineer) {
          addEngineer(assignee.siteEngineer);
        }
      }
    }
  }

  if (byId.size === 0) {
    if (Array.isArray(project?.milestones)) {
      for (const m of project.milestones) {
        if (m?.assignedEngineer) {
          addEngineer(m.assignedEngineer, { isLead: byId.size === 0 });
        }
      }
    }
    if (Array.isArray(project?.progressReports)) {
      for (const r of project.progressReports) {
        if (r?.siteEngineer) {
          addEngineer(r.siteEngineer, { isLead: byId.size === 0 });
        }
      }
    }
  }

  const list = Array.from(byId.values());
  if (list.length > 0 && !list.some((e) => e.isLead)) {
    list[0].isLead = true;
    list[0].role = "Lead Site Engineer";
  }

  list.sort((a, b) => Number(b.isLead) - Number(a.isLead));
  return list;
}
