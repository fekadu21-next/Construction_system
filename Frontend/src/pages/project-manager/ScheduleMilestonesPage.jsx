import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, AlertTriangle, CheckCircle2, Layers, Plus, ShieldCheck, TrendingUp } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  DecisionModal,
  EmptyState,
  PageShell,
  ProjectFilter,
  RefreshButton,
  StatGrid,
  SummaryLine,
  Tabs,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useDialogState } from "../../hooks/useDialogState.js";
import { useServiceAction } from "../../hooks/useServiceAction.js";
import { useToast } from "../../hooks/useToast.js";
import MilestoneDrawer from "../../features/milestones/components/MilestoneDrawer.jsx";
import MilestoneFormModal from "../../features/milestones/components/MilestoneFormModal.jsx";
import ScheduleTimeline from "../../features/milestones/components/ScheduleTimeline.jsx";
import TaskDetailsDrawer from "../../features/tasks/components/TaskDetailsDrawer.jsx";
import ActivityFormModal from "../../features/tasks/pm/ActivityFormModal.jsx";
import ReassignModal from "../../features/tasks/pm/ReassignModal.jsx";
import { canReviewActivity } from "../../lib/schedule.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import ActivitiesTab from "./schedule/ActivitiesTab.jsx";
import MilestonesTab from "./schedule/MilestonesTab.jsx";
import { useSchedule } from "./schedule/useSchedule.js";
import { useScheduleActions } from "./schedule/useScheduleActions.js";

const TABS = ["milestones", "activities", "timeline"];
const loadHistory = (taskId) => projectManagerService.getActivityProgressHistory(taskId);
// Drawers show the latest data after a reload, not the snapshot from when they opened.
const fresh = (list, item) => list.find((x) => x.id === item?.id) ?? null;

export default function PMScheduleMilestonesPage({ defaultTab = "milestones" }) {
  const [params, setParams] = useSearchParams();
  const { projects, selectedProjectId, loadingProjects } = useProjectContext();

  // The URL is the source of truth: it keeps dashboard links working and survives refresh.
  const projectId = params.get("projectId") || selectedProjectId || projects[0]?.id || "";
  const requestedTab = params.get("tab");
  const tab = TABS.includes(requestedTab) ? requestedTab : defaultTab;
  const patchParams = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([key, value]) => next.set(key, value));
        return next;
      },
      { replace: true }
    );

  const s = useSchedule(projectId);
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({ toast: show, onDone: s.query.reload });
  const act = useScheduleActions(run, projectId);
  const dialog = useDialogState();
  const [stageFilter, setStageFilter] = useState("ALL");

  const finish = async (pending) => {
    if (await pending) dialog.close();
  };
  const showActivities = (filter) => {
    setStageFilter(filter);
    patchParams({ tab: "activities" });
  };

  const milestoneActions = {
    view: (m) => dialog.open("view-milestone", m),
    edit: (m) => dialog.open("milestone-form", m),
    verify: (m) => dialog.open("verify", m),
    remove: (m) => dialog.open("delete-milestone", m),
  };
  const activityActions = {
    view: (a) => dialog.open("view-activity", a),
    edit: (a) => dialog.open("activity-form", { activity: a, milestoneId: a.milestoneId }),
    review: (a) => dialog.open("review", a),
    reassign: (a) => dialog.open("reassign", a),
    remove: (a) => dialog.open("delete-activity", a),
  };

  const k = s.kpis;
  const kpis =
    tab === "milestones"
      ? [
          { title: "Milestones", value: k.milestones.total, subtitle: "In this project", icon: Layers, color: "blue" },
          { title: "Completed", value: k.milestones.completed, subtitle: "Verified complete", icon: CheckCircle2, color: "emerald" },
          { title: "To verify", value: k.milestones.toVerify, subtitle: "Completion reported", icon: ShieldCheck, color: k.milestones.toVerify > 0 ? "amber" : "slate" },
          { title: "Behind schedule", value: k.milestones.behind, subtitle: "Past the target date", icon: AlertTriangle, color: k.milestones.behind > 0 ? "rose" : "slate" },
        ]
      : [
          { title: "Activities", value: k.activities.total, subtitle: "In this project", icon: Layers, color: "blue" },
          { title: "In progress", value: k.activities.active, subtitle: "Being executed", icon: TrendingUp, color: "emerald", onClick: () => showActivities("IN_PROGRESS") },
          { title: "Needs your action", value: k.activities.needsAction, subtitle: "Review or reassign", icon: AlertCircle, color: k.activities.needsAction > 0 ? "amber" : "slate", onClick: () => showActivities("NEEDS_ACTION") },
          { title: "Overdue", value: k.activities.overdue, subtitle: "Past the due date", icon: AlertTriangle, color: k.activities.overdue > 0 ? "rose" : "slate", onClick: () => showActivities("OVERDUE") },
        ];

  const tabs = [
    { id: "milestones", label: "Milestones", count: s.milestones.length },
    { id: "activities", label: "Activities", count: s.activities.length },
    { id: "timeline", label: "Timeline" },
  ];

  const viewingMilestone = dialog.type === "view-milestone" ? fresh(s.milestones, dialog.item) : null;
  const viewingActivity = dialog.type === "view-activity" ? fresh(s.activities, dialog.item) : null;
  const noMilestones = s.milestones.length === 0;
  const project = projects.find((p) => p.id === projectId);

  return (
    <PageShell
      title="Schedule & Milestones"
      subtitle={project?.projectName}
      actions={
        <>
          <ProjectFilter
            projects={projects}
            value={projectId}
            onChange={(value) => patchParams({ projectId: value })}
            includeAll={false}
            label="Project"
            className="font-bold"
          />
          <RefreshButton onClick={s.query.reload} loading={s.query.loading} />
          {tab === "milestones" ? (
            <Button icon={Plus} disabled={!projectId} onClick={() => dialog.open("milestone-form", null)}>
              New milestone
            </Button>
          ) : (
            <Button
              icon={Plus}
              disabled={!projectId || noMilestones}
              title={noMilestones ? "Create a milestone first" : undefined}
              onClick={() => dialog.open("activity-form", { activity: null, milestoneId: "" })}
            >
              New activity
            </Button>
          )}
        </>
      }
      toast={toast}
      onDismissToast={dismiss}
      query={s.query}
    >
      {!projectId && !loadingProjects ? (
        <EmptyState tone="neutral" title="No project to show" description="You have no assigned projects yet." />
      ) : (
        <>
          <StatGrid items={kpis} />
          <Tabs label="Schedule view" tabs={tabs} activeTab={tab} onChange={(id) => patchParams({ tab: id })} />

          {s.truncated && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              Showing the first {s.activities.length} activities. Totals may be incomplete.
            </p>
          )}

          {tab === "milestones" && <MilestonesTab milestones={s.milestones} perMilestone={s.perMilestone} actions={milestoneActions} />}
          {tab === "activities" && (
            <ActivitiesTab
              activities={s.activities}
              milestones={s.milestones}
              assignees={s.assignees}
              stage={stageFilter}
              onStageChange={setStageFilter}
              actions={activityActions}
            />
          )}
          {tab === "timeline" && (
            <ScheduleTimeline
              milestones={s.milestones}
              activities={s.activities}
              onOpenMilestone={milestoneActions.view}
              onOpenActivity={activityActions.view}
            />
          )}
        </>
      )}

      {dialog.type === "milestone-form" && (
        <MilestoneFormModal
          key={dialog.item?.id ?? "new"}
          milestone={dialog.item}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(values) => finish(act.saveMilestone(dialog.item, values))}
        />
      )}

      {dialog.type === "activity-form" && (
        <ActivityFormModal
          key={dialog.item.activity?.id ?? "new"}
          activity={dialog.item.activity}
          defaultMilestoneId={dialog.item.milestoneId}
          milestones={s.milestones}
          assignees={s.assignees}
          load={s.load}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(values) => finish(act.saveActivity(dialog.item.activity, values))}
        />
      )}

      {dialog.type === "reassign" && (
        <ReassignModal
          key={dialog.item.id}
          activity={dialog.item}
          assignees={s.assignees}
          load={s.load}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(values) => finish(act.reassign(dialog.item, values))}
        />
      )}

      {dialog.type === "review" && (
        <DecisionModal
          key={dialog.item.id}
          title="Review activity completion"
          summary={
            <>
              <SummaryLine label="Activity">{dialog.item.name}</SummaryLine>
              <SummaryLine label="Engineer">{dialog.item.assigneeName || "—"}</SummaryLine>
              <SummaryLine label="Progress">{dialog.item.progress}%</SummaryLine>
            </>
          }
          decisions={[
            { value: "APPROVED", label: "Approve completion", tone: "success" },
            { value: "REVISION_REQUESTED", label: "Request revision", tone: "warning" },
          ]}
          notesLabel="Reviewer notes"
          notesRequired={(decision) => decision === "REVISION_REQUESTED"}
          notesPlaceholder="Sign-off comments, or what must be corrected, documented or redone…"
          submitLabel={(decision) => (decision === "APPROVED" ? "Approve and complete" : "Send back for revision")}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(payload) => finish(act.reviewActivity(dialog.item, payload))}
        />
      )}

      {dialog.type === "verify" && (
        <DecisionModal
          key={dialog.item.id}
          title="Verify milestone completion"
          summary={
            <>
              <SummaryLine label="Milestone">{dialog.item.name}</SummaryLine>
              {dialog.item.criteria && <SummaryLine label="Criteria">{dialog.item.criteria}</SummaryLine>}
              {dialog.item.reportNotes && <SummaryLine label="Site report">{dialog.item.reportNotes}</SummaryLine>}
            </>
          }
          decisions={[
            { value: "VERIFIED", label: "Verify and approve", tone: "success" },
            { value: "REJECTED", label: "Reject completion", tone: "danger" },
          ]}
          notesLabel="Inspection notes"
          notesRequired
          notesPlaceholder="Inspection findings, test results checked, or the reason for rejection…"
          submitLabel={(decision) => (decision === "VERIFIED" ? "Confirm verified completion" : "Reject completion")}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(payload) => finish(act.verifyMilestone(dialog.item, payload))}
        />
      )}

      <ConfirmDialog
        isOpen={dialog.type === "delete-milestone"}
        type="danger"
        title="Delete milestone?"
        message={dialog.item ? `“${dialog.item.name}” will be permanently deleted. This cannot be undone.` : ""}
        confirmLabel="Delete"
        loading={busy}
        onClose={dialog.close}
        onConfirm={() => finish(act.deleteMilestone(dialog.item))}
      />
      <ConfirmDialog
        isOpen={dialog.type === "delete-activity"}
        type="danger"
        title="Delete activity?"
        message={dialog.item ? `“${dialog.item.name}” will be permanently deleted. This cannot be undone.` : ""}
        confirmLabel="Delete"
        loading={busy}
        onClose={dialog.close}
        onConfirm={() => finish(act.deleteActivity(dialog.item))}
      />

      <MilestoneDrawer
        milestone={viewingMilestone}
        activities={viewingMilestone ? s.activities.filter((a) => a.milestoneId === viewingMilestone.id) : []}
        onClose={dialog.close}
        onAddActivity={(m) => dialog.open("activity-form", { activity: null, milestoneId: m.id })}
        onVerify={milestoneActions.verify}
      />

      <TaskDetailsDrawer
        task={viewingActivity}
        showAssignee
        loadHistory={loadHistory}
        onClose={dialog.close}
        actions={
          viewingActivity && canReviewActivity(viewingActivity) ? (
            <Button onClick={() => activityActions.review(viewingActivity)}>Review completion</Button>
          ) : undefined
        }
      />
    </PageShell>
  );
}