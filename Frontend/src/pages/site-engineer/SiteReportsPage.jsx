import React from "react";
import { Plus, Sparkles } from "lucide-react";
import { Button, PageShell, RefreshButton, StatGrid, Tabs } from "../../components/common/index.js";
import { useSiteReports } from "./site-reports/useSiteReports.js";
import { useSiteReportForms } from "./site-reports/useSiteReportForms.js";
import { DailyActivitiesTable, ProgressReportsTable } from "./site-reports/SiteReportsTables.jsx";
import {
  DailyActivityModal,
  ExecutiveReportDrawer,
  GeneratePeriodReportModal,
  SiteActivityDetailDrawer,
} from "./site-reports/SiteReportsModals.jsx";

const TABS = [
  { id: "daily", label: "Daily site activities" },
  { id: "weekly", label: "Weekly reports" },
  { id: "monthly", label: "Monthly reports" },
];

export default function SiteReportsPage() {
  const s = useSiteReports();
  const forms = useSiteReportForms({
    selectedProjectId: s.selectedProjectId,
    eligibleActivities: s.eligibleActivities,
    loadEligibleActivities: s.loadEligibleActivities,
    saveDailyActivity: s.saveDailyActivity,
    submitProgressReport: s.submitProgressReport,
  });

  const actionButton =
    s.activeTab === "daily" ? (
      <Button icon={Plus} onClick={forms.openNewDaily}>
        New daily report
      </Button>
    ) : (
      <Button icon={Sparkles} onClick={() => forms.openGenerate(s.activeTab === "weekly" ? "WEEKLY" : "MONTHLY")}>
        Generate {s.activeTab === "weekly" ? "weekly" : "monthly"} report
      </Button>
    );

  return (
    <PageShell
      title="Site Reports"
      subtitle="Record daily site diaries and submit weekly or monthly progress reports."
      actions={
        <>
          <select
            value={s.selectedProjectId}
            onChange={(event) => s.setSelectedProjectId(event.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            aria-label="Selected project"
          >
            {s.projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.projectName}
              </option>
            ))}
          </select>
          <RefreshButton onClick={s.query.reload} loading={s.query.loading} />
          {actionButton}
        </>
      }
      toast={s.toast}
      onDismissToast={s.dismissToast}
      query={s.query}
    >
      <Tabs tabs={TABS} activeTab={s.activeTab} onChange={s.setActiveTab} label="Report type" />
      <StatGrid items={s.kpis} />

      {s.activeTab === "daily" && (
        <DailyActivitiesTable
          activities={s.filteredActivities}
          currentProject={s.currentProject}
          onView={forms.setViewingActivity}
          onEdit={forms.openEditDaily}
        />
      )}
      {s.activeTab === "weekly" && (
        <ProgressReportsTable
          title="Weekly progress reports"
          reports={s.weeklyReports}
          currentProject={s.currentProject}
          onView={forms.setViewingReport}
        />
      )}
      {s.activeTab === "monthly" && (
        <ProgressReportsTable
          title="Monthly progress reports"
          reports={s.monthlyReports}
          currentProject={s.currentProject}
          onView={forms.setViewingReport}
        />
      )}

      <DailyActivityModal
        isOpen={forms.dailyOpen}
        isEdit={Boolean(forms.editingId)}
        form={forms.dailyForm}
        setForm={forms.setDailyForm}
        error={forms.dailyError}
        projects={s.projects}
        eligibleActivities={s.eligibleActivities}
        submitting={s.busy}
        onProjectChange={forms.changeProject}
        onSelectTask={forms.selectTask}
        onClose={() => forms.setDailyOpen(false)}
        onSubmit={forms.submitDaily}
      />

      <GeneratePeriodReportModal
        isOpen={forms.generateOpen}
        reportType={forms.generateType}
        dateRange={forms.dateRange}
        form={forms.generatedForm}
        setForm={forms.setGeneratedForm}
        error={forms.generateError}
        aggregating={forms.aggregating}
        submitting={s.busy}
        onClose={() => forms.setGenerateOpen(false)}
        onSubmit={forms.submitGenerated}
      />

      <SiteActivityDetailDrawer
        activity={forms.viewingActivity}
        projectName={s.currentProject?.projectName}
        onClose={() => forms.setViewingActivity(null)}
      />

      <ExecutiveReportDrawer report={forms.viewingReport} onClose={() => forms.setViewingReport(null)} />
    </PageShell>
  );
}