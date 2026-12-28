import { useState, useEffect } from "react";
import { FileText, Eye, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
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
      { id: "employeeDeductions", label: "Employee Deductions" },
      { id: "netLaborCost", label: "Net Labor Cost" },
      { id: "paidAmount", label: "Paid Amount" },
      { id: "outstandingAmount", label: "Outstanding Amount" },
      { id: "paymentHistory", label: "Payment History" },
      { id: "workerDetails", label: "Worker-Level Details" },
    ],
  },
  MATERIAL_COST_REPORT: {
    label: "Material Cost Report",
    defaultTitle: "Material Cost & Inventory Financial Report",
    sections: [
      { id: "totalMaterialCost", label: "Total Material Cost" },
      { id: "materialPurchases", label: "Material Purchases" },
      { id: "materialConsumption", label: "Material Consumption" },
      { id: "materialCategories", label: "Material Categories" },
      { id: "supplierInformation", label: "Supplier Information" },
      { id: "quantityUnitPrice", label: "Quantity and Unit Price" },
      { id: "totalPurchaseAmount", label: "Total Purchase Amount" },
      { id: "siteBreakdown", label: "Project/Site Material Cost Breakdown" },
      { id: "materialCostHistory", label: "Material Cost History" },
      { id: "pendingApprovedRecords", label: "Pending and Approved Financial Records" },
    ],
  },
  EQUIPMENT_OTHER_COST_REPORT: {
    label: "Equipment & Other Costs Report",
    defaultTitle: "Equipment & Operational Costs Report",
    sections: [
      { id: "totalEquipmentCost", label: "Total Equipment Cost" },
      { id: "companyOwnedCosts", label: "Company-Owned Equipment Costs" },
      { id: "rentedEquipmentCosts", label: "Rented Equipment Costs" },
      { id: "usageOperatingHours", label: "Equipment Usage and Operating Hours" },
      { id: "rentalCosts", label: "Rental Costs" },
      { id: "maintenanceCosts", label: "Maintenance Costs (Financially Recorded)" },
      { id: "fuelTransportation", label: "Fuel and Transportation Costs" },
      { id: "otherOperational", label: "Other Operational Costs" },
      { id: "siteBreakdown", label: "Project/Site Cost Breakdown" },
      { id: "equipmentOtherHistory", label: "Equipment and Other Cost History" },
    ],
  },
};

function computePeriodDates(period) {
  const now = new Date();
  const end = now.toISOString().split("T")[0];
  const startDt = new Date(now);
  if (period === "DAILY") {
    return { startDate: end, endDate: end };
  }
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
  return { startDate: end, endDate: end };
}

export default function GenerateReportModal({
  open,
  onClose,
  reportType,
  projects = [],
  sites = [],
  defaultProjectId = "",
  allowTypeSelect = false,
  onSuccess,
}) {
  const { isDark } = useTheme();
  const [selectedReportType, setSelectedReportType] = useState(reportType || "LABOR_COST_REPORT");
  const cfg = REPORT_TYPE_CONFIG[selectedReportType] || REPORT_TYPE_CONFIG.LABOR_COST_REPORT;

  const [title, setTitle] = useState(cfg.defaultTitle);
  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || "");
  const [siteName, setSiteName] = useState("all");
  const [reportingPeriod, setReportingPeriod] = useState("MONTHLY");
  const [startDate, setStartDate] = useState(() => computePeriodDates("MONTHLY").startDate);
  const [endDate, setEndDate] = useState(() => computePeriodDates("MONTHLY").endDate);
  const [description, setDescription] = useState("");
  const [selectedSections, setSelectedSections] = useState(() => cfg.sections.map((s) => s.id));
  const [fileFormat, setFileFormat] = useState("PDF");

  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const nextType = reportType && REPORT_TYPE_CONFIG[reportType] ? reportType : "LABOR_COST_REPORT";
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
    setFileFormat("PDF");
    setPreviewMode(false);
    setError("");
  }, [open, reportType, defaultProjectId, projects.length]);

  if (!open) return null;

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
        fileFormat,
        selectedSections,
        sendToGM: false,
        sendToPM: false,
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

  const selectedProj = projects.find((p) => p.id === projectId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col ${
          isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">Generate Report</h3>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm custom-scrollbar">
          {error && (
            <div className="p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {previewMode ? (
            <div className={`p-5 rounded-xl border space-y-4 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                    Report Preview
                  </span>
                  <h4 className="text-base font-extrabold">{title}</h4>
                  <p className="text-xs text-slate-400">
                    {cfg.label} • {selectedProj?.projectName || "Project"} • {startDate} to {endDate} ({fileFormat})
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

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-400 uppercase">Included Sections ({selectedSections.length})</span>
                <div className="flex flex-wrap gap-1.5">
                  {cfg.sections
                    .filter((s) => selectedSections.includes(s.id))
                    .map((s) => (
                      <span
                        key={s.id}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                      >
                        {s.label}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* A. Report Information */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">A. Report Information</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {allowTypeSelect && (
                    <div className="sm:col-span-2">
                      <label className="text-xs font-bold text-slate-500 block mb-1">Report Category *</label>
                      <select
                        value={selectedReportType}
                        onChange={(e) => {
                          const next = e.target.value;
                          const c = REPORT_TYPE_CONFIG[next] || REPORT_TYPE_CONFIG.LABOR_COST_REPORT;
                          setSelectedReportType(next);
                          setTitle(c.defaultTitle);
                          setSelectedSections(c.sections.map((s) => s.id));
                        }}
                        className={`w-full px-3 py-2 rounded-xl border text-sm font-semibold ${
                          isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                        }`}
                      >
                        <option value="LABOR_COST_REPORT">Labor Cost Report</option>
                        <option value="MATERIAL_COST_REPORT">Material Cost Report</option>
                        <option value="EQUIPMENT_OTHER_COST_REPORT">Equipment &amp; Other Costs Report</option>
                      </select>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-500 block mb-1">Report Title *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-sm font-semibold ${
                        isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-500 block mb-1">Description / Notes</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional executive summary or notes..."
                      className={`w-full px-3 py-2 rounded-xl border text-sm ${
                        isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* B. Report Content */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">B. Report Content</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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

              {/* C. Report Format */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">C. Report Format</h4>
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

        {/* Footer Actions */}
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
              onClick={() => setPreviewMode((v) => !v)}
              className="px-4 py-2 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-cyan-400 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              {previewMode ? "Edit Report" : "Preview Report"}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {submitting ? "Generating..." : "Generate Report"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
