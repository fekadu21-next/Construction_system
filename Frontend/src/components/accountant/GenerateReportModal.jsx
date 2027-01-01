import { useState, useEffect } from "react";
import { FileText, Eye, X, CheckCircle2, AlertCircle, Loader2, Send, Users } from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { downloadReportAsExcel, downloadReportAsPDF } from "../../utils/reportExport.js";

const REPORT_TYPE_CONFIG = {
  LABOR_COST_REPORT: {
    label: "Labor Cost Report",
    defaultTitle: "Labor Cost & Payroll Report",
    sections: [
      { id: "totalWorkers", label: "Total Workers" },
      { id: "permanentWorkers", label: "Permanent Workers" },
      { id: "dailyWorkers", label: "Daily Workers" },
      { id: "contractualWorkers", label: "Contractual Workers" },
      { id: "attendanceHours", label: "Attendance and Working Hours" },
      { id: "grossLaborCost", label: "Gross Labor Cost" },
      { id: "deductions", label: "Deductions" },
      { id: "netLaborCost", label: "Net Labor Cost" },
      { id: "amountPaid", label: "Amount Paid" },
      { id: "outstandingLaborCost", label: "Outstanding Labor Cost" },
      { id: "workerDetails", label: "Worker-Level Details" },
      { id: "paymentHistory", label: "Payment History" },
    ],
  },
  MATERIAL_COST_REPORT: {
    label: "Material Cost Report",
    defaultTitle: "Material Cost & Consumption Report",
    sections: [
      { id: "totalMaterialPurchases", label: "Total Material Purchases" },
      { id: "materialConsumptionCosts", label: "Material Consumption Costs" },
      { id: "materialCategories", label: "Material Categories" },
      { id: "supplierInformation", label: "Supplier Information" },
      { id: "purchasedQuantities", label: "Purchased Quantities" },
      { id: "unitPrices", label: "Unit Prices" },
      { id: "totalMaterialAmount", label: "Total Material Amount" },
      { id: "siteBreakdown", label: "Project/Site Breakdown" },
      { id: "materialCostHistory", label: "Material Cost History" },
    ],
  },
  EQUIPMENT_COST_REPORT: {
    label: "Equipment Cost Report",
    defaultTitle: "Equipment Fleet & Rental Cost Report",
    sections: [
      { id: "companyOwnedCosts", label: "Company-Owned Equipment Costs" },
      { id: "rentedEquipmentCosts", label: "Rented Equipment Costs" },
      { id: "equipmentUsage", label: "Equipment Usage" },
      { id: "operatingHours", label: "Operating Hours" },
      { id: "rentalCosts", label: "Rental Costs" },
      { id: "maintenanceCosts", label: "Maintenance Costs (Financially Recorded)" },
      { id: "siteBreakdown", label: "Project/Site Breakdown" },
    ],
  },
  OTHER_OPERATIONAL_COST_REPORT: {
    label: "Other Operational Cost Report",
    defaultTitle: "Other Operational Expenses Report",
    sections: [
      { id: "fuelCosts", label: "Fuel Costs" },
      { id: "transportationCosts", label: "Transportation Costs" },
      { id: "communicationCosts", label: "Communication Costs" },
      { id: "accommodationCosts", label: "Accommodation Costs" },
      { id: "otherOperationalExpenses", label: "Other Operational Expenses" },
      { id: "expenseHistory", label: "Expense History" },
    ],
  },
  COMBINED_PROJECT_FINANCIAL_REPORT: {
    label: "Combined Project Financial Report",
    defaultTitle: "Combined Project Financial Report",
    sections: [
      { id: "laborCosts", label: "Labor Costs" },
      { id: "materialCosts", label: "Material Costs" },
      { id: "equipmentCosts", label: "Equipment Costs" },
      { id: "otherOperationalCosts", label: "Other Operational Costs" },
      { id: "totalProjectExpenses", label: "Total Project Expenses" },
      { id: "budgetAllocation", label: "Budget Allocation" },
      { id: "totalBudgetSpent", label: "Total Budget Spent" },
      { id: "remainingBudget", label: "Remaining Budget" },
      { id: "budgetUtilization", label: "Budget Utilization" },
    ],
  },
};

function computePeriodDates(period) {
  const now = new Date();
  const end = now.toISOString().split("T")[0];
  const startDt = new Date(now);
  if (period === "DAILY") return { startDate: end, endDate: end };
  if (period === "WEEKLY") {
    startDt.setDate(startDt.getDate() - 6);
    return { startDate: startDt.toISOString().split("T")[0], endDate: end };
  }
  if (period === "MONTHLY") {
    startDt.setDate(1);
    return { startDate: startDt.toISOString().split("T")[0], endDate: end };
  }
  if (period === "QUARTERLY") {
    startDt.setMonth(startDt.getMonth() - 3);
    return { startDate: startDt.toISOString().split("T")[0], endDate: end };
  }
  if (period === "ANNUALLY") {
    startDt.setMonth(0, 1);
    return { startDate: startDt.toISOString().split("T")[0], endDate: end };
  }
  return { startDate: end, endDate: end };
}

function formatMetricValue(key, val) {
  if (val === null || val === undefined) return "—";
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  const lower = key.toLowerCase();
  if (lower.includes("util")) return `${num}%`;
  if (lower.includes("worker") || lower.includes("hours")) return num.toLocaleString();
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export default function GenerateReportModal({
  open,
  onClose,
  reportType,
  projects = [],
  defaultProjectId = "",
  allowTypeSelect = true,
  onSuccess,
}) {
  const { isDark } = useTheme();
  const [selectedReportType, setSelectedReportType] = useState(
    reportType && REPORT_TYPE_CONFIG[reportType] ? reportType : "COMBINED_PROJECT_FINANCIAL_REPORT"
  );
  const cfg = REPORT_TYPE_CONFIG[selectedReportType] || REPORT_TYPE_CONFIG.COMBINED_PROJECT_FINANCIAL_REPORT;

  const [title, setTitle] = useState(cfg.defaultTitle);
  const [projectId, setProjectId] = useState(defaultProjectId && defaultProjectId !== "all" ? defaultProjectId : projects[0]?.id || "");
  const [siteName, setSiteName] = useState("all");
  const [reportingPeriod, setReportingPeriod] = useState("MONTHLY");
  const [startDate, setStartDate] = useState(() => computePeriodDates("MONTHLY").startDate);
  const [endDate, setEndDate] = useState(() => computePeriodDates("MONTHLY").endDate);
  const [description, setDescription] = useState("");
  const [remarks, setRemarks] = useState("");
  const [selectedSections, setSelectedSections] = useState(() => cfg.sections.map((s) => s.id));
  const [fileFormat, setFileFormat] = useState("PDF");

  const [sendToGM, setSendToGM] = useState(true);
  const [sendToPM, setSendToPM] = useState(true);
  const [recipientsInfo, setRecipientsInfo] = useState({ generalManagers: [], projectManagers: [] });
  const [recipientsLoading, setRecipientsLoading] = useState(false);

  const [previewMode, setPreviewMode] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const nextType =
      reportType && REPORT_TYPE_CONFIG[reportType] ? reportType : "COMBINED_PROJECT_FINANCIAL_REPORT";
    const c = REPORT_TYPE_CONFIG[nextType];
    setSelectedReportType(nextType);
    setTitle(c.defaultTitle);
    setSelectedSections(c.sections.map((s) => s.id));
    setProjectId(defaultProjectId && defaultProjectId !== "all" ? defaultProjectId : projects[0]?.id || "");
    setSiteName("all");
    setReportingPeriod("MONTHLY");
    const d = computePeriodDates("MONTHLY");
    setStartDate(d.startDate);
    setEndDate(d.endDate);
    setDescription("");
    setRemarks("");
    setFileFormat("PDF");
    setSendToGM(true);
    setSendToPM(true);
    setPreviewMode(false);
    setPreviewData(null);
    setError("");
  }, [open, reportType, defaultProjectId, projects.length]);

  useEffect(() => {
    if (!open || !projectId) return;
    let active = true;
    setRecipientsLoading(true);
    accountantApi.getReportRecipients(projectId).then((res) => {
      if (!active) return;
      setRecipientsLoading(false);
      if (res.success && res.data) {
        setRecipientsInfo(res.data);
      } else {
        setRecipientsInfo({ generalManagers: [], projectManagers: [] });
      }
    });
    return () => {
      active = false;
    };
  }, [open, projectId]);

  if (!open) return null;

  const selectedProj = projects.find((p) => p.id === projectId);
  const siteOptions = selectedProj?.location ? [selectedProj.location] : [];

  const handlePeriodChange = (val) => {
    setReportingPeriod(val);
    if (val !== "CUSTOM") {
      const d = computePeriodDates(val);
      setStartDate(d.startDate);
      setEndDate(d.endDate);
    }
  };

  const toggleSection = (id) => {
    setSelectedSections((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const validateDates = () => true;

  const handlePreview = async () => {
    setError("");
    if (previewMode) {
      setPreviewMode(false);
      return;
    }
    if (!projectId) {
      setError("Please select a project to preview.");
      return;
    }
    if (!validateDates()) return;

    setPreviewLoading(true);
    const res = await accountantApi.previewReport({
      title: title.trim() || cfg.defaultTitle,
      reportType: selectedReportType,
      projectId,
      siteName,
      reportingPeriod,
      startDate,
      endDate,
    });
    setPreviewLoading(false);

    if (res.success && res.data) {
      setPreviewData(res.data);
      setPreviewMode(true);
    } else {
      setError(res.error || "Unable to load report preview.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Please enter a report title.");
      return;
    }
    if (!projectId) {
      setError("Please select a project.");
      return;
    }
    if (!validateDates()) return;

    setSubmitting(true);
    try {
      const res = await accountantApi.generateAndDistributeReport({
        title: title.trim(),
        reportType: selectedReportType,
        projectId,
        siteName,
        reportingPeriod,
        startDate,
        endDate,
        description: description.trim() || undefined,
        remarks: remarks.trim() || undefined,
        fileFormat,
        selectedSections,
        sendToGM,
        sendToPM,
      });

      if (res.success && res.data) {
        if (fileFormat === "EXCEL") {
          downloadReportAsExcel(res.data);
        } else {
          downloadReportAsPDF(res.data);
        }
        onSuccess?.(res.data);
        onClose();
      } else {
        setError(res.error || "Failed to generate and send report");
      }
    } catch {
      setError("Unexpected error while generating report.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = `w-full px-3 py-2 rounded-xl border text-sm font-semibold ${
    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
  }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl max-h-[92vh] rounded-2xl border shadow-2xl flex flex-col ${
          isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">Generate Financial Report</h3>
              <p className="text-xs text-slate-400">{cfg.label}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm custom-scrollbar">
          {error && (
            <div className="p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {previewMode && previewData ? (
            <div className={`p-5 rounded-xl border space-y-4 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                    Live Backend Preview
                  </span>
                  <h4 className="text-base font-extrabold">{previewData.title}</h4>
                  <p className="text-xs text-slate-400">
                    {previewData.categoryLabel} • {previewData.project?.projectName} ({previewData.project?.projectCode}) • {reportingPeriod} ({fileFormat})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewMode(false)}
                  className="text-xs font-bold text-blue-600 dark:text-cyan-400 underline cursor-pointer"
                >
                  Back to Edit
                </button>
              </div>

              {description && <p className="text-xs text-slate-500">{description}</p>}

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {Object.entries(previewData.metrics || {}).map(([k, v]) => (
                  <div
                    key={k}
                    className={`p-3 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}
                  >
                    <span className="text-[10px] font-bold uppercase text-slate-400 block truncate">
                      {k.replace(/([A-Z])/g, " $1").trim()}
                    </span>
                    <span className="text-sm font-black font-mono mt-0.5 block">
                      {formatMetricValue(k, v)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-400 uppercase">Recipients</span>
                <div className="flex flex-wrap gap-2 text-xs">
                  {sendToGM && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 font-bold">
                      General Manager: {recipientsInfo.generalManagers.map((g) => g.fullName).join(", ") || "None"}
                    </span>
                  )}
                  {sendToPM && (
                    <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-500 font-bold">
                      Project Manager: {recipientsInfo.projectManagers.map((p) => p.fullName).join(", ") || "Unassigned"}
                    </span>
                  )}
                  {!sendToGM && !sendToPM && (
                    <span className="text-slate-400">Internal save only (no external recipients selected)</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* A. Report Information */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">A. Report Information</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Report Category *</label>
                    <select
                      value={selectedReportType}
                      disabled={!allowTypeSelect}
                      onChange={(e) => {
                        const next = e.target.value;
                        const c = REPORT_TYPE_CONFIG[next] || REPORT_TYPE_CONFIG.COMBINED_PROJECT_FINANCIAL_REPORT;
                        setSelectedReportType(next);
                        setTitle(c.defaultTitle);
                        setSelectedSections(c.sections.map((s) => s.id));
                      }}
                      className={inputCls}
                    >
                      {Object.entries(REPORT_TYPE_CONFIG).map(([key, val]) => (
                        <option key={key} value={key}>{val.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Report Title *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Project *</label>
                    <select
                      required
                      value={projectId}
                      onChange={(e) => {
                        setProjectId(e.target.value);
                        setSiteName("all");
                      }}
                      className={inputCls}
                    >
                      <option value="">Select Project...</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName} ({p.projectCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Construction Site (Optional)</label>
                    <select value={siteName} onChange={(e) => setSiteName(e.target.value)} className={inputCls}>
                      <option value="all">All Sites</option>
                      {siteOptions.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-500 block mb-1">Reporting Period *</label>
                    <select value={reportingPeriod} onChange={(e) => handlePeriodChange(e.target.value)} className={inputCls}>
                      <option value="DAILY">Daily</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="QUARTERLY">Quarterly</option>
                      <option value="ANNUALLY">Annually</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Report Summary</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Executive financial summary..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Additional Remarks</label>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Optional accountant notes or audit remarks..."
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              {/* B. Report Content */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">B. Report Content Sections</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {cfg.sections.map((sec) => (
                    <label
                      key={sec.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedSections.includes(sec.id)}
                        onChange={() => toggleSection(sec.id)}
                        className="rounded text-blue-600"
                      />
                      <span>{sec.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* C. Report Recipients */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> C. Report Recipients
                  </h4>
                  {recipientsLoading && <span className="text-[11px] text-slate-400">Resolving recipients...</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                    isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"
                  }`}>
                    <input
                      type="checkbox"
                      checked={sendToGM}
                      onChange={(e) => setSendToGM(e.target.checked)}
                      className="mt-0.5 rounded text-blue-600"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold block">General Manager</span>
                      <span className="text-[11px] text-slate-400 block truncate">
                        {recipientsInfo.generalManagers.length > 0
                          ? recipientsInfo.generalManagers.map((g) => g.fullName).join(", ")
                          : "No active General Manager found"}
                      </span>
                    </div>
                  </label>

                  <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                    isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"
                  }`}>
                    <input
                      type="checkbox"
                      checked={sendToPM}
                      onChange={(e) => setSendToPM(e.target.checked)}
                      className="mt-0.5 rounded text-blue-600"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold block">Project Manager (Assigned Project Only)</span>
                      <span className={`text-[11px] block truncate ${
                        recipientsInfo.projectManagers.length > 0 ? "text-slate-400" : "text-amber-500"
                      }`}>
                        {recipientsInfo.projectManagers.length > 0
                          ? recipientsInfo.projectManagers.map((p) => p.fullName).join(", ")
                          : "No active Project Manager assigned to this project"}
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* D. Report Format */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">D. Report Format</h4>
                <div className="flex gap-3">
                  {["PDF", "EXCEL"].map((fmt) => (
                    <label
                      key={fmt}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
                        fileFormat === fmt
                          ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                          : isDark
                          ? "border-slate-700 text-slate-300"
                          : "border-slate-200 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="reportFormat"
                        value={fmt}
                        checked={fileFormat === fmt}
                        onChange={() => setFileFormat(fmt)}
                      />
                      <span>{fmt === "PDF" ? "PDF Document" : "Excel (.xls)"}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={previewLoading}
              onClick={handlePreview}
              className="px-4 py-2 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-cyan-400 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {previewLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
              {previewMode ? "Edit Report" : "Preview Report"}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {submitting ? "Generating & Sending..." : "Generate & Send Report"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
