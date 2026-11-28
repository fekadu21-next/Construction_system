import React from "react";
import { Archive, Edit2, FileText, Plus } from "lucide-react";
import { StatusBadge } from "../../../components/common/index.js";

export default function ProjectInfoTab({ overview, isClosed, fmtMoney, onEditInfo, onOpenAddDoc, onArchiveDoc }) {
  const project = overview?.project;
  if (!project) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">Project Scope & Baseline Details</h3>
            <p className="text-xs text-slate-500">Authoritative project metadata from GM assignment</p>
          </div>
          {!isClosed && (
            <button
              onClick={onEditInfo}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Edit2 className="w-3.5 h-3.5" /> Update Scope & Client Info
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-xs text-slate-500">Project Name & Code</span>
            <p className="font-bold">
              {project.projectName} ({project.projectCode})
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Client</span>
            <p className="font-semibold">{project.clientName || "Not specified"}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Location</span>
            <p className="font-semibold">{project.location}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Contract Value</span>
            <p className="font-semibold">{project.contractValue ? fmtMoney(project.contractValue) : "N/A"}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Planned Dates</span>
            <p className="font-semibold">
              {new Date(project.startDate).toLocaleDateString()} —{" "}
              {project.endDate ? new Date(project.endDate).toLocaleDateString() : "TBD"}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Status</span>
            <div className="mt-0.5">
              <StatusBadge status={project.status} />
            </div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-xs text-slate-500">Description & Scope</span>
            <p className="mt-1 text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {project.scopeSummary || project.description || "No scope summary recorded."}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500">
              Assigned Site Engineers ({project.assignedSiteEngineers.length})
            </span>
            <div className="mt-1 flex flex-wrap gap-2">
              {project.assignedSiteEngineers.length === 0 ? (
                <span className="text-xs text-slate-400">No Site Engineers assigned yet.</span>
              ) : (
                project.assignedSiteEngineers.map((se) => (
                  <span key={se.id} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                    {se.fullName}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">BOQ, Drawings, Specifications & Documents</h3>
            <p className="text-xs text-slate-500">Project planning & engineering reference documents</p>
          </div>
          {!isClosed && (
            <button
              onClick={onOpenAddDoc}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add Document
            </button>
          )}
        </div>
        {overview.documents?.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No planning documents uploaded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {overview.documents.map((d) => (
              <div key={d.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-blue-500 shrink-0" />
                  <div>
                    <p className="text-sm font-bold">
                      {d.title} <span className="text-xs font-normal text-slate-500">v{d.version}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {d.category} • Uploaded by {d.uploadedBy?.fullName || "PM"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={d.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200"
                  >
                    Open
                  </a>
                  {!isClosed && (
                    <button
                      onClick={() => onArchiveDoc(d.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Archive document"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
