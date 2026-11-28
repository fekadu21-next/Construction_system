import React from "react";
import { DataTable, StatusBadge } from "../../../components/common/index.js";

const COLUMNS = [
  { key: "fullName", label: "Worker", render: (row) => <span className="font-bold">{row.fullName}</span> },
  { key: "trade", label: "Trade", render: (row) => row.trade || "General laborer" },
  { key: "project", label: "Project", render: (row) => row.project?.projectName || "—" },
  {
    key: "todayStatus",
    label: "Today",
    render: (row) => <StatusBadge status={row.todayAttendance?.status || "NOT_RECORDED"} />,
  },
  { key: "workHours", label: "Hours today", render: (row) => `${row.todayAttendance?.workHours ?? 0} hrs` },
  {
    key: "totalDays",
    label: "Present days",
    render: (row) => `${row.attendanceSummary?.presentDays ?? 0} days`,
  },
];

export default function AttendanceTab({ workers, loading }) {
  return (
    <DataTable
      title="Attendance & productivity"
      subtitle="Daily attendance records and labour hours for the selected project."
      columns={COLUMNS}
      data={workers}
      loading={loading}
      searchPlaceholder="Search workers…"
      searchFields={["fullName", "trade", "project.projectName"]}
      emptyTitle="No attendance records"
      emptyDescription="Supervisors have not submitted attendance for these workers yet."
    />
  );
}