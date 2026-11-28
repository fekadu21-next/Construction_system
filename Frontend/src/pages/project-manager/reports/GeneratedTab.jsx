import React, { useMemo, useState } from "react";
import { Download, Eye, Plus, Search, Trash2 } from "lucide-react";

export default function GeneratedTab({ reports = [], selectedProjectId, onOpenGenerate, onPreview, onDownload, onDelete }) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const filtered = useMemo(
    () =>
      reports.filter((r) => {
        const matchesSearch =
          (r.title || "").toLowerCase().includes(search.toLowerCase()) ||
          (r.reportNumber || "").toLowerCase().includes(search.toLowerCase());
        const matchesType = typeFilter === "ALL" || r.reportType === typeFilter;
        const matchesProject = selectedProjectId === "ALL" || r.projectId === selectedProjectId;
        return matchesSearch && matchesType && matchesProject;
      }),
    [reports, search, typeFilter, selectedProjectId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 max-w-xl">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search reports by title or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm bg-white dark:bg-[#0d1c33] text-slate-800 dark:text-slate-100 placeholder-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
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

        <button
          onClick={onOpenGenerate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/20 transition-all shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Generate Report</span>
        </button>
      </div>

      <div className="p-5 rounded-2xl border bg-white dark:bg-[#0d1c33] border-slate-200/80 dark:border-slate-800 shadow-xs">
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No generated reports found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((report) => {
                  const isExcel = report.fileFormat === "EXCEL";
                  return (
                    <tr key={report.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
                        {report.reportNumber}
                      </td>
                      <td className="py-3.5 font-bold text-slate-900 dark:text-white">{report.title}</td>
                      <td className="py-3.5 text-xs text-slate-500">{report.reportType}</td>
                      <td className="py-3.5 text-xs text-slate-600 dark:text-slate-300">{report.projectName}</td>
                      <td className="py-3.5 text-xs text-slate-500">{report.generatedBy}</td>
                      <td className="py-3.5 text-xs text-slate-500">{new Date(report.createdAt).toLocaleDateString()}</td>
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
                            onClick={() => onPreview(report)}
                            title="View / Print Report"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDownload(report)}
                            title="Download File"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDelete(report.id)}
                            title="Delete Report"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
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
  );
}
