import {
  Activity,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Clock,
  Gauge,
  ListChecks,
  Package,
  PiggyBank,
  ReceiptText,
  Target,
  Timer,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { KpiCard, KpiGrid } from "../../WorkspaceKpiCard.jsx";

const KPI_ICONS = {
  actualProgress: TrendingUp,
  plannedProgress: Target,
  completedActivities: CheckCircle2,
  delayedActivities: AlertTriangle,
  totalActivities: ListChecks,
  inProgressActivities: Clock,
  materialItemsUsed: Package,
  materialsReceived: Boxes,
  plannedMaterialItems: Boxes,
  materialExpenses: Wallet,
  equipmentInUse: Truck,
  equipmentFleet: Truck,
  operatingHours: Timer,
  equipmentExpenses: Wallet,
  assignedWorkers: Users,
  plannedWorkers: Users,
  actualWorkHours: Clock,
  overtimeHours: Timer,
  totalResourceExpenses: Wallet,
  totalBudget: Wallet,
  actualExpenses: ReceiptText,
  remainingBudget: PiggyBank,
  budgetUtilization: Gauge,
};

function resolveIcon(kpi) {
  if (kpi?.key && KPI_ICONS[kpi.key]) return KPI_ICONS[kpi.key];
  const label = String(kpi?.label || "").toLowerCase();
  if (label.includes("budget") || label.includes("expense") || label.includes("cost")) {
    return Wallet;
  }
  if (label.includes("delay")) return AlertTriangle;
  if (label.includes("worker")) return Users;
  if (label.includes("equipment")) return Truck;
  if (label.includes("material")) return Package;
  if (label.includes("progress") || label.includes("activity")) return Activity;
  return Activity;
}

export default function ReportKpiCards({ kpis = [] }) {
  return (
    <KpiGrid>
      {kpis.map((kpi) => (
        <KpiCard
          key={kpi.key || kpi.label}
          label={kpi.label}
          value={kpi.value}
          hint={kpi.hint}
          icon={resolveIcon(kpi)}
          tone={kpi.tone || "slate"}
        />
      ))}
    </KpiGrid>
  );
}
