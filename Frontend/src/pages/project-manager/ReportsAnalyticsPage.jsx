import React, { useState } from "react";
import { BarChart3, Calendar, Check, ChevronDown, DollarSign, FileText, Filter, Package, TrendingUp, Users } from "lucide-react";
import { ConfirmDialog, PageShell, RefreshButton, Tabs } from "../../components/common/index.js";
import { useReportsAnalytics } from "./reports/useReportsAnalytics.js";
import OverviewTab from "./reports/OverviewTab.jsx";
import ProgressTab from "./reports/ProgressTab.jsx";
import MaterialsTab from "./reports/MaterialsTab.jsx";
import WorkforceTab from "./reports/WorkforceTab.jsx";
import FinancialTab from "./reports/FinancialTab.jsx";
import GeneratedTab from "./reports/GeneratedTab.jsx";
import { CustomDateModal, GenerateReportModal, ReportPreviewModal } from "./reports/ReportModals.jsx";

const DATE_RANGES = ["Last 7 Days", "Last 30 Days", "Last 3 Months", "Last 6 Months", "Last 12 Months", "Custom Date Range"];

const TABS = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "materials", label: "Materials", icon: Package },
  { id: "workforce", label: "Workforce", icon: Users },
  { id: "financial", label: "Financial", icon: DollarSign },
  { id: "generated", label: "Generated", icon: FileText },
];

export default function ReportsAnalyticsPage() {
  const r = useReportsAnalytics();
  const [dropdown, setDropdown] = useState(null); // "date" | "project" | null
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [previewReport, setPreviewReport] = useState(null);
  const [deleteTargetId, setDeleteTargetId] = useState(null);

  const actions = (
    <div className="flex flex-wrap items-center gap-2.5">
      <RefreshButton onClick={r.query.reload} loading={r.query.loading} />

      <div className="relative">
        <button
          onClick={() => setDropdown(dropdown === "date" ? null : "date")}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{r.selectedDateRange}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </button>
        {dropdown === "date" && (
          <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b172d] text-slate-700 dark:text-slate-200 shadow-xl z-30 py-1.5">
            {DATE_RANGES.map((range) => (
              <button
                key={range}
                onClick={() => {
                  if (range === "Custom Date Range") setShowCustomDate(true);
                  else r.setSelectedDateRange(range);
                  setDropdown(null);
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
              >
                <span>{range}</span>
                {r.selectedDateRange === range && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          onClick={() => setDropdown(dropdown === "project" ? null : "project")}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="max-w-[140px] truncate">{r.currentProjectName}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </button>
        {dropdown === "project" && (
          <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b172d] text-slate-700 dark:text-slate-200 shadow-xl z-30 py-1.5 max-h-72 overflow-y-auto">
            <button
              onClick={() => {
                r.setSelectedProjectId("ALL");
                setDropdown(null);
              }}
              className="w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
            >
              <span>All Projects</span>
              {r.selectedProjectId === "ALL" && <Check className="w-3.5 h-3.5 text-blue-600" />}
            </button>
            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
            {r.assignedProjects.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  r.setSelectedProjectId(p.id);
                  setDropdown(null);
                }}
                className="w-full text-left px-3.5 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
              >
                <span className="truncate">{p.name || p.projectName}</span>
                {r.selectedProjectId === p.id && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <PageShell
      title="Reports & Analytics"
      actions={actions}
      toast={r.toast}
      onDismissToast={r.dismissToast}
      query={r.query}
    >
      <Tabs tabs={TABS} activeTab={r.activeTab} onChange={r.setActiveTab} />

      {r.activeTab === "overview" && (
        <OverviewTab data={r.query.data} onSwitchTab={r.setActiveTab} onDownloadReport={r.downloadReport} />
      )}
      {r.activeTab === "progress" && <ProgressTab data={r.query.data} />}
      {r.activeTab === "materials" && <MaterialsTab data={r.query.data} />}
      {r.activeTab === "workforce" && <WorkforceTab data={r.query.data} />}
      {r.activeTab === "financial" && <FinancialTab data={r.query.data} />}
      {r.activeTab === "generated" && (
        <GeneratedTab
          reports={r.query.data?.reports || []}
          selectedProjectId={r.selectedProjectId}
          onOpenGenerate={() => setShowGenerate(true)}
          onPreview={setPreviewReport}
          onDownload={r.downloadReport}
          onDelete={setDeleteTargetId}
        />
      )}

      {showGenerate && (
        <GenerateReportModal
          projects={r.assignedProjects}
          busy={r.busy}
          onClose={() => setShowGenerate(false)}
          onSubmit={async (form) => {
            const ok = await r.createReport(form);
            if (ok) r.setActiveTab("generated");
            return ok;
          }}
        />
      )}

      {showCustomDate && (
        <CustomDateModal
          startDate={r.customStartDate}
          endDate={r.customEndDate}
          onChangeStart={r.setCustomStartDate}
          onChangeEnd={r.setCustomEndDate}
          onClose={() => setShowCustomDate(false)}
          onApply={() => {
            r.setSelectedDateRange("Custom Date Range");
            setShowCustomDate(false);
          }}
        />
      )}

      <ReportPreviewModal report={previewReport} onClose={() => setPreviewReport(null)} onDownload={r.downloadReport} />

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        type="danger"
        title="Delete generated report?"
        message="This report will be permanently removed from your generated reports list."
        confirmLabel="Delete"
        loading={r.busy}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          const ok = await r.deleteReport(deleteTargetId);
          if (ok) setDeleteTargetId(null);
        }}
      />
    </PageShell>
  );
}
