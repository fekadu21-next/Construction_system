import React, { useState, useEffect, useCallback } from "react";
import {
  ClipboardList,
  FileText,
  TrendingUp,
  AlertTriangle,
  Eye,
  Search,
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  MessageSquare,
  User,
  Filter,
  ChevronDown,
  ChevronUp,
  Edit2,
  Save,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  DataTable,
  Tabs,
  DetailDrawer,
  CreateEditModal,
  ConfirmDialog,
  FormField,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import api from "../../services/api.js";

const ISSUE_CATEGORIES = [
  { value: "ALL", label: "All Categories" },
  { value: "DELAY", label: "Delay" },
  { value: "MATERIAL_SHORTAGE", label: "Material Shortage" },
  { value: "EQUIPMENT_BREAKDOWN", label: "Equipment Breakdown" },
  { value: "QUALITY", label: "Quality" },
  { value: "SAFETY", label: "Safety" },
  { value: "OTHER", label: "Other" },
];

const ISSUE_STATUSES = [
  { value: "ALL", label: "All Statuses" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

export default function PMSiteMonitoringPage() {
  const { selectedProjectId } = useProjectContext();
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState("daily");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Daily Site Records
  const [dailyRecords, setDailyRecords] = useState([]);
  const [dailySearch, setDailySearch] = useState("");

  // Weekly/Monthly Reports
  const [reports, setReports] = useState([]);
  const [reportFilter, setReportFilter] = useState("ALL");

  // Progress Monitoring
  const [progressData, setProgressData] = useState(null);

  // Issues & Corrective Actions
  const [issues, setIssues] = useState([]);
  const [issueSearch, setIssueSearch] = useState("");
  const [issueCatFilter, setIssueCatFilter] = useState("ALL");
  const [issueStatusFilter, setIssueStatusFilter] = useState("ALL");

  // Drawers & Modals
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [issueActionModal, setIssueActionModal] = useState({ isOpen: false, issue: null, status: "", pmDecision: "", correctiveAction: "", targetDate: "", severity: "" });
  const [reviewModal, setReviewModal] = useState({ isOpen: false, report: null, decision: "", comments: "" });

  // Alerts
  const [alerts, setAlerts] = useState([]);

  const clearFeedback = () => setTimeout(() => setFeedback(null), 4000);

  // ── Fetch data based on tab ──
  const fetchTabData = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    try {
      if (activeTab === "daily") {
        const res = await api.get("/api/project-manager/daily-activities", { params: { projectId: selectedProjectId } });
        setDailyRecords(res.data?.data?.activities || res.data?.data || []);
      } else if (activeTab === "reports") {
        const res = await api.get("/api/project-manager/progress-reports", { params: { projectId: selectedProjectId } });
        setReports(res.data?.data?.reports || res.data?.data || []);
      } else if (activeTab === "progress") {
        const [schedRes, alertRes] = await Promise.all([
          api.get(`/api/project-manager/projects/${selectedProjectId}/schedule-monitoring`),
          api.get(`/api/project-manager/monitoring/${selectedProjectId}/alerts`),
        ]);
        setProgressData(schedRes.data?.data || null);
        setAlerts(alertRes.data?.data || []);
      } else if (activeTab === "issues") {
        const res = await api.get(`/api/project-manager/monitoring/${selectedProjectId}/issues`);
        setIssues(res.data?.data?.issues || []);
      }
    } catch (err) {
      console.error("Failed to load monitoring data:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, activeTab]);

  useEffect(() => { fetchTabData(); }, [fetchTabData]);

  // ── Review a progress report ──
  const handleReviewReport = async () => {
    if (!reviewModal.report) return;
    try {
      const res = await api.patch(`/api/project-manager/progress-reports/${reviewModal.report.id}/review`, {
        reviewStatus: reviewModal.decision,
        reviewComments: reviewModal.comments,
      });
      if (res.data?.success) {
        setFeedback({ type: "success", message: `Report ${reviewModal.decision === "APPROVED" ? "approved" : "revision requested"} successfully.` });
        setReports((prev) => prev.map((r) => (r.id === reviewModal.report.id ? { ...r, reviewStatus: reviewModal.decision, reviewComments: reviewModal.comments } : r)));
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.response?.data?.message || "Failed to review report" });
    }
    setReviewModal({ isOpen: false, report: null, decision: "", comments: "" });
    clearFeedback();
  };

  // ── Update issue action ──
  const handleIssueAction = async () => {
    const { issue, ...payload } = issueActionModal;
    try {
      const res = await api.patch(`/api/project-manager/monitoring/${selectedProjectId}/issues/${issue.id}`, {
        status: payload.status || undefined,
        pmDecision: payload.pmDecision || undefined,
        correctiveAction: payload.correctiveAction || undefined,
        targetDate: payload.targetDate || undefined,
        severity: payload.severity || undefined,
      });
      if (res.data?.success) {
        setFeedback({ type: "success", message: "Issue updated successfully." });
        setIssues((prev) => prev.map((i) => (i.id === issue.id ? res.data.data : i)));
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.response?.data?.message || "Failed to update issue" });
    }
    setIssueActionModal({ isOpen: false, issue: null, status: "", pmDecision: "", correctiveAction: "", targetDate: "", severity: "" });
    clearFeedback();
  };

  // ── Tab definitions ──
  const tabs = [
    { id: "daily", label: "Daily Site Records", icon: ClipboardList, count: dailyRecords.length || undefined },
    { id: "reports", label: "Weekly & Monthly Reports", icon: FileText, count: reports.length || undefined },
    { id: "progress", label: "Progress Monitoring", icon: TrendingUp },
    { id: "issues", label: "Issues & Corrective Actions", icon: AlertTriangle, count: issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS").length || undefined },
  ];

  // ── Filtered data ──
  const filteredDaily = dailyRecords.filter((r) => {
    if (dailySearch) {
      const q = dailySearch.toLowerCase();
      return (r.workCompleted || "").toLowerCase().includes(q) || (r.siteEngineer?.fullName || "").toLowerCase().includes(q);
    }
    return true;
  });

  const filteredReports = reports.filter((r) => {
    if (reportFilter !== "ALL" && r.reportType !== reportFilter) return false;
    return true;
  });

  const filteredIssues = issues.filter((i) => {
    if (issueCatFilter !== "ALL" && i.category !== issueCatFilter) return false;
    if (issueStatusFilter !== "ALL" && i.status !== issueStatusFilter) return false;
    if (issueSearch) {
      const q = issueSearch.toLowerCase();
      return (i.title || "").toLowerCase().includes(q) || (i.description || "").toLowerCase().includes(q);
    }
    return true;
  });

  // ── Loading skeleton ──
  const Skeleton = () => (
    <div className="space-y-3">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ))}
    </div>
  );

  // ── Daily Site Records columns ──
  const dailyCols = [
    { key: "activityDate", label: "Date", render: (r) => new Date(r.activityDate).toLocaleDateString() },
    { key: "siteEngineer", label: "Reported By", render: (r) => r.siteEngineer?.fullName || r.createdBy?.fullName || "—" },
    { key: "weather", label: "Weather", render: (r) => <StatusBadge status={r.weather || "—"} /> },
    { key: "workCompleted", label: "Work Completed", render: (r) => <span className="line-clamp-2 text-xs">{r.workCompleted || "—"}</span> },
    { key: "photos", label: "Photos", render: (r) => `${(Array.isArray(r.photos) ? r.photos.length : 0)}` },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <button onClick={() => setSelectedRecord(r)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-cyan-400">
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  // ── Reports columns ──
  const reportCols = [
    { key: "reportTitle", label: "Report", render: (r) => <span className="font-bold text-sm">{r.reportTitle || "Untitled Report"}</span> },
    { key: "reportType", label: "Type", render: (r) => <StatusBadge status={r.reportType || "WEEKLY"} /> },
    { key: "periodStart", label: "Period", render: (r) => `${r.periodStart ? new Date(r.periodStart).toLocaleDateString() : "—"} — ${r.periodEnd ? new Date(r.periodEnd).toLocaleDateString() : "—"}` },
    { key: "siteEngineer", label: "Submitted By", render: (r) => r.siteEngineer?.fullName || "—" },
    { key: "reviewStatus", label: "Status", render: (r) => <StatusBadge status={r.reviewStatus || "PENDING_REVIEW"} /> },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => setSelectedRecord(r)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-cyan-400"><Eye className="w-4 h-4" /></button>
          {(r.reviewStatus === "PENDING_REVIEW" || r.reviewStatus === "PENDING") && (
            <button onClick={() => setReviewModal({ isOpen: true, report: r, decision: "APPROVED", comments: "" })} className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600"><CheckCircle2 className="w-4 h-4" /></button>
          )}
        </div>
      ),
    },
  ];

  // ── Issues columns ──
  const issueCols = [
    { key: "title", label: "Issue", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "category", label: "Category", render: (r) => <StatusBadge status={r.category || "OTHER"} /> },
    { key: "severity", label: "Severity", render: (r) => <StatusBadge status={r.severity || "MEDIUM"} /> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status || "OPEN"} /> },
    { key: "incidentDate", label: "Date", render: (r) => r.incidentDate ? new Date(r.incidentDate).toLocaleDateString() : "—" },
    { key: "reportedBy", label: "Reported By", render: (r) => r.reportedBy?.fullName || "—" },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => setSelectedIssue(r)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-cyan-400"><Eye className="w-4 h-4" /></button>
          {r.status !== "CLOSED" && r.status !== "RESOLVED" && (
            <button onClick={() => setIssueActionModal({ isOpen: true, issue: r, status: r.status, pmDecision: r.pmDecision || "", correctiveAction: r.correctiveAction || "", targetDate: r.targetDate ? r.targetDate.slice(0, 10) : "", severity: r.severity || "MEDIUM" })} className="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600"><Edit2 className="w-4 h-4" /></button>
          )}
        </div>
      ),
    },
  ];

  if (!selectedProjectId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Site Monitoring & Reports" subtitle="Select a project from the top bar to view site monitoring data." />
        <div className="flex items-center justify-center h-64 text-slate-400 dark:text-slate-500 text-sm">Please select a project.</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Site Monitoring & Reports" subtitle="Review daily site records, progress reports, project monitoring, and manage site issues." />

      {feedback && (
        <div className={`px-4 py-3 rounded-xl text-sm font-semibold ${feedback.type === "success" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"}`}>
          {feedback.message}
        </div>
      )}

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* ── Tab: Daily Site Records ── */}
      {activeTab === "daily" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="Search daily records..." value={dailySearch} onChange={(e) => setDailySearch(e.target.value)} className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
            </div>
            <button onClick={fetchTabData} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"><RefreshCw className="w-4 h-4" /></button>
          </div>
          {loading ? <Skeleton /> : <DataTable columns={dailyCols} data={filteredDaily} emptyMessage="No daily site records found for this project." />}
        </div>
      )}

      {/* ── Tab: Weekly & Monthly Reports ── */}
      {activeTab === "reports" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <select value={reportFilter} onChange={(e) => setReportFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold">
              <option value="ALL">All Report Types</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
            <button onClick={fetchTabData} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"><RefreshCw className="w-4 h-4" /></button>
          </div>
          {loading ? <Skeleton /> : <DataTable columns={reportCols} data={filteredReports} emptyMessage="No reports submitted yet for this project." />}
        </div>
      )}

      {/* ── Tab: Progress Monitoring ── */}
      {activeTab === "progress" && (
        <div className="space-y-5">
          {/* Monitoring Alerts */}
          {alerts.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Monitoring Alerts</h3>
              {alerts.map((alert, i) => (
                <div key={i} className={`flex items-start gap-3 px-4 py-3 rounded-xl border ${alert.severity === "HIGH" ? "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800" : "bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800"}`}>
                  <AlertTriangle className={`w-4 h-4 mt-0.5 shrink-0 ${alert.severity === "HIGH" ? "text-red-500" : "text-amber-500"}`} />
                  <div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{alert.type?.replace(/_/g, " ")}</span>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{alert.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Progress Stats */}
          {loading ? (
            <Skeleton />
          ) : progressData ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatisticsCard title="Total Milestones" value={progressData.milestones?.length || 0} icon={Calendar} />
                <StatisticsCard title="Total Activities" value={progressData.totalActivities || 0} icon={ClipboardList} />
                <StatisticsCard title="Completed" value={progressData.completedActivities || 0} icon={CheckCircle2} color="emerald" />
                <StatisticsCard title="Overdue" value={progressData.overdueActivities || 0} icon={AlertTriangle} color="red" />
              </div>

              {/* Milestones progress */}
              {progressData.milestones && progressData.milestones.length > 0 && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4">Milestone Progress</h3>
                  <div className="space-y-3">
                    {progressData.milestones.map((m) => (
                      <div key={m.id} className="flex items-center gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{m.milestoneName}</span>
                            <StatusBadge status={m.status || "PENDING"} />
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                            <div className="bg-blue-600 dark:bg-cyan-500 h-2 rounded-full transition-all" style={{ width: `${Math.min(100, m.progressPercent || 0)}%` }} />
                          </div>
                        </div>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 w-10 text-right">{m.progressPercent || 0}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Overdue Activities */}
              {progressData.overdueItems && progressData.overdueItems.length > 0 && (
                <div className="rounded-2xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20 p-5">
                  <h3 className="text-sm font-bold text-red-700 dark:text-red-300 mb-3">Overdue Activities</h3>
                  <div className="space-y-2">
                    {progressData.overdueItems.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{item.taskName || item.name}</span>
                        <span className="text-red-600 dark:text-red-400">Due: {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : "—"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-400 dark:text-slate-500 text-sm">No progress monitoring data available. Ensure milestones and activities are created.</div>
          )}
        </div>
      )}

      {/* ── Tab: Issues & Corrective Actions ── */}
      {activeTab === "issues" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="Search issues..." value={issueSearch} onChange={(e) => setIssueSearch(e.target.value)} className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
            </div>
            <select value={issueCatFilter} onChange={(e) => setIssueCatFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
              {ISSUE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select value={issueStatusFilter} onChange={(e) => setIssueStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
              {ISSUE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          {loading ? <Skeleton /> : <DataTable columns={issueCols} data={filteredIssues} emptyMessage="No issues reported for this project." />}
        </div>
      )}

      {/* ── Detail Drawer for Daily/Report Records ── */}
      {selectedRecord && (
        <DetailDrawer isOpen={true} onClose={() => setSelectedRecord(null)} title={selectedRecord.reportTitle || `Daily Record — ${selectedRecord.activityDate ? new Date(selectedRecord.activityDate).toLocaleDateString() : ""}`}>
          <div className="space-y-4 text-sm">
            {selectedRecord.reportType && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Report Type:</span><p className="font-semibold">{selectedRecord.reportType}</p></div>}
            {selectedRecord.weather && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Weather:</span><p>{selectedRecord.weather}</p></div>}
            {selectedRecord.siteConditions && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Site Conditions:</span><p>{selectedRecord.siteConditions}</p></div>}
            {selectedRecord.workCompleted && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Work Completed:</span><p className="whitespace-pre-wrap">{selectedRecord.workCompleted}</p></div>}
            {selectedRecord.issuesOrDelays && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Issues / Delays:</span><p className="whitespace-pre-wrap">{selectedRecord.issuesOrDelays}</p></div>}
            {selectedRecord.recommendations && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Recommendations:</span><p className="whitespace-pre-wrap">{selectedRecord.recommendations}</p></div>}
            {selectedRecord.reviewStatus && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Review Status:</span><div className="mt-1"><StatusBadge status={selectedRecord.reviewStatus} /></div></div>}
            {selectedRecord.reviewComments && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Review Comments:</span><p>{selectedRecord.reviewComments}</p></div>}
            {selectedRecord.summaryData && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Summary Data</span>
                <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                  <div>Daily Records: <strong>{selectedRecord.summaryData.dailyRecordsCount ?? "—"}</strong></div>
                  <div>Labor Hours: <strong>{selectedRecord.summaryData.totalLaborHours ?? "—"}</strong></div>
                  <div>Equipment Hours: <strong>{selectedRecord.summaryData.totalEquipmentHours ?? "—"}</strong></div>
                  <div>Materials: <strong>{selectedRecord.summaryData.materialsConsumedCount ?? "—"}</strong></div>
                  <div>Incidents: <strong>{selectedRecord.summaryData.incidentsCount ?? "—"}</strong></div>
                  <div>Avg Progress: <strong>{selectedRecord.summaryData.averageActivityProgress ?? "—"}%</strong></div>
                </div>
              </div>
            )}
          </div>
        </DetailDrawer>
      )}

      {/* ── Detail Drawer for Issues ── */}
      {selectedIssue && (
        <DetailDrawer isOpen={true} onClose={() => setSelectedIssue(null)} title={selectedIssue.title}>
          <div className="space-y-3 text-sm">
            <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Category:</span><div className="mt-1"><StatusBadge status={selectedIssue.category || "OTHER"} /></div></div>
            <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Severity:</span><div className="mt-1"><StatusBadge status={selectedIssue.severity || "MEDIUM"} /></div></div>
            <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Status:</span><div className="mt-1"><StatusBadge status={selectedIssue.status || "OPEN"} /></div></div>
            <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Date:</span><p>{selectedIssue.incidentDate ? new Date(selectedIssue.incidentDate).toLocaleDateString() : "—"}</p></div>
            <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Reported By:</span><p>{selectedIssue.reportedBy?.fullName || "—"}</p></div>
            <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Description:</span><p className="whitespace-pre-wrap">{selectedIssue.description || "—"}</p></div>
            {selectedIssue.location && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Location:</span><p>{selectedIssue.location}</p></div>}
            {selectedIssue.pmDecision && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">PM Decision:</span><p>{selectedIssue.pmDecision}</p></div>}
            {selectedIssue.correctiveAction && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Corrective Action:</span><p>{selectedIssue.correctiveAction}</p></div>}
            {selectedIssue.resolution && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Resolution:</span><p>{selectedIssue.resolution}</p></div>}
            {selectedIssue.resolvedBy && <div><span className="font-bold text-slate-500 dark:text-slate-400 text-xs">Resolved By:</span><p>{selectedIssue.resolvedBy.fullName}</p></div>}
          </div>
        </DetailDrawer>
      )}

      {/* ── Review Report Modal ── */}
      <CreateEditModal isOpen={reviewModal.isOpen} onClose={() => setReviewModal({ isOpen: false, report: null, decision: "", comments: "" })} title="Review Progress Report" onSubmit={handleReviewReport} submitLabel={reviewModal.decision === "APPROVED" ? "Approve Report" : "Request Revision"}>
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{reviewModal.report?.reportTitle}</p>
            <p className="text-xs text-slate-500 mt-1">By: {reviewModal.report?.siteEngineer?.fullName || "—"}</p>
          </div>
          <FormField label="Decision" required>
            <select value={reviewModal.decision} onChange={(e) => setReviewModal((p) => ({ ...p, decision: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="APPROVED">Approve</option>
              <option value="REVISION_REQUESTED">Request Revision</option>
            </select>
          </FormField>
          <FormField label="Comments">
            <textarea value={reviewModal.comments} onChange={(e) => setReviewModal((p) => ({ ...p, comments: e.target.value }))} rows={3} placeholder="Add review comments..." className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
          </FormField>
        </div>
      </CreateEditModal>

      {/* ── Issue Action Modal ── */}
      <CreateEditModal isOpen={issueActionModal.isOpen} onClose={() => setIssueActionModal({ isOpen: false, issue: null, status: "", pmDecision: "", correctiveAction: "", targetDate: "", severity: "" })} title="Update Issue / Corrective Action" onSubmit={handleIssueAction} submitLabel="Save Changes">
        <div className="space-y-4">
          <FormField label="Status">
            <select value={issueActionModal.status} onChange={(e) => setIssueActionModal((p) => ({ ...p, status: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </FormField>
          <FormField label="Severity">
            <select value={issueActionModal.severity} onChange={(e) => setIssueActionModal((p) => ({ ...p, severity: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </FormField>
          <FormField label="Target Resolution Date">
            <input type="date" value={issueActionModal.targetDate} onChange={(e) => setIssueActionModal((p) => ({ ...p, targetDate: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
          </FormField>
          <FormField label="PM Decision">
            <textarea value={issueActionModal.pmDecision} onChange={(e) => setIssueActionModal((p) => ({ ...p, pmDecision: e.target.value }))} rows={2} placeholder="Enter your decision..." className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
          </FormField>
          <FormField label="Corrective Action Required">
            <textarea value={issueActionModal.correctiveAction} onChange={(e) => setIssueActionModal((p) => ({ ...p, correctiveAction: e.target.value }))} rows={2} placeholder="Describe corrective action..." className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
