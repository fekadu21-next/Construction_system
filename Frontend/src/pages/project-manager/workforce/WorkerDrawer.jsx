import React from "react";
import { DetailDrawer, StatusBadge, Tabs } from "../../../components/common/index.js";

const TABS = [
  { id: "details", label: "Profile" },
  { id: "attendance", label: "Attendance" },
  { id: "allocation", label: "Allocation" },
];

function Field({ label, children, mono = false }) {
  return (
    <div>
      <span className="block text-[11px] text-slate-400">{label}</span>
      <span className={`font-semibold text-slate-800 dark:text-slate-200 ${mono ? "font-mono" : ""}`}>{children}</span>
    </div>
  );
}

export default function WorkerDrawer({ worker, tab, onTabChange, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(worker)}
      onClose={onClose}
      title={worker?.fullName || "Worker profile"}
      subtitle={`Employee ID: ${worker?.employeeCode || "—"}`}
      badge={<StatusBadge status={worker?.availability === "ON_SITE" ? "ACTIVE" : "AVAILABLE"} />}
    >
      {worker && (
        <div className="space-y-4">
          <Tabs tabs={TABS} activeTab={tab} onChange={onTabChange} size="sm" label="Worker details" />

          {tab === "details" && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <Field label="Trade">{worker.trade || "General laborer"}</Field>
              <Field label="Employment type">
                {worker.employmentType ? worker.employmentType.replace(/_/g, " ") : "Daily laborer"}
              </Field>
              <Field label="Phone" mono>
                {worker.phone || "—"}
              </Field>
              <Field label="Assigned site">{worker.project?.projectName || "Central pool"}</Field>
            </div>
          )}

          {tab === "attendance" && (
            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Today's verified attendance
              </span>
              {worker.todayAttendance ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Status">{worker.todayAttendance.status}</Field>
                  <Field label="Hours worked">{worker.todayAttendance.workHours} hrs</Field>
                  <Field label="Check-in" mono>
                    {worker.todayAttendance.checkInTime || "—"}
                  </Field>
                  <Field label="Recorded by">Site supervisor</Field>
                </div>
              ) : (
                <p className="text-xs italic text-slate-500">No attendance verified for today yet.</p>
              )}
            </div>
          )}

          {tab === "allocation" && (
            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <Field label="Primary project">{worker.project?.projectName || "Unassigned"}</Field>
              <Field label="Responsible supervisor">{worker.project?.supervisor?.fullName || "—"}</Field>
            </div>
          )}
        </div>
      )}
    </DetailDrawer>
  );
}