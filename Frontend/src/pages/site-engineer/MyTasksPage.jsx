import React from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, ClipboardList, Clock, Eye, Layers, Play, RotateCcw, Send, TrendingUp } from "lucide-react";
import {
  Button,
  DataTable,
  DecisionModal,
  PageShell,
  RefreshButton,
  StatGrid,
  SummaryLine,
  Tabs,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useDialogState } from "../../hooks/useDialogState.js";
import { useServiceAction } from "../../hooks/useServiceAction.js";
import { useToast } from "../../hooks/useToast.js";
import { PRIORITY_FILTER_OPTIONS, SE_TABS } from "../../features/tasks/constants.js";
import { buildTaskColumns } from "../../features/tasks/components/taskColumns.jsx";
import TaskDetailsDrawer from "../../features/tasks/components/TaskDetailsDrawer.jsx";
import LogWorkModal from "../../features/tasks/se/LogWorkModal.jsx";
import { useEngineerActions } from "../../features/tasks/se/useEngineerActions.js";
import { useMyActivities } from "../../features/tasks/se/useMyActivities.js";
import { SUBMIT_MIN_PROGRESS } from "../../lib/schedule.js";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

const loadHistory = (taskId) => siteEngineerService.getTaskProgressHistory(taskId);

export default function SEMyActivitiesPage() {
  const [params, setParams] = useSearchParams();
  const { projects } = useProjectContext();
  const list = useMyActivities();
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({ toast: show, onDone: list.query.reload });
  const act = useEngineerActions(run);
  const dialog = useDialogState();

  const requested = params.get("tab");
  const activeTab = SE_TABS.find((t) => t.id === requested) ?? SE_TABS[0];
  const setTab = (id) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", id);
        return next;
      },
      { replace: true }
    );
  const finish = async (pending) => {
    if (await pending) dialog.close();
  };

  const renderActions = (task) => (
    <>
      <Button variant="outline" size="sm" icon={Eye} aria-label={`View ${task.name}`} onClick={() => dialog.open("view", task)} />

      {task.stage === "PENDING_ACCEPTANCE" && (
        <>
          <Button variant="success" size="sm" icon={Check} disabled={busy} onClick={() => act.accept(task)}>
            Accept
          </Button>
          <Button variant="outline-danger" size="sm" disabled={busy} onClick={() => dialog.open("reject", task)}>
            Reject
          </Button>
        </>
      )}

      {task.stage === "ACCEPTED" && (
        <Button size="sm" icon={Play} disabled={busy} onClick={() => act.start(task)}>
          Start
        </Button>
      )}

      {task.stage === "IN_PROGRESS" && (
        <>
          <Button size="sm" icon={ClipboardList} onClick={() => dialog.open("log", task)}>
            Log work
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Send}
            disabled={task.progress < SUBMIT_MIN_PROGRESS}
            title={task.progress < SUBMIT_MIN_PROGRESS ? `Reach ${SUBMIT_MIN_PROGRESS}% progress to submit` : undefined}
            onClick={() => dialog.open("submit", task)}
          >
            Submit
          </Button>
        </>
      )}

      {task.stage === "REVISION_REQUESTED" && (
        <Button variant="warning" size="sm" icon={RotateCcw} disabled={busy} onClick={() => act.resume(task)}>
          Continue work
        </Button>
      )}
    </>
  );

  const { kpis } = list;
  const tabs = SE_TABS.map((t) => ({ id: t.id, label: t.label, count: list.byTab[t.id].length }));

  return (
    <PageShell
      title="My Activities"
      subtitle="Accept, carry out and report your assigned site work"
      actions={<RefreshButton onClick={list.query.reload} loading={list.query.loading} />}
      toast={toast}
      onDismissToast={dismiss}
      query={list.query}
    >
      <StatGrid
        items={[
          { title: "Assigned", value: kpis.total, subtitle: "Open and completed", icon: Layers, color: "blue" },
          { title: "To accept", value: kpis.toAccept, subtitle: "Waiting for you", icon: Clock, color: kpis.toAccept > 0 ? "amber" : "slate", onClick: () => setTab("pending") },
          { title: "In progress", value: kpis.active, subtitle: "Being executed", icon: TrendingUp, color: "emerald", onClick: () => setTab("in_progress") },
          { title: "Overdue", value: kpis.overdue, subtitle: "Past the due date", icon: AlertTriangle, color: kpis.overdue > 0 ? "rose" : "slate" },
        ]}
      />

      <Tabs label="Activity status" tabs={tabs} activeTab={activeTab.id} onChange={setTab} />

      <DataTable
        title={activeTab.label}
        columns={buildTaskColumns({ role: "se", renderActions })}
        data={list.byTab[activeTab.id]}
        searchPlaceholder="Search activities, projects, milestones..."
        searchFields={["name", "projectName", "milestoneName"]}
        defaultSortKey="dueDate"
        emptyTitle={activeTab.empty}
        emptyDescription="Activities that match this status will appear here."
        onRowClick={(task) => dialog.open("view", task)}
        filters={[
          {
            id: "project",
            label: "Project",
            value: list.projectId,
            options: [
              { value: "ALL", label: "All projects" },
              ...projects.map((p) => ({ value: p.id, label: p.projectName ?? p.name })),
            ],
            onChange: list.setProjectId,
          },
          { id: "priority", label: "Priority", value: list.priority, options: PRIORITY_FILTER_OPTIONS, onChange: list.setPriority },
        ]}
      />

      {dialog.type === "reject" && (
        <DecisionModal
          key={dialog.item.id}
          title="Reject assignment"
          subtitle={dialog.item.name}
          notesLabel="Reason"
          notesRequired
          notesPlaceholder="Give the technical, logistical or schedule reason. The project manager will read it and reassign the work."
          submitLabel="Confirm rejection"
          submitting={busy}
          onClose={dialog.close}
          onSubmit={({ notes }) => finish(act.reject(dialog.item, notes))}
        />
      )}

      {dialog.type === "submit" && (
        <DecisionModal
          key={dialog.item.id}
          title="Submit for completion review"
          summary={
            <>
              <SummaryLine label="Activity">{dialog.item.name}</SummaryLine>
              <SummaryLine label="Progress">{dialog.item.progress}%</SummaryLine>
            </>
          }
          notesLabel="Completion notes"
          notesPlaceholder="Work completed, test results and sign-offs the project manager should check..."
          submitLabel="Submit for review"
          submitting={busy}
          onClose={dialog.close}
          onSubmit={({ notes }) => finish(act.submitForReview(dialog.item, notes))}
        />
      )}

      {dialog.type === "log" && (
        <LogWorkModal
          key={dialog.item.id}
          task={dialog.item}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(entry) => finish(act.logWork(dialog.item, entry))}
        />
      )}

      <TaskDetailsDrawer
        task={dialog.type === "view" ? dialog.item : null}
        loadHistory={loadHistory}
        onClose={dialog.close}
      />
    </PageShell>
  );
}