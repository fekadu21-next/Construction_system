import React from "react";
import { Calendar, Clock, HardHat, UserCheck, Users, UserX } from "lucide-react";
import { PageShell, RefreshButton, StatGrid, Tabs } from "../../components/common/index.js";
import { useDialogState } from "../../hooks/useDialogState.js";
import AttendanceTab from "./workforce/AttendanceTab.jsx";
import PlanTab from "./workforce/PlanTab.jsx";
import WorkerDrawer from "./workforce/WorkerDrawer.jsx";
import WorkforceTable from "./workforce/WorkforceTable.jsx";
import { useWorkforceOverview } from "./workforce/useWorkforceOverview.js";

export default function PMWorkforceOverviewPage() {
  const m = useWorkforceOverview();
  const dialog = useDialogState();

  const openWorker = (worker, tab) => dialog.open("worker", { worker, tab });

  const s = m.statistics;
  const cards = [
    { title: "Assigned workers", value: s.totalAssigned, icon: Users, color: "blue", subtitle: "Across your projects" },
    { title: "Present today", value: s.presentToday, icon: UserCheck, color: "emerald", subtitle: "Verified attendance" },
    { title: "Absent today", value: s.absentToday, icon: UserX, color: s.absentToday > 0 ? "rose" : "slate", subtitle: "No attendance record" },
    { title: "On leave", value: s.onLeaveToday, icon: Calendar, color: "amber", subtitle: "Approved leave" },
  ];

  const tabs = [
    { id: "plan", label: "Workforce plan", icon: HardHat },
    { id: "assignments", label: "Assignments", icon: Users, count: m.filteredWorkers.length },
    { id: "attendance", label: "Attendance", icon: Clock },
  ];

  return (
    <PageShell
      title="Workforce Overview"
      subtitle="Planned labor, live assignments, and supervisor-verified attendance."
      actions={<RefreshButton onClick={m.query.reload} loading={m.query.loading} />}
      query={m.query}
    >
      <StatGrid items={cards} />
      <Tabs label="Workforce view" tabs={tabs} activeTab={m.activeTab} onChange={m.setActiveTab} />

      {m.activeTab === "plan" && (
        <PlanTab plannedLabor={m.plannedLabor} workers={m.workers} loading={m.planQuery.loading} />
      )}

      {m.activeTab === "assignments" && (
        <WorkforceTable
          workers={m.filteredWorkers}
          projects={m.projects}
          trades={m.uniqueTrades}
          loading={m.query.loading}
          error={m.query.error}
          onRetry={m.query.reload}
          projectFilter={m.selectedProjectId}
          onProjectFilter={m.setSelectedProjectId}
          tradeFilter={m.selectedTrade}
          onTradeFilter={m.setSelectedTrade}
          availabilityFilter={m.selectedAvailability}
          onAvailabilityFilter={m.setSelectedAvailability}
          onOpenWorker={openWorker}
        />
      )}

      {m.activeTab === "attendance" && <AttendanceTab workers={m.filteredWorkers} loading={m.query.loading} />}

      <WorkerDrawer
        worker={dialog.type === "worker" ? dialog.item.worker : null}
        tab={dialog.type === "worker" ? dialog.item.tab : "details"}
        onTabChange={(tab) => dialog.open("worker", { ...dialog.item, tab })}
        onClose={dialog.close}
      />
    </PageShell>
  );
}