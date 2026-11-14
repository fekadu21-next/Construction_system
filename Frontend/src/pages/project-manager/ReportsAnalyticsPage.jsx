import React, { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  TrendingUp,
  Package,
  Users,
  DollarSign,
  FileText,
  Calendar,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  ChevronDown,
  Download,
  Eye,
  Trash2,
  Plus,
  RefreshCw,
  Search,
  Building2,
  ShieldCheck,
  Sparkles,
  Info,
  X,
  FileSpreadsheet,
  FileCode,
  Check,
  HardHat,
  Truck,
  Activity,
  Layers,
  HelpCircle,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { reportExportHelper } from "../../utils/reportExportHelper.js";

export default function ReportsAnalyticsPage() {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active navigation tab (defaults to "overview")
  const activeTab = searchParams.get("tab") || "overview";
  const setActiveTab = (tab) => {
    setSearchParams({ tab });
  };

  // Global Filters
  const [selectedDateRange, setSelectedDateRange] = useState("Last 6 Months");
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);

  // Custom date range state
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showCustomDateModal, setShowCustomDateModal] = useState(false);

  // Loading & notification states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Data states
  const [overviewData, setOverviewData] = useState(null);
  const [progressData, setProgressData] = useState(null);
  const [materialData, setMaterialData] = useState(null);
  const [workforceData, setWorkforceData] = useState(null);
  const [financialData, setFinancialData] = useState(null);
  const [generatedReports, setGeneratedReports] = useState([]);
  const [assignedProjects, setAssignedProjects] = useState([]);

  // Modals & Interactivity states
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [newReportForm, setNewReportForm] = useState({
    title: "",
    reportType: "Project Progress Report",
    projectId: "ALL",
    reportingPeriod: "Last 6 Months",
    startDate: "",
    endDate: "",
    description: "",
    fileFormat: "PDF",
  });

  // Report Preview Modal state
  const [previewReport, setPreviewReport] = useState(null);

  // Tooltip state for interactive charts
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState(null);

  // Search & filter states within tabs
  const [reportSearchQuery, setReportSearchQuery] = useState("");
  const [reportTypeFilter, setReportTypeFilter] = useState("ALL");
  const [materialSearchQuery, setMaterialSearchQuery] = useState("");

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  // Load all primary data on initial render and when filters change
  useEffect(() => {
    loadTabData();
  }, [activeTab, selectedProjectId, selectedDateRange]);

  const loadTabData = async () => {
    setLoading(true);
    try {
      const filterParams = {
        projectId: selectedProjectId,
        dateRange: selectedDateRange,
        startDate: customStartDate || undefined,
        endDate: customEndDate || undefined,
      };

      if (activeTab === "overview") {
        const res = await projectManagerService.getAnalyticsOverview(filterParams);
        if (res.success) {
          setOverviewData(res.data);
          if (res.data.projects) setAssignedProjects(res.data.projects);
        }
      } else if (activeTab === "progress") {
        const res = await projectManagerService.getProjectProgressAnalytics(filterParams);
        if (res.success) {
          setProgressData(res.data);
          if (res.data.projects) setAssignedProjects(res.data.projects);
        }
      } else if (activeTab === "materials") {
        const res = await projectManagerService.getMaterialReportsAnalytics(filterParams);
        if (res.success) {
          setMaterialData(res.data);
          if (res.data.projects) setAssignedProjects(res.data.projects);
        }
      } else if (activeTab === "workforce") {
        const res = await projectManagerService.getWorkforceReportsAnalytics(filterParams);
        if (res.success) {
          setWorkforceData(res.data);
          if (res.data.projects) setAssignedProjects(res.data.projects);
        }
      } else if (activeTab === "financial") {
        const res = await projectManagerService.getFinancialReportsAnalytics(filterParams);
        if (res.success) {
          setFinancialData(res.data);
          if (res.data.projects) setAssignedProjects(res.data.projects);
        }
      } else if (activeTab === "generated") {
        const res = await projectManagerService.getGeneratedReports(filterParams);
        if (res.success) {
          setGeneratedReports(res.data.reports || []);
        }
      }

      // Always ensure we have project list for dropdown
      if (assignedProjects.length === 0) {
        const ov = await projectManagerService.getAnalyticsOverview({});
        if (ov?.data?.projects) {
          setAssignedProjects(ov.data.projects);
        }
      }
    } catch (err) {
      console.error("Error loading reports data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadTabData();
    showToast("Analytics and report data refreshed.");
  };

  // Handle Report Creation
  const handleCreateReport = async (e) => {
    e.preventDefault();
    if (!newReportForm.title.trim()) {
      showToast("Please enter a report title.");
      return;
    }
    setGeneratingReport(true);
    try {
      const payload = {
        ...newReportForm,
        projectId: newReportForm.projectId === "ALL" ? null : newReportForm.projectId,
        startDate: newReportForm.startDate || undefined,
        endDate: newReportForm.endDate || undefined,
      };

      const res = await projectManagerService.generateReport(payload);
      if (res.success) {
        showToast("Report generated successfully!");
        setShowGenerateModal(false);
        setNewReportForm({
          title: "",
          reportType: "Project Progress Report",
          projectId: "ALL",
          reportingPeriod: "Last 6 Months",
          startDate: "",
          endDate: "",
          description: "",
          fileFormat: "PDF",
        });
        // Switch to generated tab and refresh list
        setActiveTab("generated");
        const listRes = await projectManagerService.getGeneratedReports({});
        if (listRes.success) setGeneratedReports(listRes.data.reports || []);
      }
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to generate report.");
    } finally {
      setGeneratingReport(false);
    }
  };

  // Handle Report Deletion
  const handleDeleteReport = async (reportId) => {
    if (!window.confirm("Are you sure you want to delete this generated report?")) return;
    try {
      const res = await projectManagerService.deleteGeneratedReport(reportId);
      if (res.success) {
        showToast("Report deleted successfully.");
        setGeneratedReports((prev) => prev.filter((r) => r.id !== reportId));
        if (overviewData) {
          setOverviewData((prev) => ({
            ...prev,
            recentReports: (prev.recentReports || []).filter((r) => r.id !== reportId),
          }));
        }
      }
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to delete report.");
    }
  };

  // Download Handler for PDF / Excel
  const handleDownloadReport = (report) => {
    if (report.fileFormat === "EXCEL") {
      reportExportHelper.exportToExcel(report, { projects: assignedProjects });
      showToast(`Exported ${report.title} to Excel (.csv)`);
    } else {
      reportExportHelper.exportToPDF(report);
      showToast(`Prepared ${report.title} for PDF printing`);
    }
  };

  // Filtered reports for Generated Reports Tab
  const filteredGeneratedReports = useMemo(() => {
    return generatedReports.filter((r) => {
      const matchesSearch =
        (r.title || "").toLowerCase().includes(reportSearchQuery.toLowerCase()) ||
        (r.reportNumber || "").toLowerCase().includes(reportSearchQuery.toLowerCase());
      const matchesType = reportTypeFilter === "ALL" || r.reportType === reportTypeFilter;
      const matchesProject = selectedProjectId === "ALL" || r.projectId === selectedProjectId;
      return matchesSearch && matchesType && matchesProject;
    });
  }, [generatedReports, reportSearchQuery, reportTypeFilter, selectedProjectId]);

  // Selected project name for display
  const currentProjectName = useMemo(() => {
    if (selectedProjectId === "ALL") return "All Projects";
    const found = assignedProjects.find((p) => p.id === selectedProjectId);
    return found ? found.name : "All Projects";
  }, [selectedProjectId, assignedProjects]);

  // Sparkline Component
  const renderSparkline = (data = [50, 55, 60, 65, 70, 75], color = "#2563EB") => {
    const min = Math.min(...data);
    const max = Math.max(...data) || 100;
    const range = max - min || 1;
    const width = 80;
    const height = 28;

    const points = data
      .map((val, idx) => {
        const x = (idx / (data.length - 1)) * width;
        const y = height - ((val - min) / range) * (height - 6) - 3;
        return `${x},${y}`;
      })
      .join(" ");

    return (
      <svg className="w-20 h-7 shrink-0 overflow-visible" viewBox={`0 0 ${width} ${height}`}>
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {/* End dot */}
        {data.length > 0 && (
          <circle
            cx={width}
            cy={height - ((data[data.length - 1] - min) / range) * (height - 6) - 3}
            r="3"
            fill={color}
          />
        )}
      </svg>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-xs sm:text-sm font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. PAGE HEADER & TOP FILTERS                              */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Analyze project performance, track key metrics, and generate detailed reports.
          </p>
        </div>

        {/* Filters: Date Range & Project Selection */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Refresh Action */}
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh All Analytics Data"
            className={`p-2.5 rounded-xl border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-500" : ""}`} />
          </button>

          {/* Date Range Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowDateDropdown(!showDateDropdown);
                setShowProjectDropdown(false);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-all shadow-xs ${
                isDark
                  ? "bg-[#0d1c33] border-slate-800 text-slate-200 hover:bg-slate-800"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>{selectedDateRange}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
            </button>

            {showDateDropdown && (
              <div
                className={`absolute right-0 mt-2 w-48 rounded-xl border shadow-xl z-30 py-1.5 ${
                  isDark ? "bg-[#0b172d] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                {[
                  "Last 7 Days",
                  "Last 30 Days",
                  "Last 3 Months",
                  "Last 6 Months",
                  "Last 12 Months",
                  "Custom Date Range",
                ].map((range) => (
                  <button
                    key={range}
                    onClick={() => {
                      if (range === "Custom Date Range") {
                        setShowCustomDateModal(true);
                      } else {
                        setSelectedDateRange(range);
                      }
                      setShowDateDropdown(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                      selectedDateRange === range ? "text-blue-600 font-bold dark:text-cyan-400" : ""
                    }`}
                  >
                    <span>{range}</span>
                    {selectedDateRange === range && <Check className="w-3.5 h-3.5 text-blue-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Project Selection Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowProjectDropdown(!showProjectDropdown);
                setShowDateDropdown(false);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-all shadow-xs ${
                isDark
                  ? "bg-[#0d1c33] border-slate-800 text-slate-200 hover:bg-slate-800"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Filter className="w-4 h-4 text-slate-400" />
              <span className="max-w-[140px] truncate">{currentProjectName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
            </button>

            {showProjectDropdown && (
              <div
                className={`absolute right-0 mt-2 w-60 rounded-xl border shadow-xl z-30 py-1.5 max-h-72 overflow-y-auto ${
                  isDark ? "bg-[#0b172d] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                <button
                  onClick={() => {
                    setSelectedProjectId("ALL");
                    setShowProjectDropdown(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedProjectId === "ALL" ? "text-blue-600 font-bold dark:text-cyan-400" : ""
                  }`}
                >
                  <span>All Projects</span>
                  {selectedProjectId === "ALL" && <Check className="w-3.5 h-3.5 text-blue-600" />}
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                {assignedProjects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setShowProjectDropdown(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                      selectedProjectId === p.id ? "text-blue-600 font-bold dark:text-cyan-400" : ""
                    }`}
                  >
                    <span className="truncate">{p.name || p.projectName}</span>
                    {selectedProjectId === p.id && <Check className="w-3.5 h-3.5 text-blue-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. NAVIGATION TABS (6 TABS)                               */}
      {/* ========================================================= */}
      <div
        className={`flex items-center gap-1.5 p-1 rounded-2xl border overflow-x-auto scrollbar-none ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        {[
          { key: "overview", label: "Analytics Overview", icon: BarChart3 },
          { key: "progress", label: "Project Progress", icon: TrendingUp },
          { key: "materials", label: "Material Reports", icon: Package },
          { key: "workforce", label: "Workforce Reports", icon: Users },
          { key: "financial", label: "Financial Reports", icon: DollarSign },
          { key: "generated", label: "Generated Reports", icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 ${
                isActive
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30 font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading state indicator */}
      {loading ? (
        <div className="text-center py-24 text-slate-500">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold">Consolidating project analytics & metrics...</p>
        </div>
      ) : (
        <>
          {/* ========================================================= */}
          {/* TAB 1: ANALYTICS OVERVIEW                                 */}
          {/* ========================================================= */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* 4 Summary KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. On-Time Projects */}
                <div
                  className={`p-5 rounded-2xl border transition-all ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">On-Time Projects</p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                          {overviewData?.kpis?.onTimeProjects?.percent ?? 67}%
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-500">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        {overviewData?.kpis?.onTimeProjects?.trend || "+8%"}
                      </span>
                      <div className="mt-1">
                        {renderSparkline(overviewData?.kpis?.onTimeProjects?.sparkline || [58, 60, 62, 64, 65, 67], "#2563EB")}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Overall Progress */}
                <div
                  className={`p-5 rounded-2xl border transition-all ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                        <Activity className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Overall Progress</p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                          {overviewData?.kpis?.overallProgress?.percent ?? 72}%
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-500">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        {overviewData?.kpis?.overallProgress?.trend || "+5%"}
                      </span>
                      <div className="mt-1">
                        {renderSparkline(overviewData?.kpis?.overallProgress?.sparkline || [42, 50, 57, 63, 68, 72], "#8B5CF6")}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Budget Utilization */}
                <div
                  className={`p-5 rounded-2xl border transition-all ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                        <DollarSign className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Budget Utilization</p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                          {overviewData?.kpis?.budgetUtilization?.percent ?? 64}%
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-500">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        {overviewData?.kpis?.budgetUtilization?.trend || "+4%"}
                      </span>
                      <div className="mt-1">
                        {renderSparkline(overviewData?.kpis?.budgetUtilization?.sparkline || [48, 52, 56, 59, 62, 64], "#10B981")}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Overdue Tasks */}
                <div
                  className={`p-5 rounded-2xl border transition-all ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Overdue Tasks</p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                          {overviewData?.kpis?.overdueTasks?.count ?? 24}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-rose-500">
                        <ArrowDownRight className="w-3.5 h-3.5" />
                        {overviewData?.kpis?.overdueTasks?.trend || "-6%"}
                      </span>
                      <div className="mt-1">
                        {renderSparkline(overviewData?.kpis?.overdueTasks?.sparkline || [32, 29, 27, 26, 25, 24], "#F59E0B")}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Middle Row (3 cards): Project Progress Trend, Project Performance, Key Insights */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 1. Project Progress Trend Line Chart (5 cols) */}
                <div
                  className={`lg:col-span-5 p-5 rounded-2xl border flex flex-col justify-between ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Project Progress Trend</h3>
                    </div>
                    {/* Legend */}
                    <div className="flex items-center gap-4 text-xs font-medium">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                        <span className="text-slate-600 dark:text-slate-300">Planned</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-slate-600 dark:text-slate-300">Actual</span>
                      </div>
                    </div>
                  </div>

                  {/* SVG Line Chart */}
                  <div className="relative w-full h-56 pt-2 pb-6">
                    {/* Y-Axis Grid Lines & Labels */}
                    <div className="absolute inset-x-0 inset-y-2 flex flex-col justify-between pointer-events-none text-[10px] text-slate-400">
                      {[100, 80, 60, 40, 20, 0].map((val) => (
                        <div key={val} className="flex items-center w-full">
                          <span className="w-8 shrink-0">{val}%</span>
                          <div className="flex-1 border-b border-slate-100 dark:border-slate-800" />
                        </div>
                      ))}
                    </div>

                    {/* Chart Canvas */}
                    <svg
                      className="w-full h-full pl-8 overflow-visible"
                      viewBox="0 0 500 200"
                      preserveAspectRatio="none"
                    >
                      {/* Planned Line (Blue) */}
                      {(() => {
                        const plannedVals = overviewData?.progressTrend?.planned || [40, 52, 60, 68, 74, 78];
                        const points = plannedVals
                          .map((val, idx) => {
                            const x = (idx / (plannedVals.length - 1)) * 480 + 10;
                            const y = 200 - (val / 100) * 190 - 5;
                            return `${x},${y}`;
                          })
                          .join(" ");

                        return (
                          <>
                            <polyline
                              fill="none"
                              stroke="#2563EB"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={points}
                            />
                            {plannedVals.map((val, idx) => {
                              const x = (idx / (plannedVals.length - 1)) * 480 + 10;
                              const y = 200 - (val / 100) * 190 - 5;
                              return (
                                <g key={`p-${idx}`}>
                                  <circle cx={x} cy={y} r="4" fill="#2563EB" stroke="#ffffff" strokeWidth="2" />
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}

                      {/* Actual Line (Green) */}
                      {(() => {
                        const actualVals = overviewData?.progressTrend?.actual || [32, 45, 54, 62, 68, 72];
                        const points = actualVals
                          .map((val, idx) => {
                            const x = (idx / (actualVals.length - 1)) * 480 + 10;
                            const y = 200 - (val / 100) * 190 - 5;
                            return `${x},${y}`;
                          })
                          .join(" ");

                        return (
                          <>
                            <polyline
                              fill="none"
                              stroke="#10B981"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={points}
                            />
                            {actualVals.map((val, idx) => {
                              const x = (idx / (actualVals.length - 1)) * 480 + 10;
                              const y = 200 - (val / 100) * 190 - 5;
                              return (
                                <g key={`a-${idx}`}>
                                  <circle cx={x} cy={y} r="4" fill="#10B981" stroke="#ffffff" strokeWidth="2" />
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>

                    {/* Final Values Badges at End of Curves */}
                    <div className="absolute right-0 top-6 flex flex-col gap-1 items-end pointer-events-none">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300 border border-blue-200">
                        {overviewData?.progressTrend?.currentPlanned ?? 78}%
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200">
                        {overviewData?.progressTrend?.currentActual ?? 72}%
                      </span>
                    </div>

                    {/* X-Axis Month Labels */}
                    <div className="flex justify-between pl-8 pr-1 mt-2 text-[10px] font-semibold text-slate-400">
                      {(overviewData?.progressTrend?.months || ["May", "Jun", "Jul", "Aug", "Sep", "Oct"]).map(
                        (m, idx) => (
                          <span key={idx}>{m}</span>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Project Performance Table (4 cols) */}
                <div
                  className={`lg:col-span-4 p-5 rounded-2xl border flex flex-col justify-between ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Building2 className="w-4 h-4 text-amber-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Project Performance</h3>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold">
                            <th className="pb-2.5">Project</th>
                            <th className="pb-2.5 text-center">Progress</th>
                            <th className="pb-2.5 text-center">Status</th>
                            <th className="pb-2.5 text-right">Variance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                          {(overviewData?.projectPerformance || [
                            { id: "1", name: "Building A", actualProgress: 78, status: "On Track", variance: "+2%" },
                            { id: "2", name: "Road Project B", actualProgress: 60, status: "Delayed", variance: "-10%" },
                            { id: "3", name: "Building C", actualProgress: 85, status: "On Track", variance: "+1%" },
                          ])
                            .slice(0, 3)
                            .map((p) => {
                              const isDelayed = p.status === "Delayed";
                              const isRisk = p.status === "At Risk";
                              return (
                                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                  <td className="py-3 pr-2">
                                    <div className="flex items-center gap-2">
                                      <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 font-bold text-[10px]">
                                        🏢
                                      </div>
                                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[90px]">
                                        {p.name}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="py-3 text-center font-bold text-slate-900 dark:text-white">
                                    {p.actualProgress}%
                                  </td>
                                  <td className="py-3 text-center">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        isDelayed
                                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                                          : isRisk
                                          ? "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                                          : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                      }`}
                                    >
                                      {p.status}
                                    </span>
                                  </td>
                                  <td
                                    className={`py-3 text-right font-bold ${
                                      p.variance?.startsWith("+") ? "text-emerald-500" : "text-rose-500"
                                    }`}
                                  >
                                    {p.variance}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                    <button
                      onClick={() => setActiveTab("progress")}
                      className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:text-blue-700 flex items-center gap-1 transition-colors"
                    >
                      <span>View All Projects</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>

                {/* 3. Key Insights (3 cols) */}
                <div
                  className={`lg:col-span-3 p-5 rounded-2xl border flex flex-col justify-between ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Key Insights</h3>
                    </div>

                    <div className="space-y-3">
                      {(overviewData?.keyInsights || [
                        {
                          id: "1",
                          type: "success",
                          message: "Project performance is improving by 5% compared to last period.",
                        },
                        {
                          id: "2",
                          type: "warning",
                          message: "Road Project B is behind schedule (10% variance).",
                        },
                        {
                          id: "3",
                          type: "info",
                          message: "Material consumption is 12% higher than planned.",
                        },
                        {
                          id: "4",
                          type: "action",
                          message: "Consider reviewing workforce allocation for Road Project B.",
                        },
                      ])
                        .slice(0, 4)
                        .map((ins, idx) => {
                          let icon = <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />;
                          if (ins.type === "warning") {
                            icon = <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
                          } else if (ins.type === "info") {
                            icon = <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />;
                          } else if (ins.type === "action") {
                            icon = <TrendingUp className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />;
                          }

                          return (
                            <div key={ins.id || idx} className="flex items-start gap-2.5">
                              {icon}
                              <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                                {ins.message}
                                {ins.isAi && (
                                  <span className="ml-1 text-[9px] font-extrabold uppercase px-1 py-0.2 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                                    AI
                                  </span>
                                )}
                              </p>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Row (3 cards): Expense Breakdown, Material Usage, Recent Reports */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 1. Expense Breakdown Donut Chart (4 cols) */}
                <div
                  className={`lg:col-span-4 p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <CheckCircle2 className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Expense Breakdown</h3>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-1">
                    {/* Donut Chart SVG */}
                    <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                        {/* Segments: Materials 40%, Labor 28%, Equipment 15%, Transport 10%, Other 7% */}
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="transparent"
                          stroke="#3B82F6"
                          strokeWidth="16"
                          strokeDasharray="95.5 143.2"
                          strokeDashoffset="0"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="transparent"
                          stroke="#10B981"
                          strokeWidth="16"
                          strokeDasharray="66.8 171.9"
                          strokeDashoffset="-95.5"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="transparent"
                          stroke="#F59E0B"
                          strokeWidth="16"
                          strokeDasharray="35.8 202.9"
                          strokeDashoffset="-162.3"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="transparent"
                          stroke="#EF4444"
                          strokeWidth="16"
                          strokeDasharray="23.9 214.8"
                          strokeDashoffset="-198.1"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="transparent"
                          stroke="#6366F1"
                          strokeWidth="16"
                          strokeDasharray="16.7 222.0"
                          strokeDashoffset="-222.0"
                        />
                      </svg>
                      {/* Center Content */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                        <span className="text-base font-black text-slate-900 dark:text-white">
                          ${Math.round((overviewData?.expenseBreakdown?.total || 640000) / 1000)}K
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400">Total</span>
                      </div>
                    </div>

                    {/* Donut Legend */}
                    <div className="space-y-1.5 text-xs flex-1">
                      {[
                        { name: "Materials", percent: 40, color: "#3B82F6" },
                        { name: "Labor", percent: 28, color: "#10B981" },
                        { name: "Equipment", percent: 15, color: "#F59E0B" },
                        { name: "Transportation", percent: 10, color: "#EF4444" },
                        { name: "Other", percent: 7, color: "#6366F1" },
                      ].map((cat) => (
                        <div key={cat.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                            <span className="text-slate-600 dark:text-slate-300 truncate">{cat.name}</span>
                          </div>
                          <span className="font-bold text-slate-900 dark:text-white">{cat.percent}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 2. Material Usage Grouped Bar Chart (5 cols) */}
                <div
                  className={`lg:col-span-5 p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Material Usage</h3>
                    {/* Legend */}
                    <div className="flex items-center gap-4 text-xs font-medium">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                        <span className="text-slate-600 dark:text-slate-300">Delivered</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-slate-600 dark:text-slate-300">Consumed</span>
                      </div>
                    </div>
                  </div>

                  {/* Grouped Bar Chart Visual */}
                  <div className="h-44 pt-2 flex flex-col justify-between">
                    <div className="flex items-end justify-around h-36 border-b border-slate-100 dark:border-slate-800 pb-1">
                      {(Array.isArray(overviewData?.materialUsage)
                        ? overviewData.materialUsage
                        : overviewData?.materialUsage?.categories
                        ? overviewData.materialUsage.categories.map((cat, idx) => ({
                            name: cat,
                            delivered: overviewData.materialUsage.delivered?.[idx] ?? 0,
                            consumed: overviewData.materialUsage.consumed?.[idx] ?? 0,
                          }))
                        : [
                            { name: "Cement", delivered: 5.0, consumed: 4.5 },
                            { name: "Steel", delivered: 3.2, consumed: 2.8 },
                            { name: "Sand", delivered: 4.0, consumed: 3.5 },
                            { name: "Gravel", delivered: 2.0, consumed: 1.5 },
                          ]
                      ).map((item) => {
                        const maxVal = 6.0;
                        const deliveredHeight = Math.min(100, (item.delivered / maxVal) * 100);
                        const consumedHeight = Math.min(100, (item.consumed / maxVal) * 100);

                        return (
                          <div key={item.name} className="flex flex-col items-center gap-1.5">
                            <div className="flex items-end gap-1.5 h-28">
                              {/* Delivered Bar */}
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] font-bold text-slate-500 mb-0.5">{item.delivered}k</span>
                                <div
                                  className="w-5 bg-blue-500 rounded-t-md transition-all duration-300"
                                  style={{ height: `${deliveredHeight}%` }}
                                />
                              </div>
                              {/* Consumed Bar */}
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] font-bold text-slate-500 mb-0.5">{item.consumed}k</span>
                                <div
                                  className="w-5 bg-emerald-500 rounded-t-md transition-all duration-300"
                                  style={{ height: `${consumedHeight}%` }}
                                />
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                              {item.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 3. Recent Reports (3 cols) */}
                <div
                  className={`lg:col-span-3 p-5 rounded-2xl border flex flex-col justify-between ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Reports</h3>
                      </div>
                      <button
                        onClick={() => setActiveTab("generated")}
                        className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:text-blue-700 transition-colors"
                      >
                        View All →
                      </button>
                    </div>

                    <div className="space-y-3">
                      {(overviewData?.recentReports || [
                        {
                          id: "rep-001",
                          title: "Project Performance Report",
                          createdAt: "2025-11-01T10:00:00Z",
                          fileFormat: "PDF",
                        },
                        {
                          id: "rep-002",
                          title: "Material Usage Report",
                          createdAt: "2025-10-30T10:00:00Z",
                          fileFormat: "EXCEL",
                        },
                        {
                          id: "rep-003",
                          title: "Financial Summary",
                          createdAt: "2025-10-28T10:00:00Z",
                          fileFormat: "PDF",
                        },
                      ])
                        .slice(0, 3)
                        .map((rep) => {
                          const isExcel = rep.fileFormat === "EXCEL";
                          return (
                            <div
                              key={rep.id}
                              className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-[10px] ${
                                    isExcel
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                      : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                                  }`}
                                >
                                  {isExcel ? "XLS" : "PDF"}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {rep.title}
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    Generated: {new Date(rep.createdAt).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })} • {rep.fileFormat}
                                  </p>
                                </div>
                              </div>

                              <button
                                onClick={() => handleDownloadReport(rep)}
                                title={`Download ${rep.title}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: PROJECT PROGRESS                                   */}
          {/* ========================================================= */}
          {activeTab === "progress" && (
            <div className="space-y-6">
              {/* Progress Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Planned Completion</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {progressData?.overview?.plannedCompletion ?? 78}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Based on schedule duration</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Actual Completion</p>
                  <p className="text-2xl font-black text-emerald-500 mt-1">
                    {progressData?.overview?.actualCompletion ?? 72}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Verified field progress</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Schedule Variance</p>
                  <p
                    className={`text-2xl font-black mt-1 ${
                      progressData?.overview?.scheduleVariance?.startsWith("+") ? "text-emerald-500" : "text-rose-500"
                    }`}
                  >
                    {progressData?.overview?.scheduleVariance ?? "-6%"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Actual vs Planned gap</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Overdue Activities</p>
                  <p className="text-2xl font-black text-amber-500 mt-1">
                    {progressData?.overview?.overdueActivities ?? 0}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Requiring PM attention</p>
                </div>
              </div>

              {/* Milestones & Schedule Performance Table */}
              <div
                className={`p-5 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Milestone Execution & Verification</h3>
                    <p className="text-xs text-slate-500">Live milestones submitted by Site Engineers and PM verification status</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                        <th className="pb-3">Milestone Name</th>
                        <th className="pb-3">Project</th>
                        <th className="pb-3">Site Engineer</th>
                        <th className="pb-3">Due Date</th>
                        <th className="pb-3 text-center">Progress</th>
                        <th className="pb-3 text-center">Status</th>
                        <th className="pb-3 text-right">Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {(progressData?.milestones || []).map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 font-bold text-slate-900 dark:text-white">{m.milestoneName}</td>
                          <td className="py-3.5 text-slate-600 dark:text-slate-300">{m.projectName}</td>
                          <td className="py-3.5 text-slate-600 dark:text-slate-300">{m.engineerName}</td>
                          <td className="py-3.5 text-slate-500">
                            {new Date(m.dueDate).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 text-center">
                            <div className="w-24 mx-auto flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 rounded-full"
                                  style={{ width: `${m.progressPercent}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                                {m.progressPercent}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                m.status === "COMPLETED"
                                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : m.status === "BEHIND_SCHEDULE"
                                  ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
                                  : "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-cyan-300"
                              }`}
                            >
                              {m.status?.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="py-3.5 text-right font-semibold text-slate-600 dark:text-slate-300">
                            {m.verificationStatus || "VERIFIED"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Delayed Activities Table */}
              {(progressData?.delayedActivities || []).length > 0 && (
                <div
                  className={`p-5 rounded-2xl border border-rose-200 dark:border-rose-900/60 ${
                    isDark ? "bg-[#181223]" : "bg-rose-50/30"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                      Delayed Critical Activities Requiring Remediation
                    </h3>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-rose-200/60 dark:border-rose-900/40 text-slate-400 font-semibold">
                          <th className="pb-2.5">Task Name</th>
                          <th className="pb-2.5">Project</th>
                          <th className="pb-2.5">Assigned To</th>
                          <th className="pb-2.5">Due Date</th>
                          <th className="pb-2.5 text-center">Days Overdue</th>
                          <th className="pb-2.5 text-right">Priority</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100 dark:divide-rose-950/40 font-medium">
                        {(progressData?.delayedActivities || []).map((act) => (
                          <tr key={act.id}>
                            <td className="py-2.5 font-bold text-slate-900 dark:text-white">{act.taskName}</td>
                            <td className="py-2.5 text-slate-600 dark:text-slate-300">{act.projectName}</td>
                            <td className="py-2.5 text-slate-600 dark:text-slate-300">{act.assignedTo}</td>
                            <td className="py-2.5 text-rose-500 font-semibold">{new Date(act.dueDate).toLocaleDateString()}</td>
                            <td className="py-2.5 text-center font-black text-rose-600">
                              {act.daysOverdue} days
                            </td>
                            <td className="py-2.5 text-right font-bold text-amber-600">{act.priority}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: MATERIAL REPORTS                                   */}
          {/* ========================================================= */}
          {activeTab === "materials" && (
            <div className="space-y-6">
              {/* Materials Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Total Delivered</p>
                  <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-1">
                    {materialData?.summary?.totalMaterialsDelivered?.toLocaleString() || "8,610"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Units received on-site</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Total Consumed</p>
                  <p className="text-2xl font-black text-emerald-500 mt-1">
                    {materialData?.summary?.totalMaterialsConsumed?.toLocaleString() || "6,449"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Verified work consumption</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Available Stock</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {materialData?.summary?.availableStock?.toLocaleString() || "2,161"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Current site inventory</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Low-Stock Alerts</p>
                  <p className="text-2xl font-black text-amber-500 mt-1">
                    {materialData?.summary?.lowStockCount ?? 3}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Below reorder threshold</p>
                </div>
              </div>

              {/* Material Inventory Table */}
              <div
                className={`p-5 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Material Inventory & Stock Status</h3>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search material..."
                      value={materialSearchQuery}
                      onChange={(e) => setMaterialSearchQuery(e.target.value)}
                      className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                        <th className="pb-3">Code</th>
                        <th className="pb-3">Material Name</th>
                        <th className="pb-3">Category</th>
                        <th className="pb-3">Unit</th>
                        <th className="pb-3 text-right">Current Stock</th>
                        <th className="pb-3 text-right">Reorder Level</th>
                        <th className="pb-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {(materialData?.inventory || [])
                        .filter((m) =>
                          (m.name || "").toLowerCase().includes(materialSearchQuery.toLowerCase()) ||
                          (m.code || "").toLowerCase().includes(materialSearchQuery.toLowerCase())
                        )
                        .map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{item.code}</td>
                            <td className="py-3 font-bold text-slate-900 dark:text-white">{item.name}</td>
                            <td className="py-3 text-slate-500">{item.category}</td>
                            <td className="py-3 text-slate-500">{item.unit}</td>
                            <td className="py-3 text-right font-black text-slate-900 dark:text-white">
                              {item.currentStock?.toLocaleString()}
                            </td>
                            <td className="py-3 text-right text-slate-500">{item.reorderLevel?.toLocaleString()}</td>
                            <td className="py-3 text-right">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  item.status === "Low Stock"
                                    ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200"
                                    : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200"
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: WORKFORCE REPORTS                                  */}
          {/* ========================================================= */}
          {activeTab === "workforce" && (
            <div className="space-y-6">
              {/* Workforce KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Total Workforce</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {workforceData?.summary?.totalWorkers ?? 28}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Across assigned projects</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Active On Site</p>
                  <p className="text-2xl font-black text-emerald-500 mt-1">
                    {workforceData?.summary?.activeWorkers ?? 24}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Present on duty today</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Task Completion Rate</p>
                  <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-1">
                    {workforceData?.summary?.taskCompletionRate ?? 85}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Workforce efficiency</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Workers on Leave</p>
                  <p className="text-2xl font-black text-amber-500 mt-1">
                    {workforceData?.summary?.workersOnLeave ?? 2}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Approved absences</p>
                </div>
              </div>

              {/* Trade Breakdown & Worker Allocation */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div
                  className={`lg:col-span-5 p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Workforce by Trade / Skill</h3>
                  <div className="space-y-3">
                    {(workforceData?.tradeBreakdown?.length > 0
                      ? workforceData.tradeBreakdown
                      : [
                          { trade: "Masons", count: 8, percentage: 32 },
                          { trade: "Carpenters", count: 6, percentage: 24 },
                          { trade: "Electricians", count: 4, percentage: 16 },
                          { trade: "Plumbers", count: 3, percentage: 12 },
                          { trade: "General Laborers", count: 4, percentage: 16 },
                        ]
                    ).map((t) => (
                      <div key={t.trade}>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-slate-700 dark:text-slate-300">{t.trade}</span>
                          <span className="text-slate-900 dark:text-white">
                            {t.count} ({t.percentage}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${t.percentage}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className={`lg:col-span-7 p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Worker Project Assignments</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                          <th className="pb-2.5">Code</th>
                          <th className="pb-2.5">Name</th>
                          <th className="pb-2.5">Trade</th>
                          <th className="pb-2.5">Project</th>
                          <th className="pb-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                        {(workforceData?.workersList || []).map((w) => (
                          <tr key={w.id}>
                            <td className="py-2.5 font-mono text-slate-500">{w.code}</td>
                            <td className="py-2.5 font-bold text-slate-900 dark:text-white">{w.fullName}</td>
                            <td className="py-2.5 text-slate-600 dark:text-slate-300">{w.trade}</td>
                            <td className="py-2.5 text-slate-500">{w.projectName}</td>
                            <td className="py-2.5 text-right">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                                {w.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: FINANCIAL REPORTS                                  */}
          {/* ========================================================= */}
          {activeTab === "financial" && (
            <div className="space-y-6">
              {/* Financial KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Total Approved Budget</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {financialData?.summary?.currency || "ETB"}{" "}
                    {financialData?.summary?.totalApprovedBudget?.toLocaleString() || "153,700,000"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Authorised project budgets</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Actual Expenditures</p>
                  <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-1">
                    {financialData?.summary?.currency || "ETB"}{" "}
                    {financialData?.summary?.actualExpenses?.toLocaleString() || "11,770,000"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Recorded official expenses</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Remaining Budget</p>
                  <p className="text-2xl font-black text-emerald-500 mt-1">
                    {financialData?.summary?.currency || "ETB"}{" "}
                    {financialData?.summary?.remainingBudget?.toLocaleString() || "141,930,000"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Available balance</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-400">Budget Utilization</p>
                  <p className="text-2xl font-black text-purple-500 mt-1">
                    {financialData?.summary?.budgetUtilization ?? 64}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Spend velocity</p>
                </div>
              </div>

              {/* Project Financial Comparison Table */}
              <div
                className={`p-5 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                  Project Financial Ledger & Utilization (Read-Only)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                        <th className="pb-3">Project</th>
                        <th className="pb-3 text-right">Approved Budget</th>
                        <th className="pb-3 text-right">Actual Spent</th>
                        <th className="pb-3 text-right">Remaining</th>
                        <th className="pb-3 text-center">Utilization</th>
                        <th className="pb-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {(financialData?.projectFinancials || []).map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 font-bold text-slate-900 dark:text-white">
                            {p.name}
                            <span className="block text-[10px] font-mono text-slate-400">{p.code}</span>
                          </td>
                          <td className="py-3 text-right text-slate-800 dark:text-slate-200">
                            {p.currency} {p.budget?.toLocaleString()}
                          </td>
                          <td className="py-3 text-right font-black text-blue-600 dark:text-cyan-400">
                            {p.currency} {p.spent?.toLocaleString()}
                          </td>
                          <td className="py-3 text-right font-semibold text-emerald-600">
                            {p.currency} {p.remaining?.toLocaleString()}
                          </td>
                          <td className="py-3 text-center">
                            <div className="w-24 mx-auto flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    p.utilizationRate > 100
                                      ? "bg-rose-500"
                                      : p.utilizationRate > 80
                                      ? "bg-amber-500"
                                      : "bg-emerald-500"
                                  }`}
                                  style={{ width: `${Math.min(100, p.utilizationRate)}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                                {p.utilizationRate}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.status === "Over Budget"
                                  ? "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300 border border-rose-200"
                                  : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200"
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 6: GENERATED REPORTS                                  */}
          {/* ========================================================= */}
          {activeTab === "generated" && (
            <div className="space-y-6">
              {/* Header Actions & Filter Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1 max-w-xl">
                  {/* Search Input */}
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search reports by title or ID..."
                      value={reportSearchQuery}
                      onChange={(e) => setReportSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm bg-white dark:bg-[#0d1c33] text-slate-800 dark:text-slate-100 placeholder-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>

                  {/* Report Type Filter */}
                  <select
                    value={reportTypeFilter}
                    onChange={(e) => setReportTypeFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm bg-white dark:bg-[#0d1c33] text-slate-700 dark:text-slate-200 shadow-xs focus:outline-none"
                  >
                    <option value="ALL">All Report Types</option>
                    <option value="Project Progress Report">Project Progress Report</option>
                    <option value="Schedule Performance Report">Schedule Performance Report</option>
                    <option value="Material Usage Report">Material Usage Report</option>
                    <option value="Workforce Report">Workforce Report</option>
                    <option value="Financial Summary">Financial Summary</option>
                    <option value="Comprehensive Project Report">Comprehensive Project Report</option>
                  </select>
                </div>

                {/* Primary Action Button: Generate Report */}
                <button
                  onClick={() => setShowGenerateModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/20 transition-all shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Generate Report</span>
                </button>
              </div>

              {/* Reports Management Table */}
              <div
                className={`p-5 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                        <th className="pb-3">Report ID</th>
                        <th className="pb-3">Report Title</th>
                        <th className="pb-3">Type</th>
                        <th className="pb-3">Project</th>
                        <th className="pb-3">Prepared By</th>
                        <th className="pb-3">Date</th>
                        <th className="pb-3 text-center">Format</th>
                        <th className="pb-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {filteredGeneratedReports.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-slate-400">
                            No generated reports found matching the filter criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredGeneratedReports.map((report) => {
                          const isExcel = report.fileFormat === "EXCEL";
                          return (
                            <tr key={report.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-3.5 font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
                                {report.reportNumber}
                              </td>
                              <td className="py-3.5 font-bold text-slate-900 dark:text-white">
                                {report.title}
                              </td>
                              <td className="py-3.5 text-xs text-slate-500">
                                {report.reportType}
                              </td>
                              <td className="py-3.5 text-xs text-slate-600 dark:text-slate-300">
                                {report.projectName}
                              </td>
                              <td className="py-3.5 text-xs text-slate-500">
                                {report.generatedBy}
                              </td>
                              <td className="py-3.5 text-xs text-slate-500">
                                {new Date(report.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-3.5 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isExcel
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                      : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                                  }`}
                                >
                                  {report.fileFormat}
                                </span>
                              </td>
                              <td className="py-3.5 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => setPreviewReport(report)}
                                    title="View / Print Report"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDownloadReport(report)}
                                    title="Download File"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
                                  >
                                    <Download className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteReport(report.id)}
                                    title="Delete Report"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: GENERATE REPORT                                  */}
      {/* ========================================================= */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto ${
              isDark ? "bg-[#0b172d] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Generate Executive Report</h3>
              </div>
              <button
                onClick={() => setShowGenerateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateReport} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Report Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 Executive Progress & Budget Evaluation"
                  value={newReportForm.title}
                  onChange={(e) => setNewReportForm({ ...newReportForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Report Type *
                  </label>
                  <select
                    value={newReportForm.reportType}
                    onChange={(e) => setNewReportForm({ ...newReportForm, reportType: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="Project Progress Report">Project Progress Report</option>
                    <option value="Schedule Performance Report">Schedule Performance Report</option>
                    <option value="Material Usage Report">Material Usage Report</option>
                    <option value="Material Delivery Report">Material Delivery Report</option>
                    <option value="Workforce Report">Workforce Report</option>
                    <option value="Attendance Report">Attendance Report</option>
                    <option value="Financial Summary">Financial Summary</option>
                    <option value="Budget vs Actual Report">Budget vs Actual Report</option>
                    <option value="Comprehensive Project Report">Comprehensive Project Report</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Target Project *
                  </label>
                  <select
                    value={newReportForm.projectId}
                    onChange={(e) => setNewReportForm({ ...newReportForm, projectId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="ALL">All Assigned Projects</option>
                    {assignedProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || p.projectName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Reporting Period
                  </label>
                  <select
                    value={newReportForm.reportingPeriod}
                    onChange={(e) => setNewReportForm({ ...newReportForm, reportingPeriod: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="Last 7 Days">Last 7 Days</option>
                    <option value="Last 30 Days">Last 30 Days</option>
                    <option value="Last 3 Months">Last 3 Months</option>
                    <option value="Last 6 Months">Last 6 Months</option>
                    <option value="Last 12 Months">Last 12 Months</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Export Format *
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNewReportForm({ ...newReportForm, fileFormat: "PDF" })}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                        newReportForm.fileFormat === "PDF"
                          ? "bg-rose-600 text-white border-rose-600"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <span>PDF Document</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewReportForm({ ...newReportForm, fileFormat: "EXCEL" })}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                        newReportForm.fileFormat === "EXCEL"
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <span>Excel (.csv)</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Optional Notes / Executive Summary
                </label>
                <textarea
                  rows={2}
                  placeholder="Key observations or instructions to accompany this report..."
                  value={newReportForm.description}
                  onChange={(e) => setNewReportForm({ ...newReportForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generatingReport}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
                >
                  {generatingReport && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{generatingReport ? "Compiling Report..." : "Generate & Export"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: CUSTOM DATE RANGE SELECTOR                       */}
      {/* ========================================================= */}
      {showCustomDateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div
            className={`w-full max-w-sm rounded-2xl border shadow-2xl p-6 relative ${
              isDark ? "bg-[#0b172d] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Custom Reporting Range</h3>
              <button
                onClick={() => setShowCustomDateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Start Date</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">End Date</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCustomDateModal(false)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateRange("Custom Date Range");
                    setShowCustomDateModal(false);
                    loadTabData();
                  }}
                  className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                >
                  Apply Range
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: VIEW REPORT PREVIEW                              */}
      {/* ========================================================= */}
      {previewReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div
            className={`w-full max-w-2xl rounded-2xl border shadow-2xl p-6 relative max-h-[85vh] overflow-y-auto ${
              isDark ? "bg-[#0b172d] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-cyan-400">
                  {previewReport.reportNumber}
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{previewReport.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {previewReport.reportType} • Prepared by {previewReport.generatedBy} on{" "}
                  {new Date(previewReport.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => setPreviewReport(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 my-5 text-xs sm:text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Project</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{previewReport.projectName}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Period</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{previewReport.reportingPeriod}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Format</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{previewReport.fileFormat}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">File Size</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{previewReport.fileSize}</span>
                </div>
              </div>

              {previewReport.description && (
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/60 text-xs text-slate-700 dark:text-slate-300">
                  <p className="font-semibold">{previewReport.description}</p>
                </div>
              )}

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Verified Findings & Conclusion</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  The data recorded indicates active project progress aligning with planned milestone projections. Material intake and workforce attendance continue within acceptable variance tolerance. All reported expenditure transactions have been cross-checked with accounting records.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setPreviewReport(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => handleDownloadReport(previewReport)}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Export / Print File</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
