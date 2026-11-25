import { useState, useEffect, useMemo } from "react";
import {
  FileText,
  Plus,
  Calendar,
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Eye,
  Sun,
  Users,
  Wrench,
  Camera,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  FileCheck2,
} from "lucide-react";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import {
  PageHeader,
  StatisticsCard,
  DataTable,
  StatusBadge,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";

export default function ProgressReportsPage() {
  const [reports, setReports] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterReview, setFilterReview] = useState("ALL");

  // Modals & Drawers
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form State (6 logical groups)
  const [activeTab, setActiveTab] = useState("reportInfo"); // 'reportInfo' | 'progress' | 'issues' | 'resources' | 'evidence' | 'additional'
  const [formProject, setFormProject] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0]);
  const [formWork, setFormWork] = useState("");
  const [formProgress, setFormProgress] = useState("");
  const [formIssues, setFormIssues] = useState("");
  const [formWeather, setFormWeather] = useState("Dry, 25°C");
  const [formLabor, setFormLabor] = useState("");
  const [formEquipment, setFormEquipment] = useState("");
  const [formPhotos, setFormPhotos] = useState(1);
  const [formNotes, setFormNotes] = useState("");

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    loadData();
  }, [filterReview]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [projRes, repRes] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getProgressReports({
          reviewStatus: filterReview === "ALL" ? "" : filterReview,
        }),
      ]);

      if (projRes.success) {
        const pList = projRes.data?.projects || projRes.data || [];
        setProjects(pList);
        if (!formProject && pList.length > 0) {
          setFormProject(pList[0].id);
        }
      }

      if (repRes.success) {
        setReports(repRes.data?.reports || repRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const repRes = await siteEngineerService.getProgressReports({
        reviewStatus: filterReview === "ALL" ? "" : filterReview,
      });
      if (repRes.success) {
        setReports(repRes.data?.reports || repRes.data || []);
        showToast("Progress reports synchronized.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  // KPIs
  const kpis = useMemo(() => {
    const total = reports.length;
    const drafts = reports.filter((r) => r.reviewStatus === "DRAFT").length;
    const submitted = reports.filter(
      (r) => r.reviewStatus === "PENDING_REVIEW" || r.reviewStatus === "SUBMITTED"
    ).length;
    const underReview = reports.filter((r) => r.reviewStatus === "UNDER_REVIEW").length;
    const approved = reports.filter(
      (r) => r.reviewStatus === "REVIEWED" || r.reviewStatus === "APPROVED"
    ).length;
    const requiresRevision = reports.filter(
      (r) => r.reviewStatus === "FLAGGED" || r.reviewStatus === "REVISION_REQUESTED"
    ).length;

    return { total, drafts, submitted, underReview, approved, requiresRevision };
  }, [reports]);

  // Filtered reports
  const filteredReports = useMemo(() => {
    if (filterProject === "ALL") return reports;
    return reports.filter((r) => r.projectId === filterProject);
  }, [reports, filterProject]);

  const handleOpenCreateModal = () => {
    setActiveTab("reportInfo");
    if (!formProject && projects.length > 0) {
      setFormProject(projects[0].id);
    }
    setFormTitle("");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormWork("");
    setFormProgress("");
    setFormIssues("");
    setFormWeather("Dry, 25°C");
    setFormLabor("");
    setFormEquipment("");
    setFormPhotos(1);
    setFormNotes("");
    setIsModalOpen(true);
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!formProject || !formTitle || !formWork || !formProgress) {
      showToast("Please fill in the project, report title, work completed, and progress details.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await siteEngineerService.submitProgressReport({
        projectId: formProject,
        reportTitle: formTitle,
        workCompleted: formWork,
        reportedProgress: formProgress,
        issuesOrDelays: formIssues || null,
        weatherConditions: formWeather || null,
        laborCount: formLabor ? parseInt(formLabor, 10) : null,
        equipmentActive: formEquipment || null,
        photosAttached: formPhotos ? parseInt(formPhotos, 10) : 0,
      });

      if (res.success) {
        showToast("Progress report submitted to Project Manager!");
        setIsModalOpen(false);
        await loadData();
      } else {
        showToast(res.error || "Failed to submit progress report", "error");
      }
    } catch (err) {
      showToast(err.message || "Error submitting report", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Details Drawer
  const handleOpenDetails = (report) => {
    setSelectedReport(report);
    setIsDetailDrawerOpen(true);
  };

  // Table Columns Definition
  const reportColumns = [
    {
      header: "Report ID & Title",
      accessor: "reportTitle",
      render: (rep) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              #{rep.id?.slice(-5) || "REP"}
            </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {rep.reportTitle}
            </span>
          </div>
          {rep.workCompleted && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
              {rep.workCompleted}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "Project",
      accessor: "project",
      render: (rep) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium truncate max-w-[150px]">
            {rep.project?.projectName || "Assigned Project"}
          </span>
        </div>
      ),
    },
    {
      header: "Reporting Period / Date",
      accessor: "createdAt",
      render: (rep) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {rep.createdAt ? new Date(rep.createdAt).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Reported Progress",
      accessor: "reportedProgress",
      render: (rep) => (
        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
          {rep.reportedProgress || "Progress Logged"}
        </span>
      ),
    },
    {
      header: "Review Status",
      accessor: "reviewStatus",
      render: (rep) => <StatusBadge status={rep.reviewStatus} type="report" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (rep) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleOpenDetails(rep)}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 ${
            toastMessage.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/90 dark:border-rose-800 dark:text-rose-200"
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        breadcrumb="Site Engineer / Reports"
        title="Weekly & Period Progress Reports"
        subtitle="Formal construction progress reports compiled and submitted for Project Manager sign-off."
        primaryAction={
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create Progress Report
            </button>
          </div>
        }
      />

      {/* 6 Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatisticsCard
          title="Total Reports"
          value={kpis.total}
          icon={FileText}
          color="blue"
          onClick={() => setFilterReview("ALL")}
          selected={filterReview === "ALL"}
        />
        <StatisticsCard
          title="Drafts"
          value={kpis.drafts}
          icon={FileText}
          color="slate"
          onClick={() => setFilterReview("DRAFT")}
          selected={filterReview === "DRAFT"}
        />
        <StatisticsCard
          title="Submitted"
          value={kpis.submitted}
          icon={Clock}
          color="amber"
          onClick={() => setFilterReview("PENDING_REVIEW")}
          selected={filterReview === "PENDING_REVIEW"}
        />
        <StatisticsCard
          title="Under Review"
          value={kpis.underReview}
          icon={Clock}
          color="purple"
          onClick={() => setFilterReview("UNDER_REVIEW")}
          selected={filterReview === "UNDER_REVIEW"}
        />
        <StatisticsCard
          title="Approved"
          value={kpis.approved}
          icon={CheckCircle2}
          color="emerald"
          onClick={() => setFilterReview("REVIEWED")}
          selected={filterReview === "REVIEWED"}
        />
        <StatisticsCard
          title="Revision Req."
          value={kpis.requiresRevision}
          icon={AlertTriangle}
          color="rose"
          onClick={() => setFilterReview("FLAGGED")}
          selected={filterReview === "FLAGGED"}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-900 dark:text-white">{filteredReports.length}</span> progress reports
        </div>
      </div>

      {/* Progress Reports Table */}
      <DataTable
        columns={reportColumns}
        data={filteredReports}
        loading={loading}
        searchable={true}
        searchPlaceholder="Search report title, work completed..."
        onRowClick={(rep) => handleOpenDetails(rep)}
        emptyMessage="No progress reports found."
      />

      {/* MODAL: Create Progress Report (6 Logical Groups) */}
      {isModalOpen && (
        <CreateEditModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="Create Construction Progress Report"
          subtitle="Compile physical milestones, deployed resources, and site challenges for PM sign-off."
          onSubmit={handleSubmitReport}
          submitLabel="Submit Report to PM"
          loading={submitting}
          width="max-w-3xl"
        >
          <div className="space-y-4">
            {/* 6 Tab Headers */}
            <div className="flex border-b border-slate-200 dark:border-slate-700 gap-1 overflow-x-auto pb-1">
              {[
                { id: "reportInfo", label: "1. Report Info", icon: Building2 },
                { id: "progress", label: "2. Work Progress", icon: TrendingUp },
                { id: "issues", label: "3. Issues & Delays", icon: AlertTriangle },
                { id: "resources", label: "4. Resources", icon: Wrench },
                { id: "evidence", label: "5. Evidence", icon: Camera },
                { id: "additional", label: "6. Additional", icon: Sun },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                      active
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: REPORT INFORMATION */}
            {activeTab === "reportInfo" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField label="Project Site" required>
                    <select
                      value={formProject}
                      onChange={(e) => setFormProject(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Reporting Date" required>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </FormField>
                </div>

                <FormField label="Report Title / Reference" required>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Week 14 Structural Execution & Concrete Pouring"
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("progress")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Work Progress →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: WORK PROGRESS */}
            {activeTab === "progress" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Physical Work Completed During Period" required>
                  <textarea
                    value={formWork}
                    onChange={(e) => setFormWork(e.target.value)}
                    placeholder="Detail specific milestones achieved, structures built, and quality checks passed..."
                    rows={4}
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Overall Reported Progress Description / %" required>
                  <input
                    type="text"
                    value={formProgress}
                    onChange={(e) => setFormProgress(e.target.value)}
                    placeholder="e.g. 78% Overall or Level 3 Concrete Poured (100% of Milestone 2)"
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("reportInfo")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("issues")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Technical Issues →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: TECHNICAL ISSUES / DELAYS */}
            {activeTab === "issues" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Technical Challenges, Roadblocks, or Delays Encountered">
                  <textarea
                    value={formIssues}
                    onChange={(e) => setFormIssues(e.target.value)}
                    placeholder="Document any vendor delays, design discrepancies, or weather impacts..."
                    rows={4}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("progress")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("resources")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Resources →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: RESOURCES */}
            {activeTab === "resources" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Active Heavy Equipment on Site">
                  <input
                    type="text"
                    value={formEquipment}
                    onChange={(e) => setFormEquipment(e.target.value)}
                    placeholder="e.g. Tower Crane #1, Concrete Pump #2, Mobile Excavator"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Approximate Peak Daily Labor Workforce (Headcount)">
                  <input
                    type="number"
                    min={0}
                    value={formLabor}
                    onChange={(e) => setFormLabor(e.target.value)}
                    placeholder="e.g. 45"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("issues")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("evidence")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Evidence →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: EVIDENCE / PHOTOS */}
            {activeTab === "evidence" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Number of Attached Verification Photos">
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={formPhotos}
                    onChange={(e) => setFormPhotos(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("resources")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("additional")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Additional Info →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 6: ADDITIONAL INFORMATION */}
            {activeTab === "additional" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Dominant Weather Conditions">
                  <input
                    type="text"
                    value={formWeather}
                    onChange={(e) => setFormWeather(e.target.value)}
                    placeholder="e.g. Dry, Sunny (25°C), zero rain disruption"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Site Engineer Concluding Remarks">
                  <textarea
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Any specific requests or schedule projections for next reporting period..."
                    rows={3}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("evidence")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                </div>
              </div>
            )}
          </div>
        </CreateEditModal>
      )}

      {/* Progress Report Details Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={selectedReport ? selectedReport.reportTitle : "Progress Report"}
        subtitle={selectedReport?.project?.projectName || "Construction Progress Report"}
        width="max-w-2xl"
      >
        {selectedReport && (
          <div className="space-y-6">
            {/* Status & Review Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Review Status</span>
                <StatusBadge status={selectedReport.reviewStatus} type="report" />
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Submitted Date</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {selectedReport.createdAt ? new Date(selectedReport.createdAt).toLocaleDateString() : "-"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Reported Progress</span>
                <span className="font-bold text-sm text-blue-600 dark:text-blue-400">
                  {selectedReport.reportedProgress || "In Progress"}
                </span>
              </div>
            </div>

            {/* Scope & Detailed Work */}
            <div className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Work Execution & Milestones
              </h4>
              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {selectedReport.workCompleted}
              </p>
            </div>

            {/* Resources Logged */}
            <div className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Resources Active During Period
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 flex items-center gap-1 mb-1">
                    <Users className="w-3.5 h-3.5 text-blue-500" /> Peak Labor Count
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedReport.laborCount ? `${selectedReport.laborCount} Workers` : "Not specified"}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 flex items-center gap-1 mb-1">
                    <Wrench className="w-3.5 h-3.5 text-amber-500" /> Active Heavy Equipment
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {selectedReport.equipmentActive || "Not specified"}
                  </span>
                </div>
              </div>
            </div>

            {/* Technical Issues */}
            {selectedReport.issuesOrDelays && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-xs">
                <h4 className="font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1.5 mb-1">
                  <AlertTriangle className="w-4 h-4 text-rose-600" /> Reported Site Obstacles
                </h4>
                <p className="text-rose-700 dark:text-rose-200">
                  {selectedReport.issuesOrDelays}
                </p>
              </div>
            )}

            {/* PM Review Notes */}
            {selectedReport.reviewNotes && (
              <div className="p-4 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-xs">
                <h4 className="font-semibold text-purple-800 dark:text-purple-300 flex items-center gap-1.5 mb-1">
                  <FileCheck2 className="w-4 h-4 text-purple-600" /> Project Manager Review Comments
                </h4>
                <p className="text-purple-900 dark:text-purple-200">
                  {selectedReport.reviewNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
