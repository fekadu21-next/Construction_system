// pages/site-engineer/dashboard/QuickActions.jsx
import React from "react";
import { ClipboardList, FileText, Package, Wrench } from "lucide-react";
import { Button } from "../../../components/common/index.js";

const ACTIONS = [
  { to: "/site-engineer/daily-activities", icon: ClipboardList, label: "Log daily activity", primary: true },
  { to: "/site-engineer/material-requests", icon: Package, label: "Request materials" },
  { to: "/site-engineer/progress-reports", icon: FileText, label: "Submit progress report" },
  { to: "/site-engineer/equipment", icon: Wrench, label: "Equipment and plant" },
];

export default function QuickActions() {
  return (
    <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
      {ACTIONS.map(({ to, icon, label, primary }) => (
        <Button key={to} to={to} icon={icon} variant={primary ? "primary" : "outline"}>
          {label}
        </Button>
      ))}
    </nav>
  );
}