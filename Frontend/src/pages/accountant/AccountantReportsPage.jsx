import { useState, useEffect } from "react";
import {
  FileText,
  Download,
  Printer,
  Calculator,
  ShieldCheck,
  TrendingUp,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { downloadReportAsExcel, downloadReportAsPDF } from "../../utils/reportExport.js";
import GenerateReportModal from "../../components/accountant/GenerateReportModal.jsx";

const PAGE_SIZE = 10;

const REPORT_TYPES = [
  { id: "OVERALL_SUMMARY", label: "Overall Financial Summary" },
  { id: "PROJECT_BUDGET", label: "Project Budget Reports" },
  { id: "PROJECT_EXPENSE", label: "Project Expense Reports" },
  { id: "LABOR_COST", label: "Labor Cost Reports" },
  { id: "PROCUREMENT_COST", label: "Procurement Cost Reports" },
  { id: "EQUIPMENT_COST", label: "Equipment Cost Reports" },
  { id: "MONTHLY_FINANCIAL", label: "Monthly Financial Reports" },
  { id: "CATEGORY_WISE", label: "Category-wise Expense Report" },
];

export default function AccountantReportsPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [report, setReport] = useState(null);
  const [generatedHistory, setGeneratedHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [toast, setToast] = useState("");

  // Filters
  const [reportType, setReportType] = useState("OVERALL_SUMMARY");
  const [projectId, setProjectId] = useState("all");
  const [category, setCategory] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadProjects();
    accountantApi.getGeneratedReportsHistory().then((res) => {
      if (res.success && Array.isArray(res.data)) setGeneratedHistory(res.data);
    });
  }, []);

  useEffect(() => {
    setPage(1);
    generateReport();
  }, [reportType, projectId, category, paymentStatus, startDate, endDate]);

  const loadProjects = async () => {
    const res = await accountantApi.getBudgets();
    if (res.success && res.data?.projects) {
      const list = res.data.projects;
      setProjects(list);
      if (list.length === 1) setProjectId(list[0].id);
    }
  };

  const generateReport = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getReports({
        reportType,
        projectId,
        category,
        paymentStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res.success && res.data) {
        setReport(res.data);
      } else {
        setError(res.error || "Failed to generate report");
      }
    } catch {
      setError("Failed to generate financial report");
    } finally {
      setLoading(false);
    }
  };

  const records = report?.records || [];
  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = records.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const breakdownEntries = Object.entries(report?.categorySummary || {});

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  const handleExportCSV = () => {
    if (records.length === 0) {
      alert("No report rows available to export.");
      return;
    }
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["Reference", "Project", "Category", "Description", "Amount (ETB)", "Date", "Recorded By", "Approval Status", "Payment Status"];
    const rows = records.map((r) => [
      esc(r.referenceNumber || r.id.slice(0, 8)),
      esc(r.project?.projectName || "Project"),
      esc(r.category),
      esc(r.description || ""),
      Number(r.amount || 0).toFixed(2),
      esc(fmtShortDate(r.expenseDate)),
      esc(r.recordedBy?.fullName || "System"),
      esc(r.approvalStatus),
      esc(r.paymentStatus),
    ]);
    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportType}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    if (!report || !report.records) return;
    const escHtml = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const rowsHtml = report.records
      .map(
        (r) =>
          `<tr><td>${escHtml(r.referenceNumber || r.id?.slice(0, 8))}</td><td>${escHtml(r.project?.projectName || "")}</td><td>${escHtml(r.category)}</td><td>${escHtml(r.description || "")}</td><td>${Number(r.amount || 0).toFixed(2)}</td><td>${escHtml(r.expenseDate ? new Date(r.expenseDate).toISOString().split("T")[0] : "")}</td><td>${escHtml(r.paymentStatus)}</td></tr>`
      )
      .join("");
    const tableHtml = `<html><head><meta charset="utf-8" /></head><body><h2>BuildManage - ${escHtml(reportType)}</h2><p>Generated: ${new Date().toLocaleDateString()} | Total Budget: ${Number(report.allocatedBudget || 0).toFixed(2)} ETB | Actual Expenses: ${Number(report.totalExpenditure || 0).toFixed(2)} ETB | Remaining: ${Number(report.remainingBudget || 0).toFixed(2)} ETB</p><table border="1"><thead><tr><th>Reference</th><th>Project</th><th>Category</th><th>Description</th><th>Amount (ETB)</th><th>Date</th><th>Payment Status</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
    const blob = new Blob([tableHtml], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportType}_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const modalReportType =
    reportType === "PROCUREMENT_COST"
      ? "MATERIAL_COST_REPORT"
      : reportType === "EQUIPMENT_COST"
        ? "EQUIPMENT_COST_REPORT"
        : reportType === "LABOR_COST"
          ? "LABOR_COST_REPORT"
          : reportType === "CATEGORY_WISE"
            ? "OTHER_OPERATIONAL_COST_REPORT"
            : "COMBINED_PROJECT_FINANCIAL_REPORT";

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {toast && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {/* Header & Controls */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Financial Reports</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              <span>Generate Report</span>
            </button>
            <button type="button" onClick={handleExportExcel} className="px-3.5 py-2 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400 text-sm font-bold flex items-center gap-1.5 cursor-pointer hover:bg-blue-500/20">
              <Download className="h-4 w-4" />
              <span>Export Excel</span>
            </button>
            <button type="button" onClick={() => window.print()} className={`px-3.5 py-2 rounded-xl border text-sm font-bold flex items-center gap-1.5 cursor-pointer ${isDark ? "border-slate-700 bg-slate-800 text-slate-200" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
              <Printer className="h-4 w-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} className={`lg:col-span-2 px-3 py-2 rounded-xl border text-sm font-semibold ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-800"}`}>
            {REPORT_TYPES.map((rt) => (<option key={rt.id} value={rt.id}>{rt.label}</option>))}
          </select>

          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`px-3 py-2 rounded-xl border text-sm font-semibold ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-800"}`}>
            {projects.length > 1 && <option value="all">All Projects</option>}
            {projects.length === 0 && <option value="all">No Project Assigned</option>}
            {projects.map((p) => (<option key={p.id} value={p.id}>{p.projectName}</option>))}
          </select>

          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className={`px-3 py-2 rounded-xl border text-sm font-semibold ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-800"}`}>
            <option value="all">All Payment Status</option>
            <option value="PAID">Paid</option>
            <option value="UNPAID">Unpaid</option>
          </select>

          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`px-2.5 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`} />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={`px-2.5 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`} />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button onClick={generateReport} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      {/* Report Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Amount</span>
            <Calculator className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1.5 font-mono truncate">{fmtETB(report?.totalExpenditure)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Budget Utilization</span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{report?.budgetUtilization ?? 0}%</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Remaining Budget</span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono truncate">{fmtETB(report?.remainingBudget)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Generated Date</span>
            <FileText className="h-4 w-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{fmtShortDate(report?.generatedAt)}</p>
        </div>
      </div>

      {/* Results Table */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Reference</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-center">Date</th>
                <th className="py-2.5 px-3">Recorded By</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan="8" className="py-10 text-center text-sm text-slate-400 animate-pulse">Generating report...</td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan="8" className="py-10 text-center text-sm text-slate-500">No records found for this report criteria.</td></tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.referenceNumber || r.id.slice(0, 8)}</td>
                    <td className="py-2.5 px-3 font-semibold max-w-[180px]"><span className="block truncate">{r.project?.projectName || "—"}</span></td>
                    <td className="py-2.5 px-3">{r.category}</td>
                    <td className="py-2.5 px-3 max-w-[220px]"><span className="block truncate">{r.description || "—"}</span></td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{fmtETB(r.amount)}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{fmtShortDate(r.expenseDate)}</td>
                    <td className="py-2.5 px-3">{r.recordedBy?.fullName || "System"}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${r.paymentStatus === "PAID"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400"
                        }`}>
                        {r.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {records.length === 0
              ? "Showing 0 of 0 records"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, records.length)} of ${records.length} records`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">Page {safePage} of {totalPages}</span>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Distributed Report History (Accountant -> GM & PM) */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Generated &amp; Distributed Reports ({generatedHistory.length})
            </h3>
            <p className="text-xs text-slate-400">
              Reports generated from Labor Costs, Material Cost, and Equipment &amp; Other Costs and sent to GM / PM
            </p>
          </div>
        </div>

        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Report #</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Recipients</th>
                <th className="py-2.5 px-3 text-center">Format</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Date</th>
                <th className="py-2.5 px-3 text-center">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {generatedHistory.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-sm text-slate-500">
                    No distributed reports generated yet.
                  </td>
                </tr>
              ) : (
                generatedHistory.map((h) => {
                  const recips = Array.isArray(h.summaryData?.recipients) ? h.summaryData.recipients : [];
                  const status = h.summaryData?.deliveryStatus || "SENT";
                  return (
                    <tr key={h.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{h.reportNumber}</td>
                      <td className="py-2.5 px-3 font-semibold">{h.title}</td>
                      <td className="py-2.5 px-3 text-xs">{h.reportType.replace(/_/g, " ")}</td>
                      <td className="py-2.5 px-3">{h.project?.projectName || "—"}</td>
                      <td className="py-2.5 px-3 text-xs">
                        {recips.length > 0 ? recips.map((r) => `${r.fullName} (${r.status})`).join(", ") : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs">{h.fileFormat}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${status === "VIEWED"
                              ? "bg-emerald-500/15 text-emerald-500"
                              : status === "FAILED"
                                ? "bg-rose-500/15 text-rose-500"
                                : "bg-blue-500/15 text-blue-500"
                            }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs">{fmtShortDate(h.createdAt)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => (h.fileFormat === "EXCEL" ? downloadReportAsExcel(h) : downloadReportAsPDF(h))}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                          title={`Download ${h.fileFormat}`}
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <GenerateReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        reportType={modalReportType}
        projects={projects}
        defaultProjectId={projectId}
        allowTypeSelect
        onSuccess={(rep) => {
          setToast(`Report ${rep.reportNumber} generated successfully.`);
          setTimeout(() => setToast(""), 5000);
          accountantApi.getGeneratedReportsHistory().then((res) => {
            if (res.success && Array.isArray(res.data)) setGeneratedHistory(res.data);
          });
        }}
      />
    </div>
  );
}
