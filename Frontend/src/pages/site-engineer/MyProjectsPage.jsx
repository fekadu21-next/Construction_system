import React from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, CheckCircle2, Clock, HardHat } from "lucide-react";
import { PageShell, RefreshButton, StatGrid } from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import SEViewProjectModal from "../../components/project/SEViewProjectModal.jsx";
import ProjectTable from "./my-projects/ProjectTable.jsx";
import { useMyProjects } from "./my-projects/useMyProjects.js";

const DESTINATIONS = {
  activities: "/site-engineer/activities",
  reports: "/site-engineer/reports",
  materials: "/site-engineer/materials",
  equipment: "/site-engineer/equipment",
};

export default function SEMyProjectsPage() {
  const navigate = useNavigate();
  const { selectedProjectId, selectProject } = useProjectContext();
  const m = useMyProjects();

  const openProject = (row, next) => {
    selectProject(row.id);
    next(row);
  };

  const stats = m.statistics;
  const cards = [
    {
      title: "Total projects",
      value: stats.total,
      subtitle: "Assigned contracts",
      icon: HardHat,
      color: "blue",
      active: m.statusFilter === "ALL",
      onClick: () => m.setStatusFilter("ALL"),
    },
    {
      title: "In progress",
      value: stats.active,
      subtitle: "Under construction",
      icon: Clock,
      color: "emerald",
      active: m.statusFilter === "IN_PROGRESS",
      onClick: () => m.setStatusFilter("IN_PROGRESS"),
    },
    {
      title: "Planned",
      value: stats.planned,
      subtitle: "Mobilisation & pre-start",
      icon: Calendar,
      color: "blue",
      active: m.statusFilter === "PLANNED",
      onClick: () => m.setStatusFilter("PLANNED"),
    },
    {
      title: "Completed",
      value: stats.completed,
      subtitle: "Finished deliverables",
      icon: CheckCircle2,
      color: "emerald",
      active: m.statusFilter === "COMPLETED",
      onClick: () => m.setStatusFilter("COMPLETED"),
    },
  ];

  const tableActions = {
    activeProjectId: selectedProjectId,
    onSelect: (row) => selectProject(row.id),
    onView: (row) => openProject(row, m.openDetails),
    onNavigate: (row, key) => openProject(row, () => navigate(DESTINATIONS[key])),
  };

  const detail = m.detail;

  return (
    <PageShell
      title="My Projects"
      subtitle="Your assigned construction sites with quick access to activities, reports, materials, and equipment."
      actions={<RefreshButton onClick={m.query.reload} loading={m.query.loading} label="Refresh sites" />}
      query={m.query}
    >
      <StatGrid items={cards} />
      <ProjectTable
        projects={m.projects}
        loading={m.query.loading}
        error={m.query.error}
        onRetry={m.query.reload}
        statusFilter={m.statusFilter}
        onStatusChange={m.setStatusFilter}
        actions={tableActions}
      />

      <SEViewProjectModal
        isOpen={Boolean(detail.project)}
        onClose={m.closeDetails}
        project={detail.data || detail.project}
        loading={detail.loading}
      />
    </PageShell>
  );
}