import React, { useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";

const INITIAL_FORM = {
  title: "",
  reportType: "Project Progress Report",
  projectId: "ALL",
  reportingPeriod: "Last 6 Months",
  startDate: "",
  endDate: "",
  description: "",
  fileFormat: "PDF",
};

export function GenerateReportModal({ projects, busy, onClose, onSubmit }) {
  const [form, setForm] = useState(INITIAL_FORM);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const ok = await onSubmit(form);
    if (ok) {
      setForm(INITIAL_FORM);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b172d] text-slate-900 dark:text-slate-100 shadow-2xl p-6 relative">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold">Generate New Report</h3>
            <p className="text-xs text-slate-500">Compile and export official project metrics</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-5">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Report Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Q4 Executive Progress & Budget Evaluation"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                Report Type *
              </label>
              <select
                value={form.reportType}
                onChange={(e) => setForm({ ...form, reportType: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm focus:outline-none"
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
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm focus:outline-none"
              >
                <option value="ALL">All Assigned Projects</option>
                {projects.map((p) => (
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
                value={form.reportingPeriod}
                onChange={(e) => setForm({ ...form, reportingPeriod: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm focus:outline-none"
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
                {["PDF", "EXCEL"].map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setForm({ ...form, fileFormat: fmt })}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                      form.fileFormat === fmt
                        ? fmt === "PDF"
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-emerald-600 text-white border-emerald-600"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {fmt === "PDF" ? "PDF Document" : "Excel (.csv)"}
                  </button>
                ))}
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
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 disabled:opacity-60"
            >
              {busy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{busy ? "Compiling Report..." : "Generate & Export"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CustomDateModal({ startDate, endDate, onChangeStart, onChangeEnd, onClose, onApply }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b172d] text-slate-900 dark:text-slate-100 shadow-2xl p-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold">Custom Reporting Range</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 mt-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => onChangeStart(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onChangeEnd(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              Cancel
            </button>
            <button type="button" onClick={onApply} className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
              Apply Range
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportPreviewModal({ report, onClose, onDownload }) {
  if (!report) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b172d] text-slate-900 dark:text-slate-100 shadow-2xl p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-cyan-400">{report.reportNumber}</span>
            <h3 className="text-xl font-black mt-0.5">{report.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {report.reportType} • Prepared by {report.generatedBy} on {new Date(report.createdAt).toLocaleDateString()}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 my-5 text-xs sm:text-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs">
            {[
              ["Project", report.projectName],
              ["Period", report.reportingPeriod],
              ["Format", report.fileFormat],
              ["File Size", report.fileSize],
            ].map(([label, val]) => (
              <div key={label}>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">{label}</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{val}</span>
              </div>
            ))}
          </div>

          {report.description && (
            <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/60 text-xs text-slate-700 dark:text-slate-300">
              <p className="font-semibold">{report.description}</p>
            </div>
          )}

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Verified Findings & Conclusion</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              The data recorded indicates active project progress aligning with planned milestone projections. Material intake and
              workforce attendance continue within acceptable variance tolerance. All reported expenditure transactions have been
              cross-checked with accounting records.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            onClick={() => onDownload(report)}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20"
          >
            <Download className="w-4 h-4" />
            <span>Export / Print File</span>
          </button>
        </div>
      </div>
    </div>
  );
}
