import React, { useState } from "react";
import { Building2, DollarSign, Layers, Receipt } from "lucide-react";
import { EmptyState, PageShell, RefreshButton, Tabs } from "../../components/common/index.js";
import { dateOnly, toDateInput } from "../../lib/dates.js";
import { usePlanningBudget } from "./planning-budget/usePlanningBudget.js";
import ProjectInfoTab from "./planning-budget/ProjectInfoTab.jsx";
import ResourcePlanTab from "./planning-budget/ResourcePlanTab.jsx";
import CostEstimationTab from "./planning-budget/CostEstimationTab.jsx";
import ExpenseMonitoringTab from "./planning-budget/ExpenseMonitoringTab.jsx";
import {
  DocumentModal,
  PlanningExpenseModal,
  ProjectInfoModal,
  ResourceHistoryDrawer,
  ResourcePlanModal,
} from "./planning-budget/PlanningModals.jsx";

const TABS = [
  { id: "info", label: "Project Information", icon: Building2 },
  { id: "resources", label: "Resource Plan", icon: Layers },
  { id: "budget", label: "Cost Estimation & Budget", icon: DollarSign },
  { id: "expenses", label: "Expense Monitoring", icon: Receipt },
];

const EMPTY_RESOURCE = {
  isOpen: false,
  isEdit: false,
  id: null,
  category: "LABOR",
  subCategory: "",
  name: "",
  specification: "",
  unit: "workers",
  plannedQuantity: "",
  expectedDuration: "",
  durationUnit: "DAYS",
  ownershipType: "OWNED",
  estimatedUnitRate: "",
  requiredDate: "",
  notes: "",
  revisionReason: "",
};

export default function PMPlanningBudgetPage() {
  const p = usePlanningBudget();
  const [infoModal, setInfoModal] = useState({ isOpen: false, clientName: "", contractValue: "", scopeSummary: "", description: "" });
  const [docModal, setDocModal] = useState({ isOpen: false, title: "", category: "BOQ", fileUrl: "", version: "1.0", description: "" });
  const [resModal, setResModal] = useState(EMPTY_RESOURCE);
  const [expModal, setExpModal] = useState({
    isOpen: false,
    category: "MATERIALS",
    description: "",
    amount: "",
    expenseDate: toDateInput(),
    referenceNumber: "",
    vendor: "",
    receiptUrl: "",
    notes: "",
  });
  const [historyResource, setHistoryResource] = useState(null);

  if (!p.selectedProjectId) {
    return (
      <PageShell title="Project Planning & Budget" subtitle="Select a project from the top bar to manage planning and budget.">
        <EmptyState
          icon={Building2}
          title="No Project Selected"
          description="Select an active project from the top bar to manage planning and budget."
        />
      </PageShell>
    );
  }

  const subtitle = p.overview?.project
    ? `${p.overview.project.projectCode} — ${p.overview.project.projectName}`
    : "Establish project scope, resource baseline, budget allocations, and track actual expenses.";

  return (
    <PageShell
      title="Project Planning & Budget"
      subtitle={subtitle}
      actions={<RefreshButton onClick={p.query.reload} loading={p.query.loading} />}
      toast={p.toast}
      onDismissToast={p.dismissToast}
      query={p.query}
    >
      <Tabs tabs={TABS} activeTab={p.activeTab} onChange={p.setActiveTab} />

      {p.activeTab === "info" && (
        <ProjectInfoTab
          overview={p.overview}
          isClosed={p.isClosed}
          fmtMoney={p.fmtMoney}
          onEditInfo={() =>
            setInfoModal({
              isOpen: true,
              clientName: p.overview.project.clientName || "",
              contractValue: p.overview.project.contractValue || "",
              scopeSummary: p.overview.project.scopeSummary || "",
              description: p.overview.project.description || "",
            })
          }
          onOpenAddDoc={() => setDocModal({ isOpen: true, title: "", category: "BOQ", fileUrl: "", version: "1.0", description: "" })}
          onArchiveDoc={p.archiveDocument}
        />
      )}

      {p.activeTab === "resources" && (
        <ResourcePlanTab
          resources={p.resources}
          totals={p.resourceTotals}
          isClosed={p.isClosed}
          fmtMoney={p.fmtMoney}
          search={p.resSearch}
          onSearch={p.setResSearch}
          categoryFilter={p.resCategoryFilter}
          onCategoryFilter={p.setResCategoryFilter}
          statusFilter={p.resStatusFilter}
          onStatusFilter={p.setResStatusFilter}
          onAdd={() => setResModal({ ...EMPTY_RESOURCE, isOpen: true })}
          onEdit={(r) =>
            setResModal({
              isOpen: true,
              isEdit: true,
              id: r.id,
              category: r.category,
              subCategory: r.subCategory || "",
              name: r.name,
              specification: r.specification || "",
              unit: r.unit,
              plannedQuantity: r.plannedQuantity,
              expectedDuration: r.expectedDuration || "",
              durationUnit: r.durationUnit || "DAYS",
              ownershipType: r.ownershipType || "OWNED",
              estimatedUnitRate: r.estimatedUnitRate,
              requiredDate: dateOnly(r.requiredDate) || "",
              notes: r.notes || "",
              revisionReason: "",
            })
          }
          onToggleArchive={p.toggleArchiveResource}
          onViewHistory={setHistoryResource}
        />
      )}

      {p.activeTab === "budget" && (
        <CostEstimationTab
          budgetSummary={p.budgetSummary}
          allocForm={p.allocForm}
          setAllocForm={p.setAllocForm}
          isClosed={p.isClosed}
          saving={p.busy}
          fmtMoney={p.fmtMoney}
          onSave={p.saveAllocations}
        />
      )}

      {p.activeTab === "expenses" && (
        <ExpenseMonitoringTab
          expenseData={p.expenseData}
          isClosed={p.isClosed}
          fmtMoney={p.fmtMoney}
          search={p.expSearch}
          onSearch={p.setExpSearch}
          categoryFilter={p.expCategoryFilter}
          onCategoryFilter={p.setExpCategoryFilter}
          onOpenRecord={() => setExpModal((m) => ({ ...m, isOpen: true }))}
        />
      )}

      <ProjectInfoModal
        state={infoModal}
        setState={setInfoModal}
        currency={p.currency}
        loading={p.busy}
        onClose={() => setInfoModal((m) => ({ ...m, isOpen: false }))}
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await p.saveProjectInfo({
            clientName: infoModal.clientName,
            contractValue: infoModal.contractValue ? Number(infoModal.contractValue) : null,
            scopeSummary: infoModal.scopeSummary,
            description: infoModal.description,
          });
          if (ok) setInfoModal((m) => ({ ...m, isOpen: false }));
        }}
      />

      <DocumentModal
        state={docModal}
        setState={setDocModal}
        loading={p.busy}
        onClose={() => setDocModal((m) => ({ ...m, isOpen: false }))}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await p.addDocument(docModal)) setDocModal((m) => ({ ...m, isOpen: false }));
        }}
      />

      <ResourcePlanModal
        state={resModal}
        setState={setResModal}
        currency={p.currency}
        loading={p.busy}
        onClose={() => setResModal((m) => ({ ...m, isOpen: false }))}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await p.saveResource(resModal)) setResModal((m) => ({ ...m, isOpen: false }));
        }}
      />

      <PlanningExpenseModal
        state={expModal}
        setState={setExpModal}
        currency={p.currency}
        loading={p.busy}
        onClose={() => setExpModal((m) => ({ ...m, isOpen: false }))}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await p.createExpense({ ...expModal, amount: Number(expModal.amount) })) {
            setExpModal((m) => ({ ...m, isOpen: false, description: "", amount: "", referenceNumber: "" }));
          }
        }}
      />

      <ResourceHistoryDrawer resource={historyResource} fmtMoney={p.fmtMoney} onClose={() => setHistoryResource(null)} />
    </PageShell>
  );
}
