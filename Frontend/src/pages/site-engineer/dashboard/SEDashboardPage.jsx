// pages/site-engineer/dashboard/SEDashboardPage.jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, HardHat, ListChecks, Package } from "lucide-react";
import { Button, ConfirmDialog, PageShell, RefreshButton, StatGrid } from "../../../components/common/index.js";
import { useDialogState } from "../../../hooks/useDialogState.js";
import MaterialRequestDrawer from "../../../features/material-requests/components/MaterialRequestDrawer.jsx";
import TaskDetailsDrawer from "../../../features/tasks/components/TaskDetailsDrawer.jsx";
import ActivityDrawer from "../../../features/daily-activities/components/ActivityDrawer.jsx";
import { useSEDashboard } from "./useSEDashboard.js";
import QuickActions from "./QuickActions.jsx";
import TaskList from "./TaskList.jsx";
import SiteAlerts from "./SiteAlerts.jsx";
import RecentUpdates from "./RecentUpdates.jsx";
import UpdateTaskModal from "./UpdateTaskModal.jsx";

export default function SEDashboardPage() {
  const navigate = useNavigate();
  const d = useSEDashboard();
  const dialog = useDialogState();
  const [taskFilter, setTaskFilter] = useState("ALL");
  const { metrics, tasks, alerts, activities, requests } = d.view;

  const edit = (task) => dialog.open("edit-task", task);
  const finish = async (pending) => {
    if (await pending) dialog.close();
  };

  const kpis = [
    {
      title: "Active tasks",
      value: metrics.activeTasks,
      subtitle: "Assigned and in progress",
      icon: ListChecks,
      color: "blue",
      onClick: () => navigate("/site-engineer/tasks"),
    },
    {
      title: "Overdue / blocked",
      value: metrics.attentionTasks,
      subtitle: "Needs immediate action",
      icon: AlertTriangle,
      color: metrics.attentionTasks > 0 ? "rose" : "slate",
      active: taskFilter === "ATTENTION",
      onClick: () => setTaskFilter("ATTENTION"),
    },
    {
      title: "Material requests",
      value: metrics.pendingRequests,
      subtitle: "Awaiting PM review",
      icon: Package,
      color: metrics.pendingRequests > 0 ? "amber" : "slate",
      onClick: () => navigate("/site-engineer/material-requests"),
    },
    {
      title: "Assigned projects",
      value: metrics.assignedProjects,
      subtitle: "Active project sites",
      icon: HardHat,
      color: "emerald",
      onClick: () => navigate("/site-engineer/projects"),
    },
  ];

  return (
    <PageShell
      title="Site Engineer Operations"
      subtitle="Daily site execution, tasks and field requisitions"
      actions={<RefreshButton onClick={d.query.reload} loading={d.query.loading} />}
      toast={d.toast}
      onDismissToast={d.dismissToast}
      query={d.query}
    >
      <StatGrid items={kpis} />
      <QuickActions />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <TaskList
          className="lg:col-span-7"
          tasks={tasks}
          filter={taskFilter}
          onFilter={setTaskFilter}
          onView={(task) => dialog.open("task", task)}
          onEdit={edit}
          onSignoff={(task) => dialog.open("signoff", task)}
        />
        <div className="space-y-4 lg:col-span-5">
          <SiteAlerts alerts={alerts} onEditTask={edit} onViewRequest={(r) => dialog.open("request", r)} />
          <RecentUpdates
            activities={activities}
            requests={requests}
            onViewActivity={(a) => dialog.open("activity", a)}
            onViewRequest={(r) => dialog.open("request", r)}
          />
        </div>
      </div>

      {dialog.type === "edit-task" && (
        <UpdateTaskModal
          key={dialog.item.id}
          task={dialog.item}
          submitting={d.busy}
          onClose={dialog.close}
          onSubmit={(payload) => finish(d.saveTaskProgress(dialog.item, payload))}
        />
      )}

      <ConfirmDialog
        isOpen={dialog.type === "signoff"}
        type="info"
        title="Submit for sign-off?"
        message={
          dialog.item ? `“${dialog.item.name}” is at ${dialog.item.progress}%. It will be sent to the project manager for verification.` : ""
        }
        confirmLabel="Submit"
        loading={d.busy}
        onClose={dialog.close}
        onConfirm={() => finish(d.submitForSignoff(dialog.item))}
      />

      <TaskDetailsDrawer
        task={dialog.type === "task" ? dialog.item : null}
        onClose={dialog.close}
        actions={<Button onClick={() => edit(dialog.item)}>Update progress</Button>}
      />
      <ActivityDrawer activity={dialog.type === "activity" ? dialog.item : null} onClose={dialog.close} />
      <MaterialRequestDrawer request={dialog.type === "request" ? dialog.item : null} onClose={dialog.close} />
    </PageShell>
  );
}