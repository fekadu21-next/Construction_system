import React from "react";
import { AlertTriangle, ClipboardList, FileText, Filter, TrendingUp } from "lucide-react";
import { EmptyState, PageShell, RefreshButton, Tabs } from "../../components/common/index.js";
import { useDialogState } from "../../hooks/useDialogState.js";
import DailyTab from "./site-monitoring/DailyTab.jsx";
import IssuesTab from "./site-monitoring/IssuesTab.jsx";
import { IssueDrawer, RecordDrawer } from "./site-monitoring/MonitoringDrawers.jsx";
import { IssueActionModal, ReviewReportModal } from "./site-monitoring/MonitoringModals.jsx";
import ProgressTab from "./site-monitoring/ProgressTab.jsx";
import ReportsTab from "./site-monitoring/ReportsTab.jsx";
import { useSiteMonitoring } from "./site-monitoring/useSiteMonitoring.js";

const TABS = [
  { id: "daily", label: "Daily site records", icon: ClipboardList },
  { id: "reports", label: "Weekly & monthly reports", icon: FileText },
  { id: "progress", label: "Progress monitoring", icon: TrendingUp },
  { id: "issues", label: "Issues & corrective actions", icon: AlertTriangle },
];

export default function PMSiteMonitoringPage() {
  const m = useSiteMonitoring();
  const dialog = useDialogState();

  const finish = async (pending) => {
    if (await pending) dialog.close();
  };

  return (
    <PageShell
      title="Site Monitoring"
      subtitle="Daily records, progress reports, schedule health, and corrective actions from the field."
      actions={<RefreshButton onClick={m.query.reload} loading={m.query.loading} />}
      toast={m.toast}
      onDismissToast={m.dismissToast}
    >
      {!m.selectedProjectId ? (
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            tone="neutral"
            icon={Filter}
            title="Select a project"
            description="Choose a project from the top bar to review its site monitoring data."
          />
        </div>
      ) : (
        <>
          <Tabs
            label="Monitoring view"
            tabs={TABS.map((tab) =>
              tab.id === m.activeTab && m.items.length > 0 ? { ...tab, count: m.items.length } : tab
            )}
            activeTab={m.activeTab}
            onChange={m.setActiveTab}
          />

          {m.activeTab === "daily" && (
            <DailyTab
              records={m.items}
              loading={m.query.loading}
              error={m.query.error}
              onRetry={m.query.reload}
              onView={(row) => dialog.open("record", row)}
            />
          )}

          {m.activeTab === "reports" && (
            <ReportsTab
              reports={m.reports}
              loading={m.query.loading}
              error={m.query.error}
              onRetry={m.query.reload}
              filter={m.reportFilter}
              onFilterChange={m.setReportFilter}
              onView={(row) => dialog.open("record", row)}
              onReview={(row) => dialog.open("review", row)}
            />
          )}

          {m.activeTab === "progress" && (
            <ProgressTab progress={m.progress} alerts={m.alerts} loading={m.query.loading} />
          )}

          {m.activeTab === "issues" && (
            <IssuesTab
              issues={m.issues}
              loading={m.query.loading}
              error={m.query.error}
              onRetry={m.query.reload}
              categoryFilter={m.issueCatFilter}
              onCategoryChange={m.setIssueCatFilter}
              statusFilter={m.issueStatusFilter}
              onStatusChange={m.setIssueStatusFilter}
              onView={(row) => dialog.open("issue", row)}
              onEdit={(row) => dialog.open("edit-issue", row)}
            />
          )}
        </>
      )}

      <RecordDrawer record={dialog.type === "record" ? dialog.item : null} onClose={dialog.close} />
      <IssueDrawer issue={dialog.type === "issue" ? dialog.item : null} onClose={dialog.close} />

      {dialog.type === "review" && (
        <ReviewReportModal
          key={dialog.item.id}
          report={dialog.item}
          submitting={m.busy}
          onClose={dialog.close}
          onSubmit={(values) => finish(m.reviewReport(dialog.item, values))}
        />
      )}

      {dialog.type === "edit-issue" && (
        <IssueActionModal
          key={dialog.item.id}
          issue={dialog.item}
          submitting={m.busy}
          onClose={dialog.close}
          onSubmit={(values) => finish(m.updateIssue(dialog.item, values))}
        />
      )}
    </PageShell>
  );
}