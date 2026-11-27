// pages/project-manager/dashboard/PMDashboardPage.jsx
import React from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Building2, CheckSquare, DollarSign } from "lucide-react";
import { Button, PageShell, RefreshButton, StatGrid } from "../../../components/common/index.js";
import { formatETB } from "../../../lib/format.js";
import { usePMDashboard } from "./usePMDashboard.js";
import PendingDecisions from "./PendingDecisions.jsx";
import AttentionProjects from "./AttentionProjects.jsx";
import MilestonesCard from "./MilestonesCard.jsx";
import ProjectPortfolio from "./ProjectPortfolio.jsx";

export default function PMDashboardPage() {
  const navigate = useNavigate();
  const d = usePMDashboard();
  const { metrics, pendingRequests, pendingReports, attention, milestones, projects } = d.view;

  const kpis = [
    {
      title: "Assigned projects",
      value: metrics.assigned,
      subtitle: `${metrics.active} in progress`,
      icon: Building2,
      color: "blue",
      onClick: () => navigate("/project-manager/projects"),
    },
    {
      title: "Needs attention",
      value: metrics.needsAttention,
      subtitle: "Delayed, over budget or on hold",
      icon: AlertTriangle,
      color: metrics.needsAttention > 0 ? "rose" : "slate",
      onClick: () => navigate("/project-manager/schedule"),
    },
    {
      title: "Pending approvals",
      value: metrics.pendingApprovals,
      subtitle: "Requisitions and site reports",
      icon: CheckSquare,
      color: metrics.pendingApprovals > 0 ? "amber" : "slate",
      onClick: () => navigate("/project-manager/material-requests"),
    },
    {
      title: "Budget used",
      value: `${metrics.utilization}%`,
      subtitle: `${formatETB(metrics.spent)} spent`,
      icon: DollarSign,
      color: metrics.utilization > 90 ? "amber" : "emerald",
      onClick: () => navigate("/project-manager/budget"),
    },
  ];

  return (
    <PageShell
      title="Project Management Dashboard"
      actions={
        <>
          <RefreshButton onClick={d.query.reload} loading={d.query.loading} />
          <Button to="/project-manager/projects" icon={Building2}>
            All projects
          </Button>
        </>
      }
      toast={d.toast}
      onDismissToast={d.dismissToast}
      query={d.query}
    >
      <StatGrid items={kpis} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <PendingDecisions
          className="lg:col-span-7"
          requests={pendingRequests}
          reports={pendingReports}
          busy={d.busy}
          onApproveRequest={d.approveRequest}
          onDecideRequest={d.decideRequest}
          onReviewReport={d.reviewReport}
        />
        <div className="space-y-4 lg:col-span-5">
          <AttentionProjects items={attention} />
          <MilestonesCard milestones={milestones} />
        </div>
      </div>

      <ProjectPortfolio projects={projects} />
    </PageShell>
  );
}