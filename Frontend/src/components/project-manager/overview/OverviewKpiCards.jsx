import { AlertTriangle, Building2, ClipboardCheck, HardHat } from "lucide-react";
import { KpiCard, KpiGrid } from "../../WorkspaceKpiCard.jsx";

const CARDS = [
  {
    key: "assignedProjects",
    label: "Assigned projects",
    hint: "Total portfolio",
    icon: Building2,
    tone: "blue",
    to: "/project-manager/projects",
  },
  {
    key: "projectsInProgress",
    label: "In progress",
    hint: "Active delivery",
    icon: HardHat,
    tone: "emerald",
    to: "/project-manager/projects",
  },
  {
    key: "delayedProjects",
    label: "Delayed projects",
    hint: "Needs recovery plan",
    icon: AlertTriangle,
    tone: "rose",
    to: "/project-manager/projects",
  },
  {
    key: "pendingApprovals",
    label: "Pending requests",
    hint: "Material, equipment & workforce",
    icon: ClipboardCheck,
    tone: "amber",
    to: "/project-manager/dashboard#pending-requests-section",
  },
];

export default function OverviewKpiCards({ metrics }) {
  return (
    <KpiGrid>
      {CARDS.map((card) => (
        <KpiCard
          key={card.key}
          label={card.label}
          value={metrics?.[card.key] ?? 0}
          hint={card.hint}
          icon={card.icon}
          tone={card.tone}
          to={card.to}
        />
      ))}
    </KpiGrid>
  );
}
