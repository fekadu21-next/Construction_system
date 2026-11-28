import React from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Building2, CheckCircle2, Clock } from "lucide-react";
import { PageShell, RefreshButton, StatGrid } from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useDialogState } from "../../hooks/useDialogState.js";
import PMViewProjectModal from "../../components/project/PMViewProjectModal.jsx";
import ProjectTable from "./my-projects/ProjectTable.jsx";
import { RequestEngineerModal, UpdateStatusModal } from "./my-projects/ProjectDialogs.jsx";
import { useMyProjects } from "./my-projects/useMyProjects.js";

export default function PMMyProjectsPage() {
  const navigate = useNavigate();
  const { selectedProjectId, selectProject } = useProjectContext();
  const m = useMyProjects();
  const dialog = useDialogState();

  const openProject = (row, next) => {
    selectProject(row.id);
    next(row);
  };

  const viewProject = (row) => openProject(row, m.openDetails);
  const updateStatus = (row) => openProject(row, (project) => dialog.open("status", project));
  const requestEngineer = (row) => openProject(row, (project) => dialog.open("engineer", project));

  const submitStatus = async (values) => {
    if (await m.updateStatus(dialog.item, values)) dialog.close();
  };
  const submitEngineer = async (values) => {
    if (await m.requestEngineer(dialog.item, values)) dialog.close();
  };

  const stats = m.statistics;
  const cards = [
    {
      title: "Total projects",
      value: stats.total,
      subtitle: "Assigned to you",
      icon: Building2,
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
      title: "Delayed",
      value: stats.delayed,
      subtitle: "Behind schedule",
      icon: AlertTriangle,
      color: stats.delayed > 0 ? "rose" : "slate",
      active: m.statusFilter === "DELAYED",
      onClick: () => m.setStatusFilter("DELAYED"),
    },
    {
      title: "Completed",
      value: stats.completed,
      subtitle: "Closed or handed over",
      icon: CheckCircle2,
      color: "blue",
      active: m.statusFilter === "COMPLETED",
      onClick: () => m.setStatusFilter("COMPLETED"),
    },
  ];

  const tableActions = {
    activeProjectId: selectedProjectId,
    onSelect: (row) => selectProject(row.id),
    onView: viewProject,
    onUpdateStatus: updateStatus,
    onRequestEngineer: requestEngineer,
    onOpenActivities: (row) => openProject(row, () => navigate("/project-manager/schedule?tab=activities")),
    onOpenSchedule: (row) => openProject(row, () => navigate("/project-manager/schedule")),
  };

  const detail = m.detail;

  return (
    <PageShell
      title="My Projects"
      subtitle="Monitor your portfolio, keep project status current, and jump into each site's schedule."
      actions={<RefreshButton onClick={m.query.reload} loading={m.query.loading} />}
      toast={m.toast}
      onDismissToast={m.dismissToast}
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

      <PMViewProjectModal
        isOpen={Boolean(detail.project)}
        onClose={m.closeDetails}
        project={detail.data || detail.project}
        loading={detail.loading}
      />

      {dialog.type === "status" && (
        <UpdateStatusModal
          key={dialog.item.id}
          isOpen
          project={dialog.item}
          submitting={m.busy}
          onClose={dialog.close}
          onSubmit={submitStatus}
        />
      )}

      {dialog.type === "engineer" && (
        <RequestEngineerModal
          key={dialog.item.id}
          isOpen
          project={dialog.item}
          submitting={m.busy}
          onClose={dialog.close}
          onSubmit={submitEngineer}
        />
      )}
    </PageShell>
  );
}