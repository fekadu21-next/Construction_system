import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileText,
  Eye,
  Download,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  Calendar,
  X,
  AlertCircle,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { downloadReportAsExcel, downloadReportAsPDF } from "../../utils/reportExport.js";

const CATEGORY_TABS = [
  { id: "ALL", label: "All Reports" },
  { id: "LABOR_COST_REPORT", label: "Labor Cost" },
  { id: "MATERIAL_COST_REPORT", label: "Material Cost" },
  { id: "EQUIPMENT_COST_REPORT", label: "Equipment Cost" },
  { id: "OTHER_OPERATIONAL_COST_REPORT", label: "Other Operational Cost" },
  { id: "COMBINED_PROJECT_FINANCIAL_REPORT", label: "Combined Financial Reports" },
];

const CATEGORY_LABELS = {
  LABOR_COST_REPORT: "Labor Cost Report",
  MATERIAL_COST_REPORT: "Material Cost Report",
  EQUIPMENT_COST_REPORT: "Equipment Cost Report",
  OTHER_OPERATIONAL_COST_REPORT: "Other Operational Cost Report",
  COMBINED_PROJECT_FINANCIAL_REPORT: "Combined Project Financial Report",
  EQUIPMENT_OTHER_COST_REPORT: "Equipment & Other Costs Report",
};

function formatMetricVal(key, val) {
  if (val === null || val === undefined) return "—";
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  const lower = key.toLowerCase();
  if (lower.includes("util")) return `${num}%`;
  if (lower.includes("worker") || lower.includes("hours")) return num.toLocaleString();
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export default function ReceivedFinancialReportsSection({
  title = "Financial Reports from Accountant",
  subtitle = "Generated financial reports distributed to you for review and download",
  projectFilter = "ALL",
}) {
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);

  const loadReports = async () => {
    setLoading(true);
    setError("");
    const res = await accountantApi.getGeneratedReportsHistory();
    setLoading(false);
    if (res.success && Array.isArray(res.data)) {
      setReports(res.data);
    } else {
      setError(res.error || "Failed to load received financial reports.");
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const openReport = async (report) => {
    setSelectedReport(report);
    const isViewed = Boolean(report?.myRecipientStatus?.viewedStatus);
    if (!isViewed && report?.id) {
      const res = await accountantApi.markReportViewed(report.id);
      if (res.success) {
        setReports((prev) =>
          prev.map((r) =>
            r.id === report.id
              ? {
                  ...r,
                  myRecipientStatus: {
                    ...(r.myRecipientStatus || {}),
                    deliveryStatus: "SENT",
                    viewedStatus: true,
                    viewedAt: new Date().toISOString(),
                  },
                }
              : r
          )
        );
      }
    }
  };

  useEffect(() => {
    const targetId = searchParams.get("reportId");
    if (!targetId || reports.length === 0) return;
    const match = reports.find((r) => r.id === targetId);
    if (match) {
      openReport(match);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("reportId");
          return next;
        },
        { replace: true }
      );
    }
  }, [searchParams, reports]);

  const scopedReports = useMemo(() => {
    if (!projectFilter || projectFilter === "ALL" || projectFilter === "all") return reports;
    return reports.filter((r) => r.projectId === projectFilter);
  }, [reports, projectFilter]);

  const kpis = useMemo(() => {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    const total = scopedReports.length;
    const viewed = scopedReports.filter((r) => Boolean(r.myRecipientStatus?.viewedStatus)).length;
    const fresh = total - viewed;
    const thisMonth = scopedReports.filter((r) => {
      const dt = new Date(r.createdAt);
      return !Number.isNaN(dt.getTime()) && dt.getMonth() === month && dt.getFullYear() === year;
    }).length;
    return { total, fresh, viewed, thisMonth };
  }, [scopedReports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedReports.filter((r) => {
      if (categoryFilter !== "ALL") {
        if (categoryFilter === "EQUIPMENT_COST_REPORT") {
          if (!["EQUIPMENT_COST_REPORT", "EQUIPMENT_OTHER_COST_REPORT"].includes(r.reportType)) return false;
        } else if (r.reportType !== categoryFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${r.reportNumber} ${r.title} ${r.project?.projectName || ""} ${r.generatedBy?.fullName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedReports, categoryFilter, search]);

  const cardSurface = isDark
    ? "bg-[#0d1c33] border-slate-800 text-slate-100"
    : "bg-white border-slate-200/80 text-slate-900 shadow-xs";

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-5 space-y-5 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black">{title}</h2>
              <p className="text-xs text-slate-400">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadReports}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
              isDark ? "bg-slate-900 border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* 4 Dashboard Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50/70 border-slate-200"}`}>
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Total Reports</span>
              <FileText className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-2xl font-black mt-1.5 tabular-nums">{kpis.total}</p>
          </div>
          <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50/70 border-slate-200"}`}>
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>New Reports</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-black mt-1.5 tabular-nums text-amber-500">{kpis.fresh}</p>
          </div>
          <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50/70 border-slate-200"}`}>
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Viewed Reports</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-black mt-1.5 tabular-nums text-emerald-500">{kpis.viewed}</p>
          </div>
          <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50/70 border-slate-200"}`}>
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Reports This Month</span>
              <Calendar className="w-4 h-4 text-indigo-500" />
            </div>
            <p className="text-2xl font-black mt-1.5 tabular-nums">{kpis.thisMonth}</p>
          </div>
        </div>

        {/* Category Filters + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  categoryFilter === tab.id
                    ? "bg-blue-600 text-white"
                    : isDark
                    ? "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report ID, title, project..."
              className={`pl-9 pr-3 py-2 rounded-xl border text-xs w-64 ${
                isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
              }`}
            />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Reports Table */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[820px]">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Report ID</th>
                <th className="py-2.5 px-3">Report Title</th>
                <th className="py-2.5 px-3">Report Category</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Prepared By</th>
                <th className="py-2.5 px-3">Reporting Period</th>
                <th className="py-2.5 px-3">Date Received</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan={9} className="py-10 text-center text-xs text-slate-400">Loading financial reports...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="py-10 text-center text-xs text-slate-400">No financial reports received yet.</td></tr>
              ) : (
                filtered.map((r) => {
                  const isViewed = Boolean(r.myRecipientStatus?.viewedStatus);
                  return (
                    <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.reportNumber}</td>
                      <td className="py-2.5 px-3 font-semibold max-w-[200px] truncate">{r.title}</td>
                      <td className="py-2.5 px-3 text-xs">{CATEGORY_LABELS[r.reportType] || r.reportType.replace(/_/g, " ")}</td>
                      <td className="py-2.5 px-3 font-medium">{r.project?.projectName || "—"}</td>
                      <td className="py-2.5 px-3 text-xs">{r.generatedBy?.fullName || "Accountant"}</td>
                      <td className="py-2.5 px-3 text-xs">{r.reportingPeriod || "—"}</td>
                      <td className="py-2.5 px-3 font-mono text-xs">{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isViewed
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                            : "bg-amber-500/10 text-amber-500 border-amber-500/25"
                        }`}>
                          {isViewed ? "VIEWED" : "NEW"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReport(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Report
                          </button>
                          <button
                            type="button"
                            onClick={() => (r.fileFormat === "EXCEL" ? downloadReportAsExcel(r) : downloadReportAsPDF(r))}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                              isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                            title={`Download ${r.fileFormat || "PDF"}`}
                          >
                            <Download className="w-3.5 h-3.5" />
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

      {/* Report Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setSelectedReport(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-blue-600 dark:text-cyan-400">
                  {selectedReport.reportNumber} · {CATEGORY_LABELS[selectedReport.reportType] || selectedReport.reportType}
                </span>
                <h3 className="text-lg font-extrabold">{selectedReport.title}</h3>
                <p className="text-xs text-slate-400">
                  {selectedReport.project?.projectName} · Prepared by {selectedReport.generatedBy?.fullName || "Accountant"} · {new Date(selectedReport.createdAt).toLocaleString()}
                </p>
              </div>
              <button onClick={() => setSelectedReport(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
              {selectedReport.description && (
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <p className="font-bold uppercase text-[10px] text-slate-400 mb-1">Report Summary</p>
                  <p>{selectedReport.description}</p>
                </div>
              )}

              {selectedReport.summaryData?.remarks && (
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <p className="font-bold uppercase text-[10px] text-slate-400 mb-1">Additional Remarks</p>
                  <p>{selectedReport.summaryData.remarks}</p>
                </div>
              )}

              {selectedReport.summaryData?.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {Object.entries(selectedReport.summaryData.metrics).map(([k, v]) => (
                    <div key={k} className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block truncate">
                        {k.replace(/([A-Z])/g, " $1").trim()}
                      </span>
                      <span className="text-sm font-black font-mono mt-0.5 block">
                        {formatMetricVal(k, v)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => (selectedReport.fileFormat === "EXCEL" ? downloadReportAsExcel(selectedReport) : downloadReportAsPDF(selectedReport))}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download {selectedReport.fileFormat || "PDF"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
