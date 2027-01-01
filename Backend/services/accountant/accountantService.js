import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";
import pool from "../../config/db.js";
import { notificationService } from "../notificationService.js";
import { materialService } from "../procurement/materialService.js";
import { dashboardService } from "../general-manager/dashboardService.js";

const REPORT_CATEGORY_LABELS = {
  LABOR_COST_REPORT: "Labor Cost Report",
  MATERIAL_COST_REPORT: "Material Cost Report",
  EQUIPMENT_COST_REPORT: "Equipment Cost Report",
  OTHER_OPERATIONAL_COST_REPORT: "Other Operational Cost Report",
  COMBINED_PROJECT_FINANCIAL_REPORT: "Combined Project Financial Report",
  EQUIPMENT_OTHER_COST_REPORT: "Equipment & Other Costs Report",
};

const VALID_REPORT_TYPES = Object.keys(REPORT_CATEGORY_LABELS);

const createAppError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

export const accountantService = {
  /**
   * Resolve project scope for the logged-in user.
   * General Manager & Admin retain unrestricted access to all projects.
   * Accountants are strictly restricted to their ACTIVE ProjectStaffAssignment projects.
   */
  async resolveAuthorizedProjectScope(userContext = {}, requestedProjectId = null) {
    const { actorId, userRole } = userContext || {};
    const normRole = (userRole || "").toUpperCase();
    const isRequestedSpecific =
      requestedProjectId &&
      requestedProjectId !== "all" &&
      requestedProjectId !== "ALL" &&
      requestedProjectId !== "undefined" &&
      requestedProjectId !== "null" &&
      String(requestedProjectId).trim() !== "";

    if (!actorId || normRole === "GENERAL_MANAGER" || normRole === "ADMIN") {
      return {
        isUnrestricted: true,
        assignedProjectIds: null,
        scopedProjectIds: isRequestedSpecific ? [requestedProjectId] : null,
      };
    }

    const assignments = await prisma.projectStaffAssignment.findMany({
      where: {
        userId: actorId,
        role: "ACCOUNTANT",
        status: "ACTIVE",
        project: { archivedAt: null },
      },
      select: { projectId: true },
    });

    const assignedProjectIds = [...new Set(assignments.map((a) => a.projectId))];

    if (isRequestedSpecific) {
      if (!assignedProjectIds.includes(requestedProjectId)) {
        const err = new Error("Access denied: You are not assigned to this project.");
        err.statusCode = 403;
        throw err;
      }
      return {
        isUnrestricted: false,
        assignedProjectIds,
        scopedProjectIds: [requestedProjectId],
      };
    }

    return {
      isUnrestricted: false,
      assignedProjectIds,
      scopedProjectIds: assignedProjectIds,
    };
  },

  async assertProjectAccess(projectId, actorId, userRole) {
    if (!projectId) return;
    await this.resolveAuthorizedProjectScope({ actorId, userRole }, projectId);
  },

  /**
   * Financial Dashboard Overview
   */
  async getDashboardMetrics(projectId, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) {
      projWhere.id = { in: scope.scopedProjectIds };
    }

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
        budget: true,
        currency: true,
        status: true,
        supervisor: { select: { fullName: true } },
        projectManager: { select: { fullName: true } },
        staffAssignments: {
          where: {
            status: "ACTIVE",
            role: { in: ["SUPERVISOR", "SUPERVISER", "PROJECT_MANAGER"] },
          },
          select: {
            role: true,
            user: { select: { fullName: true } },
          },
          orderBy: { assignedAt: "desc" },
        },
      },
    });

    const projectIds = projects.map((p) => p.id);
    const totalApprovedBudget = projects.reduce((sum, p) => sum + Number(p.budget || 0), 0);

    // Financially recognized expenses (APPROVED or POSTED) — unified across Overview, Budgets, Analysis & Reports
    const [expenses, pendingExpenseStats] = await Promise.all([
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          approvalStatus: { in: ["APPROVED", "POSTED"] },
        },
        select: {
          id: true,
          projectId: true,
          referenceNumber: true,
          category: true,
          description: true,
          amount: true,
          expenseDate: true,
          createdAt: true,
          approvalStatus: true,
          project: {
            select: { projectName: true, projectCode: true },
          },
          recordedBy: {
            select: { id: true, fullName: true },
          },
        },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.projectExpense.aggregate({
        where: {
          projectId: { in: projectIds },
          approvalStatus: { in: ["PENDING", "SUBMITTED", "DRAFT"] },
        },
        _count: { id: true },
        _sum: { amount: true },
      }),
    ]);

    const actualRecordedExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const remainingBudget = Math.max(0, totalApprovedBudget - actualRecordedExpenses);
    const budgetUtilization = totalApprovedBudget > 0
      ? Math.round((actualRecordedExpenses / totalApprovedBudget) * 10000) / 100
      : 0;

    // Expenses breakdown by category (Real database totals)
    const categoryTotals = {
      LABOR: 0,
      MATERIALS: 0,
      EQUIPMENT: 0,
      TRANSPORTATION: 0,
      FUEL: 0,
      MAINTENANCE: 0,
      UTILITIES: 0,
      OTHER: 0,
    };

    expenses.forEach((e) => {
      const cat = (e.category || "OTHER").toUpperCase();
      const amt = Number(e.amount || 0);
      if (categoryTotals[cat] !== undefined) {
        categoryTotals[cat] += amt;
      } else {
        categoryTotals.OTHER += amt;
      }
    });

    // Today's project expenses calculation (Real records for today)
    const nowForToday = new Date();
    const todayY = nowForToday.getFullYear();
    const todayM = nowForToday.getMonth();
    const todayD = nowForToday.getDate();
    const todayISO = nowForToday.toISOString().slice(0, 10);

    const isDateToday = (dVal) => {
      if (!dVal) return false;
      const d = new Date(dVal);
      if (isNaN(d.getTime())) return false;
      if (d.toISOString().slice(0, 10) === todayISO) return true;
      return d.getFullYear() === todayY && d.getMonth() === todayM && d.getDate() === todayD;
    };

    const todayExpensesList = expenses.filter(
      (e) => isDateToday(e.expenseDate) || isDateToday(e.createdAt)
    );

    const todayCategoryTotals = {
      materials: 0,
      transportation: 0,
      labor: 0,
      equipment: 0,
      fuel: 0,
      other: 0,
    };

    todayExpensesList.forEach((e) => {
      const cat = (e.category || "OTHER").toUpperCase();
      const amt = Number(e.amount || 0);
      if (cat.includes("MATER")) {
        todayCategoryTotals.materials += amt;
      } else if (cat.includes("TRANS")) {
        todayCategoryTotals.transportation += amt;
      } else if (cat.includes("LABOR")) {
        todayCategoryTotals.labor += amt;
      } else if (cat.includes("EQUIP")) {
        todayCategoryTotals.equipment += amt;
      } else if (cat.includes("FUEL")) {
        todayCategoryTotals.fuel += amt;
      } else {
        todayCategoryTotals.other += amt;
      }
    });

    const todayTotalExpenses = Object.values(todayCategoryTotals).reduce((a, b) => a + b, 0);

    const formatTimeAgo = (date) => {
      if (!date) return "Recently";
      const diffMs = Math.max(0, Date.now() - new Date(date).getTime());
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return "Yesterday";
      return `${diffDays}d ago`;
    };

    const recentActivities = expenses.slice(0, 6).map((e) => {
      let icon = "⚡";
      const cat = (e.category || "OTHER").toUpperCase();
      if (cat.includes("MATER")) icon = "🧱";
      else if (cat.includes("TRANS")) icon = "🚚";
      else if (cat.includes("LABOR")) icon = "👷‍♂️";
      else if (cat.includes("EQUIP")) icon = "🚜";
      else if (cat.includes("FUEL")) icon = "⛽";

      return {
        id: e.id,
        title: `${e.category || "General"} Expense Recorded`,
        desc: `${e.project?.projectName ? `${e.project.projectName} • ` : ""}${e.description || e.category || "Expense"} (ETB ${Number(e.amount || 0).toLocaleString()})`,
        time: formatTimeAgo(e.expenseDate || e.createdAt),
        icon,
        type: e.category?.toLowerCase() || "expense",
      };
    });

    // Pending expense approvals
    const pendingExpensesCount = await prisma.projectExpense.count({
      where: {
        projectId: { in: projectIds },
        approvalStatus: { in: ["PENDING", "DRAFT", "SUBMITTED"] },
      },
    });

    // Committed procurement costs from unpaid / approved supplier invoices
    const invoices = await prisma.supplierInvoice.findMany({
      where: {
        projectId: { in: projectIds },
        status: { in: ["PENDING_APPROVAL", "APPROVED"] },
      },
    });

    const outstandingSupplierPayables = invoices.reduce((sum, inv) => sum + Number(inv.balanceDue || 0), 0);
    const committedProcurementCosts = invoices
      .filter((inv) => inv.status === "APPROVED")
      .reduce((sum, inv) => sum + Number(inv.balanceDue || 0), 0);

    // Total payments recorded
    const payments = await prisma.payment.findMany({
      where: {
        projectId: { in: projectIds },
      },
    });
    const totalPaymentsRecorded = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    // Monthly expenditure trend (Last 6 months)
    const monthlyTrends = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1));
      const end = new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59));

      const monthExpenses = expenses.filter((e) => {
        const expDate = new Date(e.expenseDate);
        return expDate >= start && expDate <= end;
      });

      const total = monthExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
      monthlyTrends.push({
        monthName: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        total: Math.round(total * 100) / 100,
        labor: Math.round(monthExpenses.filter((e) => e.category === "LABOR").reduce((s, e) => s + Number(e.amount), 0) * 100) / 100,
        materials: Math.round(monthExpenses.filter((e) => e.category === "MATERIALS").reduce((s, e) => s + Number(e.amount), 0) * 100) / 100,
      });
    }

    // High risk projects (Over 85% budget utilization)
    const projectSummaries = await Promise.all(
      projects.map(async (p) => {
        const pExp = expenses.filter((e) => e.projectId === p.id);
        const spent = pExp.reduce((s, e) => s + Number(e.amount || 0), 0);
        const pBudget = Number(p.budget || 0);
        const util = pBudget > 0 ? Math.round((spent / pBudget) * 10000) / 100 : 0;
        const isHighRisk = util >= 85.0;

        const assignedSupervisor = (p.staffAssignments || []).find(
          (sa) => sa.role === "SUPERVISOR" || sa.role === "SUPERVISER"
        )?.user?.fullName;
        const assignedManager = (p.staffAssignments || []).find(
          (sa) => sa.role === "PROJECT_MANAGER"
        )?.user?.fullName;

        return {
          id: p.id,
          projectName: p.projectName,
          projectCode: p.projectCode,
          location: p.location || "—",
          status: p.status || "PLANNED",
          supervisorName: p.supervisor?.fullName || assignedSupervisor || "Unassigned",
          projectManagerName: p.projectManager?.fullName || assignedManager || "Unassigned",
          budget: pBudget,
          spent: Math.round(spent * 100) / 100,
          remaining: Math.max(0, Math.round((pBudget - spent) * 100) / 100),
          utilization: util,
          isHighRisk,
          currency: p.currency,
        };
      })
    );

    const recentTransactions = expenses.slice(0, 8).map((e) => ({
      id: e.id,
      referenceNumber: e.referenceNumber || "-",
      transactionDate: e.expenseDate || e.createdAt,
      projectId: e.projectId,
      projectName: e.project?.projectName || "Project",
      projectCode: e.project?.projectCode || "",
      category: e.category || "OTHER",
      description: e.description || e.category || "Expense",
      amount: Math.round(Number(e.amount || 0) * 100) / 100,
      recordedBy: e.recordedBy?.fullName || "System",
      approvalStatus: e.approvalStatus,
    }));

    const financialAlerts = [];
    projectSummaries.forEach((ps) => {
      if (ps.utilization > 100) {
        financialAlerts.push({
          id: `over-${ps.id}`,
          severity: "CRITICAL",
          title: `Budget Exceeded: ${ps.projectName}`,
          message: `Spending at ${ps.utilization}% (${ps.spent.toLocaleString()} / ${ps.budget.toLocaleString()} ETB)`,
          projectId: ps.id,
          link: `/accountant/budgets?projectId=${ps.id}`,
        });
      } else if (ps.utilization >= 85) {
        financialAlerts.push({
          id: `near-${ps.id}`,
          severity: "WARNING",
          title: `Approaching Budget Limit: ${ps.projectName}`,
          message: `${ps.utilization}% of allocated budget utilized`,
          projectId: ps.id,
          link: `/accountant/budgets?projectId=${ps.id}`,
        });
      }
    });
    if (pendingExpensesCount > 0) {
      financialAlerts.push({
        id: "pending-expenses",
        severity: "INFO",
        title: `${pendingExpensesCount} Pending Expense Approval(s)`,
        message: "Submitted expense entries awaiting accountant review.",
        link: "/accountant/expenses?approvalStatus=SUBMITTED",
      });
    }

    return {
      totalProjects: projects.length,
      totalBudget: Math.round(totalApprovedBudget * 100) / 100,
      approvedBudget: Math.round(totalApprovedBudget * 100) / 100,
      actualExpenses: Math.round(actualRecordedExpenses * 100) / 100,
      remainingBudget: Math.round(remainingBudget * 100) / 100,
      totalLaborCosts: Math.round(categoryTotals.LABOR * 100) / 100,
      totalProcurementCosts: Math.round(categoryTotals.MATERIALS * 100) / 100,
      budgetUtilization,
      budgetUtilizationPercentage: budgetUtilization,
      committedProcurementCosts: Math.round(committedProcurementCosts * 100) / 100,
      outstandingSupplierPayables: Math.round(outstandingSupplierPayables * 100) / 100,
      totalPaymentsRecorded: Math.round(totalPaymentsRecorded * 100) / 100,
      pendingExpensesCount,
      pendingExpensesAmount: Math.round(Number(pendingExpenseStats?._sum?.amount || 0) * 100) / 100,
      recentTransactions,
      financialAlerts,
      todayExpenses: {
        total: Math.round(todayTotalExpenses * 100) / 100,
        count: todayExpensesList.length,
        categories: {
          materials: Math.round(todayCategoryTotals.materials * 100) / 100,
          transportation: Math.round(todayCategoryTotals.transportation * 100) / 100,
          labor: Math.round(todayCategoryTotals.labor * 100) / 100,
          equipment: Math.round(todayCategoryTotals.equipment * 100) / 100,
          fuel: Math.round(todayCategoryTotals.fuel * 100) / 100,
          other: Math.round(todayCategoryTotals.other * 100) / 100,
        },
      },
      categoryTotals: {
        labor: Math.round(categoryTotals.LABOR * 100) / 100,
        materials: Math.round(categoryTotals.MATERIALS * 100) / 100,
        equipment: Math.round(categoryTotals.EQUIPMENT * 100) / 100,
        transportation: Math.round(categoryTotals.TRANSPORTATION * 100) / 100,
        fuel: Math.round(categoryTotals.FUEL * 100) / 100,
        maintenance: Math.round(categoryTotals.MAINTENANCE * 100) / 100,
        utilities: Math.round(categoryTotals.UTILITIES * 100) / 100,
        other: Math.round(categoryTotals.OTHER * 100) / 100,
      },
      monthlyTrends,
      recentActivities,
      projects: projectSummaries,
      currency: "ETB",
    };
  },

  /**
   * Budget Management & Revisions
   */
  async getBudgets(projectId, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) {
      projWhere.id = { in: scope.scopedProjectIds };
    }

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
        budget: true,
        currency: true,
        status: true,
        startDate: true,
        endDate: true,
        supervisor: {
          select: {
            id: true,
            fullName: true,
          },
        },
        projectManager: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        staffAssignments: {
          where: {
            status: "ACTIVE",
            role: { in: ["SUPERVISOR", "SUPERVISER", "PROJECT_MANAGER"] },
          },
          select: {
            role: true,
            user: { select: { fullName: true } },
          },
          orderBy: { assignedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const projectIds = projects.map((p) => p.id);

    // Get approved/posted expenses for these projects
    const expenses = await prisma.projectExpense.findMany({
      where: {
        projectId: { in: projectIds },
        approvalStatus: { in: ["APPROVED", "POSTED"] },
      },
      select: {
        id: true,
        projectId: true,
        category: true,
        amount: true,
      },
    });

    // Get category budgets
    const where = {};
    if (scope.scopedProjectIds !== null) {
      where.projectId = { in: scope.scopedProjectIds };
    }

    const categoryBudgets = await prisma.projectBudget.findMany({
      where,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, budget: true, currency: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Project summary with total allocated budget, spent, remaining, utilization
    const projectSummaries = projects.map((p) => {
      const pExpenses = expenses.filter((e) => e.projectId === p.id);
      const spent = pExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const allocatedBudget = Number(p.budget || 0);
      const remaining = Math.max(0, allocatedBudget - spent);
      const utilization = allocatedBudget > 0 ? Math.round((spent / allocatedBudget) * 10000) / 100 : 0;

      // Category breakdown for this project (use latest record per category to avoid double-counting revisions)
      const pCategoryBudgets = categoryBudgets.filter((b) => b.projectId === p.id);

      let laborBudget = 0;
      let procurementBudget = 0;
      let equipmentBudget = 0;
      let otherBudget = 0;

      const seenCategories = new Set();
      let usedStructuredRow = false;

      // categoryBudgets is ordered by createdAt desc, so first occurrence per category is the latest
      pCategoryBudgets.forEach((b) => {
        const hasStructuredFields =
          Number(b.laborBudget || 0) > 0 ||
          Number(b.materialsBudget || 0) > 0 ||
          Number(b.equipmentBudget || 0) > 0 ||
          Number(b.otherBudget || 0) > 0 ||
          Number(b.transportationBudget || 0) > 0 ||
          Number(b.overheadBudget || 0) > 0 ||
          Number(b.subcontractorBudget || 0) > 0 ||
          Number(b.contingencyReserve || 0) > 0;

        if (hasStructuredFields && !usedStructuredRow) {
          usedStructuredRow = true;
          laborBudget += Number(b.laborBudget || 0);
          procurementBudget += Number(b.materialsBudget || 0);
          equipmentBudget += Number(b.equipmentBudget || 0);
          otherBudget +=
            Number(b.otherBudget || 0) +
            Number(b.transportationBudget || 0) +
            Number(b.overheadBudget || 0) +
            Number(b.subcontractorBudget || 0) +
            Number(b.contingencyReserve || 0);
        }

        const cat = (b.category || "OVERALL").toUpperCase();
        if (cat === "OVERALL" || seenCategories.has(cat)) return;
        seenCategories.add(cat);

        const alloc = Number(b.revisedAmount || b.allocatedAmount || 0);
        if (cat === "LABOR" && Number(b.laborBudget || 0) === 0) laborBudget += alloc;
        else if ((cat === "MATERIALS" || cat === "PROCUREMENT") && Number(b.materialsBudget || 0) === 0) procurementBudget += alloc;
        else if (cat === "EQUIPMENT" && Number(b.equipmentBudget || 0) === 0) equipmentBudget += alloc;
        else if (["OTHER", "TRANSPORTATION", "FUEL", "MAINTENANCE", "UTILITIES", "SUBCONTRACTOR", "OVERHEAD"].includes(cat) && Number(b.otherBudget || 0) === 0) otherBudget += alloc;
      });

      // Actual spent breakdown by category (matches Overview calculation)
      let laborSpent = 0;
      let procurementSpent = 0;
      let equipmentSpent = 0;
      let otherSpent = 0;

      pExpenses.forEach((e) => {
        const cat = (e.category || "OTHER").toUpperCase();
        const amt = Number(e.amount || 0);
        if (cat === "LABOR") laborSpent += amt;
        else if (cat === "MATERIALS" || cat === "PROCUREMENT") procurementSpent += amt;
        else if (cat === "EQUIPMENT") equipmentSpent += amt;
        else otherSpent += amt;
      });

      const budgetStatus = utilization > 100 ? "OVER_BUDGET" : utilization >= 85 ? "NEAR_LIMIT" : "WITHIN_BUDGET";

      const assignedSupervisor = (p.staffAssignments || []).find(
        (sa) => sa.role === "SUPERVISOR" || sa.role === "SUPERVISER"
      )?.user?.fullName;
      const assignedManager = (p.staffAssignments || []).find(
        (sa) => sa.role === "PROJECT_MANAGER"
      )?.user?.fullName;
      const resolvedManagerName = p.projectManager?.fullName || assignedManager || null;
      const resolvedSupervisorName = p.supervisor?.fullName || assignedSupervisor || null;

      return {
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location || "—",
        allocatedBudget,
        budget: allocatedBudget,
        plannedBudget: allocatedBudget,
        laborBudget: Math.round(laborBudget * 100) / 100,
        procurementBudget: Math.round(procurementBudget * 100) / 100,
        equipmentBudget: Math.round(equipmentBudget * 100) / 100,
        otherBudget: Math.round(otherBudget * 100) / 100,
        laborSpent: Math.round(laborSpent * 100) / 100,
        procurementSpent: Math.round(procurementSpent * 100) / 100,
        equipmentSpent: Math.round(equipmentSpent * 100) / 100,
        otherSpent: Math.round(otherSpent * 100) / 100,
        spent: Math.round(spent * 100) / 100,
        remaining: Math.round(remaining * 100) / 100,
        utilization,
        budgetStatus,
        currency: p.currency || "ETB",
        status: p.status,
        projectManager: resolvedManagerName,
        projectManagerName: resolvedManagerName || "Unassigned",
        supervisorName: resolvedSupervisorName || "Unassigned",
        categoryBudgets: pCategoryBudgets,
      };
    });

    const totalAllocatedBudget = projects.reduce((sum, p) => sum + Number(p.budget || 0), 0);
    const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const totalRemaining = Math.max(0, totalAllocatedBudget - totalSpent);
    const overallUtilization = totalAllocatedBudget > 0
      ? Math.round((totalSpent / totalAllocatedBudget) * 10000) / 100
      : 0;

    return {
      summary: {
        totalAllocatedBudget: Math.round(totalAllocatedBudget * 100) / 100,
        totalSpent: Math.round(totalSpent * 100) / 100,
        totalRemaining: Math.round(totalRemaining * 100) / 100,
        overallUtilization,
      },
      projects: projectSummaries,
      categoryBudgets,
      records: categoryBudgets,
    };
  },

  async updateProjectAllocatedBudget(projectId, { budget, reason }, actorId, userRole = null) {
    if (!projectId || budget === undefined || budget === null) {
      throw new Error("Project ID and allocated budget amount are required");
    }
    await this.assertProjectAccess(projectId, actorId, userRole);
    const numBudget = Number(budget);
    if (isNaN(numBudget) || numBudget < 0) {
      throw new Error("Budget must be a valid positive number");
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: { budget: numBudget },
      select: { id: true, projectName: true, projectCode: true, budget: true, currency: true },
    });

    // Record in project_budgets as OVERALL revision
    await prisma.projectBudget.create({
      data: {
        projectId,
        category: "OVERALL",
        allocatedAmount: numBudget,
        revisionReason: reason || "Allocated budget updated",
        fiscalYear: new Date().getFullYear(),
        status: "APPROVED",
        createdById: actorId,
        approvedById: actorId,
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "UPDATE_PROJECT_ALLOCATED_BUDGET",
          entityType: "Project",
          entityId: projectId,
          details: { newBudget: numBudget, reason },
        },
      });

      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        title: "Project Allocated Budget Updated",
        message: `Allocated budget for "${updated.projectName}" set to ${numBudget.toLocaleString()} ETB`,
        type: "INFO",
        category: "BUDGET",
        link: "/accountant/budgets",
      });
    } catch (e) {
      console.warn("Audit log notice:", e.message);
    }

    return updated;
  },

  async createOrReviseBudget(data, actorId, userRole = null) {
    const { projectId, category, allocatedAmount, revisedAmount, revisionReason, fiscalPeriod = "2026", updateProjectBudget } = data;

    if (!projectId || !category || allocatedAmount === undefined) {
      throw new Error("Project ID, category, and allocated budget amount are required");
    }
    await this.assertProjectAccess(projectId, actorId, userRole);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new Error("Project not found");
    }

    const numAllocated = Number(allocatedAmount);
    const numRevised = revisedAmount ? Number(revisedAmount) : null;

    // If OVERALL category or updateProjectBudget flag is set, update project.budget
    if (category === "OVERALL" || updateProjectBudget) {
      await prisma.project.update({
        where: { id: projectId },
        data: { budget: numRevised || numAllocated },
      });
    }

    const budget = await prisma.projectBudget.create({
      data: {
        projectId,
        category,
        allocatedAmount: numAllocated,
        revisedAmount: numRevised,
        revisionReason: revisionReason || null,
        fiscalPeriod,
        fiscalYear: parseInt(fiscalPeriod, 10) || new Date().getFullYear(),
        status: "APPROVED",
        createdById: actorId,
        approvedById: actorId,
      },
      include: {
        project: { select: { projectName: true } },
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "ALLOCATE_PROJECT_BUDGET",
          entityType: "ProjectBudget",
          entityId: budget.id,
          details: { projectId, category, allocatedAmount: numAllocated, revisedAmount: numRevised },
        },
      });

      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        projectId,
        title: "Budget Allocation Recorded",
        message: `${category} budget of ${numAllocated} ETB recorded for "${budget.project.projectName}"`,
        type: "INFO",
        category: "BUDGET",
        link: "/accountant/budgets",
      });
    } catch (e) {
      console.warn("Audit/Notification warning:", e.message);
    }

    return budget;
  },

  /**
   * Budget Adjustment Requests (Submitted by Project Managers)
   */
  async getBudgetAdjustmentRequests({ projectId, status } = {}, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const reqWhere = {};
    const projFilter = {};
    if (scope.scopedProjectIds !== null) {
      reqWhere.projectId = { in: scope.scopedProjectIds };
      projFilter.projectId = { in: scope.scopedProjectIds };
    }
    if (status && status !== "all" && status !== "ALL") {
      reqWhere.status = status.toUpperCase();
    }

    const [requests, projectBudgets, revisions] = await Promise.all([
      prisma.budgetAdjustmentRequest.findMany({
        where: reqWhere,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, budget: true, currency: true } },
          projectManager: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: [{ submissionDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.projectBudget.findMany({
        where: projFilter,
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              budget: true,
              currency: true,
              projectManager: { select: { id: true, fullName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.budgetRevision.findMany({
        where: projFilter,
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              budget: true,
              currency: true,
              projectManager: { select: { id: true, fullName: true } },
            },
          },
        },
        orderBy: { revisionDate: "desc" },
        take: 20,
      }),
    ]);

    // Group ProjectBudget records per project (desc order) to compute previous vs new plan totals
    const budgetsByProject = new Map();
    projectBudgets.forEach((b) => {
      if (!budgetsByProject.has(b.projectId)) budgetsByProject.set(b.projectId, []);
      budgetsByProject.get(b.projectId).push(b);
    });

    const planChangeRows = [];
    budgetsByProject.forEach((list) => {
      list.forEach((b, idx) => {
        const nextRow = list[idx + 1];
        const newTotal = Number(b.revisedAmount || b.allocatedAmount || 0);
        const prevTotal = nextRow
          ? Number(nextRow.revisedAmount || nextRow.allocatedAmount || 0)
          : Number(b.project?.budget || 0);

        const mat = Number(b.materialsBudget || 0);
        const lab = Number(b.laborBudget || 0);
        const eq = Number(b.equipmentBudget || 0);
        const oth =
          Number(b.otherBudget || 0) +
          Number(b.transportationBudget || 0) +
          Number(b.overheadBudget || 0) +
          Number(b.subcontractorBudget || 0) +
          Number(b.contingencyReserve || 0);

        const breakdownParts = [];
        if (mat > 0) breakdownParts.push(`Material: ${mat.toLocaleString()}`);
        if (lab > 0) breakdownParts.push(`Worker: ${lab.toLocaleString()}`);
        if (eq > 0) breakdownParts.push(`Equipment: ${eq.toLocaleString()}`);
        if (oth > 0) breakdownParts.push(`Other: ${oth.toLocaleString()}`);

        const reasonText = b.notes || b.justification
          ? `${b.notes || b.justification}${breakdownParts.length ? ` (${breakdownParts.join(", ")})` : ""}`
          : breakdownParts.length
            ? `PM Plan Updated — ${breakdownParts.join(", ")}`
            : "Project budget plan updated by Project Manager";

        planChangeRows.push({
          id: `plan-${b.id}`,
          requestNumber: `PLAN-${String(list.length - idx).padStart(3, "0")}`,
          projectId: b.projectId,
          project: b.project,
          projectManager: b.project?.projectManager || null,
          currentBudget: prevTotal,
          proposedBudget: newTotal,
          reason: reasonText,
          status: "PLAN_UPDATED",
          reviewedByName: "PM Plan Change",
          submissionDate: b.createdAt,
          createdAt: b.createdAt,
          isPlanChange: true,
        });
      });
    });

    const linkedAdjIds = new Set(requests.map((r) => r.id));
    const revisionRows = revisions
      .filter((rev) => !rev.adjustmentRequestId || !linkedAdjIds.has(rev.adjustmentRequestId))
      .map((rev) => ({
        id: `rev-${rev.id}`,
        requestNumber: `REV-v${rev.version || 1}`,
        projectId: rev.projectId,
        project: rev.project,
        projectManager: rev.project?.projectManager || null,
        currentBudget: Number(rev.previousBudget || 0),
        proposedBudget: Number(rev.revisedBudget || 0),
        reason: rev.reason || "Budget revision recorded",
        status: "PLAN_UPDATED",
        reviewedByName: rev.approvedByName || "Plan Revision",
        submissionDate: rev.revisionDate || rev.createdAt,
        createdAt: rev.createdAt,
        isPlanChange: true,
      }));

    const combined = [...requests, ...planChangeRows, ...revisionRows];
    combined.sort(
      (a, b) =>
        new Date(b.submissionDate || b.createdAt).getTime() -
        new Date(a.submissionDate || a.createdAt).getTime()
    );

    return combined;
  },

  async reviewBudgetAdjustmentRequest(requestId, { status, reviewComment }, actorId, userRole = null) {
    const decision = (status || "").toUpperCase();
    if (!["APPROVED", "REJECTED"].includes(decision)) {
      throw new Error("Decision status must be APPROVED or REJECTED");
    }

    const existing = await prisma.budgetAdjustmentRequest.findUnique({
      where: { id: requestId },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, budget: true } },
      },
    });
    if (!existing) {
      throw new Error("Budget adjustment request not found");
    }
    await this.assertProjectAccess(existing.projectId, actorId, userRole);

    if (existing.status !== "PENDING") {
      throw new Error(`Budget adjustment request is already ${existing.status}`);
    }

    const reviewer = actorId
      ? await prisma.user.findUnique({ where: { id: actorId }, select: { id: true, fullName: true } })
      : null;

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const reqUpdated = await tx.budgetAdjustmentRequest.update({
        where: { id: requestId },
        data: {
          status: decision,
          reviewedById: actorId || null,
          reviewedByName: reviewer?.fullName || "Accountant",
          reviewedAt: now,
          reviewComment: reviewComment || null,
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, budget: true } },
          projectManager: { select: { id: true, fullName: true, email: true } },
        },
      });

      if (decision === "APPROVED") {
        const prevBudget = Number(existing.project?.budget || existing.currentBudget || 0);
        const newBudget = Number(existing.proposedBudget || 0);
        const changeAmt = newBudget - prevBudget;

        await tx.project.update({
          where: { id: existing.projectId },
          data: { budget: newBudget },
        });

        await tx.budgetRevision.create({
          data: {
            projectId: existing.projectId,
            previousBudget: prevBudget,
            revisedBudget: newBudget,
            changeAmount: changeAmt,
            reason: existing.reason || `Approved adjustment ${existing.requestNumber}`,
            approvedById: actorId || null,
            approvedByName: reviewer?.fullName || "Accountant",
            adjustmentRequestId: existing.id,
            revisionDate: now,
          },
        });
      }

      if (actorId) {
        await tx.auditLog.create({
          data: {
            actorUserId: actorId,
            action: decision === "APPROVED" ? "APPROVE_BUDGET_ADJUSTMENT" : "REJECT_BUDGET_ADJUSTMENT",
            entityType: "BudgetAdjustmentRequest",
            entityId: requestId,
            details: {
              requestNumber: existing.requestNumber,
              projectId: existing.projectId,
              proposedBudget: existing.proposedBudget,
              reviewComment: reviewComment || null,
            },
          },
        });
      }

      return reqUpdated;
    });

    try {
      await notificationService.createNotification({
        recipientRole: "PROJECT_MANAGER",
        recipientUserId: existing.projectManagerId,
        projectId: existing.projectId,
        title: `Budget Adjustment ${decision === "APPROVED" ? "Approved" : "Rejected"}`,
        message: `Request ${existing.requestNumber} for "${existing.project?.projectName}" was ${decision.toLowerCase()}.`,
        type: decision === "APPROVED" ? "SUCCESS" : "WARNING",
        category: "BUDGET",
        link: "/project-manager/budget",
      });
    } catch { }

    return updated;
  },

  /**
   * Expense Management
   */
  async getExpenses({ projectId, category, approvalStatus, paymentStatus, startDate, endDate, search, page = 1, limit = 20 }, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (scope.scopedProjectIds !== null) {
      where.projectId = { in: scope.scopedProjectIds };
    }
    if (category && category !== "all") where.category = category;
    if (approvalStatus && approvalStatus !== "all") where.approvalStatus = approvalStatus;
    if (paymentStatus && paymentStatus !== "all") where.paymentStatus = paymentStatus;

    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) where.expenseDate.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        where.expenseDate.lte = end;
      }
    }

    if (search && search.trim() !== "") {
      const q = search.trim();
      where.OR = [
        { referenceNumber: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { payee: { contains: q, mode: "insensitive" } },
        { vendor: { contains: q, mode: "insensitive" } },
        { project: { projectName: { contains: q, mode: "insensitive" } } },
      ];
    }

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999));

    const summaryScope = {};
    if (scope.scopedProjectIds !== null) summaryScope.projectId = { in: scope.scopedProjectIds };

    const [expenses, total, allSummaryRows] = await Promise.all([
      prisma.projectExpense.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          projectId: true,
          recordedById: true,
          category: true,
          description: true,
          amount: true,
          currency: true,
          expenseDate: true,
          vendor: true,
          payee: true,
          invoiceNumber: true,
          referenceNumber: true,
          receiptUrl: true,
          approvalStatus: true,
          paymentStatus: true,
          paymentMethod: true,
          status: true,
          notes: true,
          createdAt: true,
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.projectExpense.count({ where }),
      prisma.projectExpense.findMany({
        where: { ...summaryScope, approvalStatus: { notIn: ["REJECTED", "CANCELLED"] } },
        select: { amount: true, approvalStatus: true, expenseDate: true },
      }),
    ]);

    const totalExpenses = allSummaryRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const thisMonthExpenses = allSummaryRows
      .filter((r) => {
        const d = new Date(r.expenseDate);
        return d >= monthStart && d <= monthEnd;
      })
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const pendingExpenses = allSummaryRows
      .filter((r) => ["DRAFT", "SUBMITTED", "PENDING"].includes(r.approvalStatus))
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const approvedExpenses = allSummaryRows
      .filter((r) => ["APPROVED", "POSTED"].includes(r.approvalStatus))
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    return {
      expenses,
      summary: {
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        thisMonthExpenses: Math.round(thisMonthExpenses * 100) / 100,
        pendingExpenses: Math.round(pendingExpenses * 100) / 100,
        approvedExpenses: Math.round(approvedExpenses * 100) / 100,
      },
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  async updateExpense(expenseId, data, actorId, userRole = null) {
    const existing = await prisma.projectExpense.findUnique({ where: { id: expenseId } });
    if (!existing) throw new Error("Expense record not found");
    await this.assertProjectAccess(existing.projectId, actorId, userRole);
    if (data.projectId && data.projectId !== existing.projectId) {
      await this.assertProjectAccess(data.projectId, actorId, userRole);
    }
    if (!["DRAFT", "SUBMITTED", "PENDING"].includes(existing.approvalStatus)) {
      throw new Error("Only pending or draft expense records can be edited.");
    }

    const updated = await prisma.projectExpense.update({
      where: { id: expenseId },
      data: {
        ...(data.projectId ? { projectId: data.projectId } : {}),
        ...(data.category ? { category: data.category } : {}),
        ...(data.amount !== undefined ? { amount: Number(data.amount) } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.expenseDate ? { expenseDate: new Date(data.expenseDate) } : {}),
        ...(data.payee !== undefined ? { payee: data.payee } : {}),
        ...(data.paymentMethod ? { paymentMethod: data.paymentMethod } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        recordedBy: { select: { id: true, fullName: true } },
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "UPDATE_PROJECT_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expenseId,
          details: data,
        },
      });
    } catch { }

    return updated;
  },

  async deleteExpense(expenseId, actorId, userRole = null) {
    const existing = await prisma.projectExpense.findUnique({ where: { id: expenseId } });
    if (!existing) throw new Error("Expense record not found");
    await this.assertProjectAccess(existing.projectId, actorId, userRole);
    if (!["DRAFT", "SUBMITTED", "PENDING"].includes(existing.approvalStatus) || existing.paymentStatus === "PAID") {
      throw new Error("Approved or paid expenses cannot be deleted.");
    }
    await prisma.projectExpense.delete({ where: { id: expenseId } });
    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "DELETE_PROJECT_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expenseId,
          details: { referenceNumber: existing.referenceNumber, amount: existing.amount },
        },
      });
    } catch { }
    return { deleted: true, id: expenseId };
  },

  async createExpense(data, actorId, userRole = null) {
    const {
      projectId,
      category,
      amount,
      description,
      expenseDate,
      payee,
      supplierId,
      paymentMethod = "BANK_TRANSFER",
      receiptUrl,
      notes,
    } = data;

    if (!projectId || !category || !amount) {
      throw new Error("Project, category, and expense amount are required");
    }
    await this.assertProjectAccess(projectId, actorId, userRole);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { projectName: true },
    });
    if (!project) {
      throw new Error("Project not found");
    }

    const expDateObj = expenseDate ? new Date(expenseDate) : new Date();
    const dayStart = new Date(expDateObj);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(expDateObj);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const duplicate = await prisma.projectExpense.findFirst({
      where: {
        projectId,
        category,
        amount: Number(amount),
        expenseDate: { gte: dayStart, lte: dayEnd },
        approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
        ...(description ? { description } : {}),
      },
      select: { id: true, referenceNumber: true },
    });
    if (duplicate) {
      throw new Error(
        `Duplicate expense detected: an identical ${category} expense (${duplicate.referenceNumber}) already exists for this project and date.`
      );
    }

    const refNum = `EXP-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const expense = await prisma.projectExpense.create({
      data: {
        referenceNumber: refNum,
        projectId,
        category,
        amount: Number(amount),
        currency: "ETB",
        description: description || null,
        expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
        payee: payee || null,
        supplierId: supplierId || null,
        paymentMethod,
        receiptUrl: receiptUrl || null,
        approvalStatus: "SUBMITTED",
        paymentStatus: "UNPAID",
        recordedById: actorId || data.recordedById || data.actorId || data.createdBy || null,
        notes: notes || null,
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "CREATE_PROJECT_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expense.id,
          details: { referenceNumber: refNum, amount, category, projectId },
        },
      });

      await notificationService.createNotification({
        recipientRole: "ACCOUNTANT",
        projectId,
        title: "New Expense Submitted for Review",
        message: `${category} expense of ${amount} ETB (${refNum}) submitted for "${project.projectName}"`,
        type: "INFO",
        category: "FINANCE",
        link: "/accountant/expenses",
      });
    } catch (e) {
      console.warn("Notification warning:", e.message);
    }

    return expense;
  },



  /**
   * Approve or Reject Expense with Separation of Duties
   */
  async reviewExpense(expenseId, { approvalStatus, rejectionReason }, actorId, userRole) {
    const expense = await prisma.projectExpense.findUnique({
      where: { id: expenseId },
      include: { project: true },
    });

    if (!expense) {
      throw new Error("Expense record not found");
    }
    await this.assertProjectAccess(expense.projectId, actorId, userRole);

    // Enforce separation of duties: A user cannot approve their own expense unless GM/Admin
    if (expense.recordedById === actorId && userRole !== "GENERAL_MANAGER") {
      throw new Error("Separation of Duties Violation: You cannot approve an expense entry created by yourself. Another authorized accountant or manager must review it.");
    }

    const updated = await prisma.projectExpense.update({
      where: { id: expenseId },
      data: {
        approvalStatus,
        approvedById: actorId,
        approvedAt: new Date(),
        notes: rejectionReason ? `${expense.notes ? expense.notes + " | " : ""}Reason: ${rejectionReason}` : expense.notes,
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: approvalStatus === "APPROVED" ? "APPROVE_EXPENSE" : "REJECT_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expenseId,
          details: { approvalStatus, rejectionReason },
        },
      });
    } catch (e) {
      console.warn("Audit warning:", e.message);
    }

    return updated;
  },

  /**
   * Record payment for an approved expense
   */
  async recordExpensePayment(expenseId, { paymentMethod = "BANK_TRANSFER", paymentDate, receiptUrl, notes }, actorId, userRole = null) {
    const expense = await prisma.projectExpense.findUnique({
      where: { id: expenseId },
      include: { project: true },
    });

    if (!expense) {
      throw new Error("Expense not found");
    }
    await this.assertProjectAccess(expense.projectId, actorId, userRole);

    if (expense.approvalStatus !== "APPROVED") {
      throw new Error("Cannot pay an expense that has not been approved");
    }
    if (expense.paymentStatus === "PAID") {
      throw new Error("This expense has already been marked as PAID");
    }

    const payNum = `PAY-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const [updatedExpense, payment] = await prisma.$transaction([
      prisma.projectExpense.update({
        where: { id: expenseId },
        data: {
          paymentStatus: "PAID",
          paymentMethod,
          receiptUrl: receiptUrl || expense.receiptUrl,
        },
      }),
      prisma.payment.create({
        data: {
          paymentNumber: payNum,
          expenseId,
          projectId: expense.projectId,
          supplierId: expense.supplierId || null,
          amount: expense.amount,
          paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
          paymentMethod,
          referenceNumber: expense.referenceNumber,
          recipientName: expense.payee || "Payee",
          notes: notes || `Payment for expense ${expense.referenceNumber}`,
          recordedById: actorId,
        },
      }),
    ]);

    return { expense: updatedExpense, payment };
  },

  /**
   * Labor Cost Review & Authorized Posting
   * Integrates site supervisor attendance logs with accounting ledger & date filters
   */
  async getEligibleAttendanceSheets(query = {}, userContext = {}) {
    await this.ensureSystemUsersAsSalariedWorkers();

    const {
      projectId,
      startDate,
      endDate,
      status,
      posted = "all",
    } = typeof query === "string" ? { projectId: query } : (query || {});

    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const where = {
      approvalStatus: { in: ["SUBMITTED", "APPROVED"] },
    };
    if (scope.scopedProjectIds !== null) {
      where.projectId = { in: scope.scopedProjectIds };
    }
    if (status && status !== "ALL" && status !== "all") {
      where.status = status.toUpperCase();
    }
    if (posted === "unposted") {
      where.laborCostPosted = false;
    } else if (posted === "posted") {
      where.laborCostPosted = true;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setUTCHours(0, 0, 0, 0);
        where.date.gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setUTCHours(23, 59, 59, 999);
        where.date.lte = e;
      }
    }

    // 1. Calculate active workforce metrics across the authorized scope or selected project
    const empWhere = { status: "ACTIVE" };
    if (
      projectId &&
      projectId !== "all" &&
      projectId !== "ALL" &&
      projectId !== "undefined" &&
      projectId !== "null" &&
      String(projectId).trim() !== ""
    ) {
      empWhere.OR = [
        { assignedProjectId: projectId },
        { projectAssignments: { some: { projectId, status: "ACTIVE" } } },
        { attendanceLogs: { some: { projectId } } },
      ];
    } else if (scope.scopedProjectIds !== null) {
      empWhere.OR = [
        { assignedProjectId: { in: scope.scopedProjectIds } },
        { projectAssignments: { some: { projectId: { in: scope.scopedProjectIds }, status: "ACTIVE" } } },
        { attendanceLogs: { some: { projectId: { in: scope.scopedProjectIds } } } },
      ];
    }

    const allActiveEmployees = await prisma.employee.findMany({
      where: empWhere,
      select: {
        id: true,
        employmentType: true,
      },
    });

    let permanentCount = 0;
    let contractCount = 0;
    let dailyCount = 0;

    allActiveEmployees.forEach((e) => {
      const type = (e.employmentType || "").toUpperCase();
      if (type.includes("PERM") || type.includes("FULL_TIME") || type.includes("SALARIED")) {
        permanentCount++;
      } else if (type.includes("CONT") || type.includes("SUBCONTRACTOR")) {
        contractCount++;
      } else {
        dailyCount++;
      }
    });

    const workforceSummary = {
      totalWorkers: allActiveEmployees.length,
      permanentWorkers: permanentCount,
      contractWorkers: contractCount,
      dailyWorkers: dailyCount,
    };

    // Query all individual worker attendance logs matching filter
    const allAttendanceLogs = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            trade: true,
            employmentType: true,
            dailyRate: true,
            monthlySalary: true,
          },
        },
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            budget: true,
            currency: true,
            projectManager: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        },
        recordedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });

    let overallLaborCost = 0;
    let overallOvertimePay = 0;
    let overallHours = 0;
    let overallOvertimeHours = 0;
    let overallPresent = 0;
    let overallAbsent = 0;
    let postedCost = 0;
    let unpostedCost = 0;

    // Map individual worker records with calculated labor cost
    const records = allAttendanceLogs.map((log) => {
      const dailyRate = Number(log.employee?.dailyRate || 0);
      const monthlySalary = Number(log.employee?.monthlySalary || 0);
      const baseDaily = dailyRate > 0 ? dailyRate : (monthlySalary > 0 ? monthlySalary / 26 : 0);
      const hourlyRate = baseDaily > 0 ? baseDaily / 8 : 0;
      const factor = log.status === "HALF_DAY" ? 0.5 : (["PRESENT", "LATE"].includes(log.status) ? 1.0 : 0);
      const otHours = Number(log.overtimeHours || 0);
      const workHours = Number(log.workHours || 8);
      const otPay = Math.round(otHours * hourlyRate * 1.5 * 100) / 100;
      const regularCost = Math.round(baseDaily * factor * 100) / 100;
      const calculatedCost = Math.round((regularCost + otPay) * 100) / 100;

      if (factor > 0) {
        overallPresent += factor;
      } else if (log.status === "ABSENT") {
        overallAbsent += 1;
      }

      overallLaborCost += calculatedCost;
      overallOvertimePay += otPay;
      overallHours += workHours;
      overallOvertimeHours += otHours;

      if (log.laborCostPosted) {
        postedCost += calculatedCost;
      } else {
        unpostedCost += calculatedCost;
      }

      const supervisorName = log.recordedBy?.fullName || "Site Supervisor";

      const dateStr = log.date ? new Date(log.date).toISOString().split("T")[0] : "";

      return {
        id: log.id,
        employeeId: log.employeeId,
        name: log.employee?.fullName || "Site Worker",
        code: log.employee?.employeeCode || "EMP",
        trade: log.employee?.trade || "General Laborer",
        category: log.employee?.trade || "General Laborer",
        employmentType: log.employee?.employmentType || "DAILY_LABORER",
        projectId: log.projectId,
        project: log.project?.projectName || "Unassigned Site",
        projectCode: log.project?.projectCode || "",
        projectBudget: Number(log.project?.budget || 0),
        projectManager: log.project?.projectManager?.fullName || null,
        date: dateStr,
        status: log.status,
        checkInTime: log.checkInTime || "08:00",
        checkOutTime: log.checkOutTime || "17:00",
        regularHours: workHours,
        workHours,
        overtimeHours: otHours,
        dailyRate: Math.round(baseDaily * 100) / 100,
        hourlyRate: Math.round(hourlyRate * 100) / 100,
        overtimePay: otPay,
        cost: calculatedCost,
        totalCost: calculatedCost,
        approvalStatus: log.approvalStatus,
        supervisor: supervisorName,
        laborCostPosted: log.laborCostPosted,
        notes: log.notes || "",
        team: log.team || "",
      };
    });

    // Group attendances by date and projectId into sheets
    const sheetMap = new Map();
    records.forEach((rec) => {
      const key = `${rec.projectId || "none"}_${rec.date}`;
      if (!sheetMap.has(key)) {
        sheetMap.set(key, {
          projectId: rec.projectId,
          projectName: rec.project,
          projectCode: rec.projectCode,
          projectBudget: rec.projectBudget,
          projectManager: rec.projectManager,
          date: rec.date,
          workerCount: 0,
          presentWorkers: 0,
          totalHours: 0,
          totalOvertimeHours: 0,
          estimatedLaborCost: 0,
          estimatedCost: 0,
          isPosted: true,
          status: "APPROVED",
          supervisor: rec.supervisor,
          currency: "ETB",
          records: [],
        });
      }
      const sheet = sheetMap.get(key);
      sheet.workerCount += 1;
      if (["PRESENT", "LATE", "HALF_DAY"].includes(rec.status)) {
        sheet.presentWorkers += rec.status === "HALF_DAY" ? 0.5 : 1;
      }
      sheet.totalHours += rec.workHours;
      sheet.totalOvertimeHours += rec.overtimeHours;
      sheet.estimatedLaborCost += rec.totalCost;
      sheet.estimatedCost += rec.totalCost;
      if (!rec.laborCostPosted) {
        sheet.isPosted = false;
      }
      sheet.records.push(rec);
    });

    const sheets = Array.from(sheetMap.values()).map((s) => ({
      ...s,
      totalHours: Math.round(s.totalHours * 10) / 10,
      totalOvertimeHours: Math.round(s.totalOvertimeHours * 10) / 10,
      estimatedLaborCost: Math.round(s.estimatedLaborCost * 100) / 100,
      estimatedCost: Math.round(s.estimatedCost * 100) / 100,
    }));

    return {
      sheets,
      records,
      workforce: workforceSummary,
      summary: {
        totalLaborCost: Math.round(overallLaborCost * 100) / 100,
        totalOvertimePay: Math.round(overallOvertimePay * 100) / 100,
        totalWorkers: workforceSummary.totalWorkers,
        permanentWorkers: workforceSummary.permanentWorkers,
        contractWorkers: workforceSummary.contractWorkers,
        dailyWorkers: workforceSummary.dailyWorkers,
        attendanceRecordsCount: records.length,
        presentWorkers: Math.round(overallPresent * 10) / 10,
        absentWorkers: overallAbsent,
        totalHours: Math.round(overallHours * 10) / 10,
        totalOvertimeHours: Math.round(overallOvertimeHours * 10) / 10,
        postedCost: Math.round(postedCost * 100) / 100,
        unpostedCost: Math.round(unpostedCost * 100) / 100,
        sheetCount: sheets.length,
      },
    };
  },

  /**
   * Post authorized labor cost to Project Expenses
   */
  async postLaborCost({ projectId, date, authorizedAmount, notes }, actorId, userRole = null) {
    if (!projectId || !date) {
      throw new Error("Project ID and attendance date are required");
    }
    await this.assertProjectAccess(projectId, actorId, userRole);

    const targetDate = new Date(date);
    targetDate.setUTCHours(0, 0, 0, 0);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectCode: true },
    });
    if (!project) {
      throw new Error("Project not found");
    }

    // Verify if already posted
    const existingExpense = await prisma.projectExpense.findFirst({
      where: {
        projectId,
        attendanceSheetDate: targetDate,
        category: "LABOR",
      },
    });

    if (existingExpense) {
      throw new Error(`Labor cost for project "${project.projectName}" on ${date} has ALREADY been posted under reference ${existingExpense.referenceNumber}. Duplicate financial postings are prohibited.`);
    }

    // Calculate actual labor cost from submitted or approved unposted attendance
    const logs = await prisma.attendance.findMany({
      where: {
        projectId,
        date: targetDate,
        approvalStatus: { in: ["APPROVED", "SUBMITTED"] },
        laborCostPosted: false,
      },
      include: {
        employee: { select: { dailyRate: true, monthlySalary: true, employmentType: true } },
      },
    });

    if (logs.length === 0) {
      throw createAppError(`No unposted submitted/approved attendance records found for project on ${date}`, 409);
    }

    let calculatedCost = 0;
    logs.forEach((log) => {
      if (["PRESENT", "LATE", "HALF_DAY"].includes(log.status)) {
        const factor = log.status === "HALF_DAY" ? 0.5 : 1.0;
        const dailyRate = Number(log.employee.dailyRate || 0);
        const monthlySalary = Number(log.employee.monthlySalary || 0);
        const baseDaily = dailyRate > 0 ? dailyRate : (monthlySalary > 0 ? monthlySalary / 26 : 0);
        const hourlyRate = baseDaily / 8;
        const otHours = Number(log.overtimeHours || 0);
        calculatedCost += (baseDaily * factor) + (otHours * hourlyRate * 1.5);
      }
    });

    const finalAmount = authorizedAmount ? Number(authorizedAmount) : Math.round(calculatedCost * 100) / 100;
    const count = await prisma.projectExpense.count();
    const refNum = `LAB-${date.replace(/-/g, "")}-${String(count + 1).padStart(3, "0")}`;

    const [expense] = await prisma.$transaction([
      prisma.projectExpense.create({
        data: {
          referenceNumber: refNum,
          projectId,
          category: "LABOR",
          amount: finalAmount,
          currency: "ETB",
          description: `Daily Site Labor Cost for ${date} (${logs.length} worker logs)`,
          expenseDate: targetDate,
          attendanceSheetDate: targetDate,
          payee: `Site Laborers (${logs.length} workers)`,
          paymentMethod: "CASH_OR_TRANSFER",
          approvalStatus: "APPROVED",
          approvedById: actorId,
          approvedAt: new Date(),
          paymentStatus: "PAID",
          recordedById: actorId,
          notes: notes || `Authorized labor posting for attendance date ${date}`,
        },
      }),
      prisma.attendance.updateMany({
        where: { projectId, date: targetDate },
        data: {
          laborCostPosted: true,
          approvalStatus: "APPROVED",
          reviewedById: actorId,
          reviewedAt: new Date(),
        },
      }),
    ]);

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "POST_LABOR_COST_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expense.id,
          details: { referenceNumber: refNum, projectId, date, amount: finalAmount },
        },
      });

      // Notify Site Supervisor that attendance has been authorized and posted for wage payout
      await notificationService.createNotification({
        recipientRole: "SUPERVISOR",
        title: "Daily Attendance & Labor Cost Authorized",
        message: `Accountant approved site attendance for "${project.projectName}" on ${date} and posted ${finalAmount.toLocaleString()} ETB labor cost for disbursement.`,
        type: "SUCCESS",
        category: "FINANCIAL",
        link: `/supervisor/attendance?projectId=${projectId}&date=${date}`,
      });

      await notificationService.createNotification({
        recipientRole: "PROJECT_MANAGER",
        title: "Labor Cost Financial Entry Posted",
        message: `Labor cost of ${finalAmount} ETB posted for "${project.projectName}" on ${date}`,
        type: "SUCCESS",
        category: "FINANCE",
        link: "/accountant/expenses",
      });
    } catch (e) {
      console.warn("Audit/Notification warning:", e.message);
    }

    return expense;
  },



  /**
   * Procurement & Supplier Invoices
   */
  async getInvoices(projectId, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const where = {};
    if (scope.scopedProjectIds !== null) {
      where.projectId = { in: scope.scopedProjectIds };
    }

    const invoices = await prisma.supplierInvoice.findMany({
      where,
      include: {
        project: { select: { projectName: true, projectCode: true } },
      },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    });

    // Attach supplier name
    const enriched = await Promise.all(
      invoices.map(async (inv) => {
        const sup = await prisma.$queryRawUnsafe(`
          SELECT name, "contactPerson", phone, email FROM suppliers WHERE id = $1
        `, inv.supplierId).then(r => r[0] || null).catch(() => null);

        return {
          ...inv,
          supplierName: sup?.name || "Standard Supplier",
          supplierContact: sup?.contactPerson || "",
          supplierPhone: sup?.phone || "",
        };
      })
    );

    return enriched;
  },

  async createInvoice(data, actorId, userRole = null) {
    const {
      invoiceNumber,
      supplierId,
      projectId,
      purchaseOrderId,
      issueDate,
      dueDate,
      subtotal,
      taxAmount = 0.0,
      totalAmount,
      paymentTerms,
      notes,
      attachmentUrl,
    } = data;

    if (!invoiceNumber || !supplierId || !projectId || !totalAmount) {
      throw new Error("Invoice number, supplier, project, and total amount are required");
    }
    await this.assertProjectAccess(projectId, actorId, userRole);

    const existing = await prisma.supplierInvoice.findUnique({
      where: { invoiceNumber },
    });
    if (existing) {
      throw new Error(`Invoice number "${invoiceNumber}" already exists in the system`);
    }

    const tot = Number(totalAmount);
    const sub = subtotal ? Number(subtotal) : tot;
    const tax = taxAmount ? Number(taxAmount) : 0.0;

    const issueDt = new Date(issueDate || Date.now());
    const invoice = await prisma.supplierInvoice.create({
      data: {
        invoiceNumber: invoiceNumber.trim(),
        supplierId,
        projectId,
        purchaseOrderId: purchaseOrderId || null,
        invoiceDate: issueDt,
        issueDate: issueDt,
        dueDate: new Date(dueDate || Date.now() + 30 * 86400000),
        subtotal: sub,
        taxAmount: tax,
        totalAmount: tot,
        paidAmount: 0.0,
        balanceDue: tot,
        currency: "ETB",
        status: "APPROVED",
        paymentTerms: paymentTerms || "Net 30 Days",
        notes: notes || null,
        attachmentUrl: attachmentUrl || null,
        createdById: actorId,
        approvedById: actorId,
      },
    });

    return invoice;
  },

  async payInvoice(invoiceId, { amount, paymentMethod = "BANK_TRANSFER", referenceNumber, notes }, actorId, userRole = null) {
    const invoice = await prisma.supplierInvoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) {
      throw new Error("Invoice not found");
    }
    await this.assertProjectAccess(invoice.projectId, actorId, userRole);

    const payAmount = Number(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      throw new Error("Payment amount must be greater than zero");
    }

    const currentBalance = Number(invoice.balanceDue ?? invoice.totalAmount ?? 0);
    if (Math.abs(payAmount - currentBalance) > 0.01) {
      throw createAppError(`Full balance due (${currentBalance.toLocaleString()} ETB) must be confirmed. Partial payments are not supported.`, 400);
    }

    const newPaid = Number(invoice.totalAmount || currentBalance);
    const newBalance = 0;
    const newStatus = "PAID";

    const payNum = `PAY-INV-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

    const [updatedInvoice, payment] = await prisma.$transaction([
      prisma.supplierInvoice.update({
        where: { id: invoiceId },
        data: {
          paidAmount: newPaid,
          balanceDue: newBalance,
          status: newStatus,
        },
      }),
      prisma.payment.create({
        data: {
          paymentNumber: payNum,
          invoiceId,
          projectId: invoice.projectId,
          supplierId: invoice.supplierId,
          amount: payAmount,
          paymentDate: new Date(),
          paymentMethod,
          referenceNumber: referenceNumber || invoice.invoiceNumber,
          recipientName: invoice.supplierName || "Supplier",
          notes: notes || `Payment for invoice ${invoice.invoiceNumber}`,
          recordedById: actorId,
        },
      }),
    ]);

    return { invoice: updatedInvoice, payment };
  },

  /**
   * Financial Reports Generator
   */
  async getFinancialReports({ reportType = "OVERALL_SUMMARY", projectId, startDate, endDate, category, paymentStatus }, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, budget: true, status: true },
    });
    const projectIds = projects.map((p) => p.id);
    const allocatedBudget = projects.reduce((s, p) => s + Number(p.budget || 0), 0);

    const where = {
      projectId: { in: projectIds },
      approvalStatus: { in: ["APPROVED", "POSTED"] },
    };
    if (category && category !== "all") where.category = category;
    if (paymentStatus && paymentStatus !== "all") where.paymentStatus = paymentStatus;
    if (reportType === "LABOR_COST") where.category = "LABOR";
    else if (reportType === "PROCUREMENT_COST") where.category = { in: ["MATERIALS", "MATERIAL", "PROCUREMENT"] };
    else if (reportType === "EQUIPMENT_COST") {
      where.category = { in: ["EQUIPMENT", "EQUIPMENT_RENTAL", "EQUIPMENT_PURCHASE", "MAINTENANCE", "EQUIPMENT_MAINTENANCE", "REPAIRS", "EQUIPMENT_REPAIRS", "TRANSPORTATION", "EQUIPMENT_TRANSPORTATION", "FUEL"] };
    }
    // PROJECT_BUDGET, PROJECT_EXPENSE, MONTHLY_FINANCIAL, CATEGORY_WISE, OVERALL_SUMMARY use all recognized expenses in scope

    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) where.expenseDate.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        where.expenseDate.lte = end;
      }
    }

    const expenses = await prisma.projectExpense.findMany({
      where,
      select: {
        id: true,
        referenceNumber: true,
        projectId: true,
        category: true,
        amount: true,
        expenseDate: true,
        description: true,
        approvalStatus: true,
        paymentStatus: true,
        paymentMethod: true,
        payee: true,
        project: { select: { projectName: true, projectCode: true, budget: true } },
        recordedBy: { select: { fullName: true } },
      },
      orderBy: { expenseDate: "desc" },
    });

    const categorySummary = {};
    expenses.forEach((e) => {
      const cat = e.category || "OTHER";
      categorySummary[cat] = Math.round(((categorySummary[cat] || 0) + Number(e.amount || 0)) * 100) / 100;
    });

    const totalExpenditure = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const remainingBudget = Math.max(0, allocatedBudget - totalExpenditure);
    const budgetUtilization = allocatedBudget > 0 ? Math.round((totalExpenditure / allocatedBudget) * 10000) / 100 : 0;

    return {
      reportType,
      generatedAt: new Date().toISOString(),
      totalExpensesCount: expenses.length,
      totalExpenditure: Math.round(totalExpenditure * 100) / 100,
      allocatedBudget: Math.round(allocatedBudget * 100) / 100,
      remainingBudget: Math.round(remainingBudget * 100) / 100,
      budgetUtilization,
      categorySummary,
      currency: "ETB",
      records: expenses,
    };
  },

  /**
   * Get list of suppliers for expense and invoice dropdowns
   */
  async getSuppliers() {
    const suppliers = await prisma.$queryRawUnsafe(`
      SELECT id, name, code, "contactPerson", email, phone, city 
      FROM suppliers 
      WHERE "isActive" = true 
      ORDER BY name ASC
    `);
    return suppliers;
  },

  /**
   * Material Costs tracking & analytics
   */
  async getMaterialCosts(projectId, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) {
      projWhere.id = { in: scope.scopedProjectIds };
    }

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, budget: true, currency: true },
    });

    const projectIds = projects.map((p) => p.id);

    // 1. Material Requests & Purchases (strictly scoped to authorized projectIds)
    const requestsWhere = {
      projectId: { in: projectIds },
    };

    const materialRequests = projectIds.length > 0
      ? await prisma.materialRequest.findMany({
        where: requestsWhere,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          requestedBy: { select: { id: true, fullName: true, email: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      })
      : [];

    // 2. Material Expenses (Category = MATERIALS or MATERIAL)
    const materialExpenses = await prisma.projectExpense.findMany({
      where: {
        projectId: { in: projectIds },
        category: { in: ["MATERIALS", "MATERIAL"] },
      },
      select: {
        id: true,
        amount: true,
        approvalStatus: true,
        category: true,
        expenseDate: true,
        project: { select: { id: true, projectName: true, projectCode: true } },
      },
      orderBy: { expenseDate: "desc" },
    });

    // 3. Material Budgets
    const materialBudgets = await prisma.projectBudget.findMany({
      where: {
        projectId: { in: projectIds },
        category: "MATERIALS",
      },
    });

    const totalMaterialBudget = materialBudgets.reduce((sum, b) => sum + Number(b.allocatedAmount || 0), 0);
    const totalMaterialSpend = materialExpenses
      .filter((e) => ["APPROVED", "POSTED"].includes(e.approvalStatus))
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);

    const pendingRequests = materialRequests.filter((r) => r.status === "PENDING" || r.status === "SUBMITTED");
    const pendingCommitments = pendingRequests.reduce((sum, r) => sum + Number(r.totalEstimatedCost || 0), 0);
    const variance = totalMaterialBudget - totalMaterialSpend;

    return {
      projects,
      summary: {
        totalMaterialBudget,
        totalMaterialSpend,
        pendingCommitments,
        variance,
        totalRequestsCount: materialRequests.length,
        pendingRequestsCount: pendingRequests.length,
        totalExpensesCount: materialExpenses.length,
        currency: "ETB",
      },
      requests: materialRequests,
      expenses: materialExpenses,
    };
  },

  /**
   * Record Material Purchase / Receipt Cost into Project Ledger
   */
  async recordMaterialCost(data, actorId, userRole = null) {
    const {
      projectId,
      amount,
      description,
      payee,
      supplierId,
      receiptNumber,
      paymentMethod = "BANK_TRANSFER",
      receiptUrl,
      notes,
    } = data;

    if (!projectId || !amount) {
      throw createAppError("Project ID and Amount are required to record a material cost", 400);
    }
    await this.assertProjectAccess(projectId, actorId, userRole);

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      throw createAppError("Amount must be a valid positive number", 400);
    }

    const referenceNumber = receiptNumber?.trim() || `MAT-${Date.now().toString().slice(-6)}`;
    if (receiptNumber?.trim()) {
      const existingByRef = await prisma.projectExpense.findFirst({
        where: { projectId, referenceNumber },
      });
      if (existingByRef) {
        throw createAppError(`A material cost with receipt reference "${referenceNumber}" already exists for this project.`, 409);
      }
    }

    const expense = await prisma.projectExpense.create({
      data: {
        projectId,
        category: "MATERIALS",
        amount: Number(amount),
        currency: "ETB",
        description: description || "Site material purchase & delivery",
        expenseDate: new Date(),
        referenceNumber,
        payee: payee || "Material Vendor",
        supplierId: supplierId || null,
        paymentMethod,
        receiptUrl: receiptUrl || null,
        approvalStatus: "APPROVED",
        approvedById: actorId,
        approvedAt: new Date(),
        paymentStatus: "PAID",
        notes,
        recordedById: actorId,
      },
      include: {
        project: { select: { projectName: true, projectCode: true } },
      },
    });

    return expense;
  },

  /**
   * Ethiopian Payroll & Tax Calculation Helpers
   */
  ethiopianPayroll: {
    calculatePAYE(monthlyGross) {
      const gross = Number(monthlyGross) || 0;
      if (gross <= 600) return 0;
      if (gross <= 1650) return Math.round((gross * 0.10 - 60) * 100) / 100;
      if (gross <= 3200) return Math.round((gross * 0.15 - 142.50) * 100) / 100;
      if (gross <= 5250) return Math.round((gross * 0.20 - 302.50) * 100) / 100;
      if (gross <= 7800) return Math.round((gross * 0.25 - 565.00) * 100) / 100;
      if (gross <= 10900) return Math.round((gross * 0.30 - 955.00) * 100) / 100;
      return Math.round((gross * 0.35 - 1500.00) * 100) / 100;
    },

    calculatePermanent(monthlySalary, attendanceRatio = 1.0) {
      const baseSalary = Number(monthlySalary) || 0;
      const gross = Math.round(baseSalary * Math.min(1.0, attendanceRatio) * 100) / 100;
      const employeePension = Math.round(gross * 0.07 * 100) / 100; // 7% statutory employee pension
      const employerPension = Math.round(gross * 0.11 * 100) / 100; // 11% statutory employer contribution
      const payeTax = this.calculatePAYE(gross);
      const totalDeductions = Math.round((employeePension + payeTax) * 100) / 100;
      const netPayable = Math.max(0, Math.round((gross - totalDeductions) * 100) / 100);
      return {
        gross,
        payeTax,
        employeePension,
        employerPension,
        otherDeductions: 0,
        totalDeductions,
        netPayable,
      };
    },

    calculateDaily(dailyRate, approvedDays, overtimeHours = 0) {
      const rate = Number(dailyRate) || 0;
      const days = Number(approvedDays) || 0;
      const ot = Number(overtimeHours) || 0;
      const regular = Math.round(rate * days * 100) / 100;
      const otPay = Math.round(ot * (rate / 8) * 1.5 * 100) / 100;
      const gross = Math.round((regular + otPay) * 100) / 100;
      return {
        rate,
        approvedDays: days,
        overtimeHours: ot,
        gross,
        payeTax: 0,
        employeePension: 0,
        employerPension: 0,
        otherDeductions: 0,
        totalDeductions: 0,
        netPayable: gross,
      };
    },

    calculateContractual(agreedAmount, retentionRate = 0.05, withholdingRate = 0.02) {
      const gross = Number(agreedAmount) || 0;
      const retention = Math.round(gross * retentionRate * 100) / 100; // 5% retention
      const withholding = Math.round(gross * withholdingRate * 100) / 100; // 2% withholding
      const totalDeductions = Math.round((retention + withholding) * 100) / 100;
      const netPayable = Math.max(0, Math.round((gross - totalDeductions) * 100) / 100);
      return {
        gross,
        retention,
        withholding,
        payeTax: 0,
        employeePension: 0,
        employerPension: 0,
        otherDeductions: totalDeductions,
        totalDeductions,
        netPayable,
      };
    },
  },

  /**
   * Auto-ensure that all active system users (Project Managers, Engineers, Supervisors, Accountants, etc.)
   * are registered in the workforce roster as salaried permanent employees with project links & standard salaries.
   */
  async ensureSystemUsersAsSalariedWorkers() {
    try {
      const roleSalaries = {
        GENERAL_MANAGER: 45000,
        PROJECT_MANAGER: 38000,
        SITE_ENGINEER: 30000,
        ACCOUNTANT: 26000,
        HR_MANAGER: 26000,
        PROCUREMENT_OFFICER: 24000,
        SUPERVISOR: 22000,
        SUPERVISER: 22000,
      };

      const [users, existingEmployees] = await Promise.all([
        prisma.user.findMany({
          where: { isActive: true },
          include: {
            role: true,
            managedProjects: { where: { archivedAt: null }, select: { id: true, projectName: true } },
            supervisedProjects: { where: { archivedAt: null }, select: { id: true, projectName: true } },
            siteEngineerProjects: { where: { archivedAt: null }, select: { id: true, projectName: true } },
            staffAssignments: {
              where: { status: "ACTIVE" },
              include: { project: { select: { id: true, projectName: true, archivedAt: true } } },
            },
          },
        }),
        prisma.employee.findMany({
          select: { id: true, email: true, employeeCode: true, trade: true, monthlySalary: true, assignedProjectId: true },
        }),
      ]);

      const empByEmail = new Map();
      let maxNum = 0;
      existingEmployees.forEach((emp) => {
        if (emp.email) {
          empByEmail.set(emp.email.toLowerCase().trim(), emp);
        }
        const m = emp.employeeCode?.match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      });

      for (const u of users) {
        const uRole = (u.role?.name || "STAFF").toUpperCase();
        const normEmail = u.email?.toLowerCase().trim();
        const existing = normEmail ? empByEmail.get(normEmail) : null;

        let targetProjId = null;
        if (u.managedProjects?.length > 0) targetProjId = u.managedProjects[0].id;
        else if (u.supervisedProjects?.length > 0) targetProjId = u.supervisedProjects[0].id;
        else if (u.siteEngineerProjects?.length > 0) targetProjId = u.siteEngineerProjects[0].id;
        else if (u.staffAssignments?.length > 0) targetProjId = u.staffAssignments[0].project?.id;

        const defaultSalary = roleSalaries[uRole] || 22000;

        if (existing) {
          const updateData = {};
          if (!existing.assignedProjectId && targetProjId) {
            updateData.assignedProjectId = targetProjId;
          }
          if (!existing.monthlySalary || Number(existing.monthlySalary) <= 0) {
            updateData.monthlySalary = defaultSalary;
          }
          if (Object.keys(updateData).length > 0) {
            await prisma.employee.update({
              where: { id: existing.id },
              data: updateData,
            });
          }
          if (!u.employeeId) {
            await prisma.user.update({
              where: { id: u.id },
              data: { employeeId: existing.employeeCode },
            }).catch(() => { });
          }
        } else {
          maxNum += 1;
          const prefix = uRole.includes("SUPERVIS")
            ? "SUP"
            : uRole.includes("ENGINEER")
              ? "ENG"
              : uRole.includes("MANAGER")
                ? "MGR"
                : "STF";
          const employeeCode = `${prefix}-${String(maxNum).padStart(4, "0")}`;

          const createdEmp = await prisma.employee.create({
            data: {
              employeeCode,
              fullName: u.fullName,
              email: u.email,
              phone: u.phone?.trim() || "+251900000000",
              trade: uRole,
              employmentType: "PERMANENT",
              monthlySalary: defaultSalary,
              currency: "ETB",
              status: "ACTIVE",
              hireDate: u.createdAt ? new Date(u.createdAt) : new Date(),
              workTeam: "Management & Staff",
              assignedProjectId: targetProjId,
            },
          });

          await prisma.user.update({
            where: { id: u.id },
            data: { employeeId: createdEmp.employeeCode },
          }).catch(() => { });

          if (normEmail) {
            empByEmail.set(normEmail, createdEmp);
          }
        }
      }
    } catch (err) {
      console.warn("Notice: ensureSystemUsersAsSalariedWorkers:", err.message);
    }
  },

  /**
   * Worker Payment Management - Fetch eligible workers by category & period
   */
  async getEligibleLaborPaymentWorkers({ projectId, workerType = "PERMANENT", period, search }, userContext = {}) {
    await this.ensureSystemUsersAsSalariedWorkers();

    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const empWhere = { status: "ACTIVE" };
    if (scope.scopedProjectIds !== null) {
      empWhere.OR = [
        { assignedProjectId: { in: scope.scopedProjectIds } },
        { projectAssignments: { some: { projectId: { in: scope.scopedProjectIds }, status: "ACTIVE" } } },
        { attendanceLogs: { some: { projectId: { in: scope.scopedProjectIds } } } },
      ];
    }

    const typeNormalized = (workerType || "PERMANENT").toUpperCase();
    if (typeNormalized === "PERMANENT") {
      empWhere.employmentType = { in: ["PERMANENT", "FULL_TIME", "SALARIED"] };
    } else if (typeNormalized === "DAILY") {
      empWhere.employmentType = { in: ["DAILY_LABORER", "CASUAL", "HOURLY"] };
    } else if (typeNormalized === "CONTRACTUAL") {
      empWhere.employmentType = { in: ["CONTRACT", "CONTRACTUAL", "SUBCONTRACTOR"] };
    }

    const [employees, activeUsers] = await Promise.all([
      prisma.employee.findMany({
        where: empWhere,
        include: {
          assignedProject: {
            select: { id: true, projectName: true, projectCode: true },
          },
        },
        orderBy: { fullName: "asc" },
      }),
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          email: true,
          employeeId: true,
          fullName: true,
          role: { select: { name: true } },
        },
      }),
    ]);

    const userByEmail = new Map();
    activeUsers.forEach((u) => {
      if (u.email) userByEmail.set(u.email.toLowerCase().trim(), u);
      if (u.employeeId) userByEmail.set(u.employeeId, u);
    });

    let filteredEmployees = employees;
    if (search && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      filteredEmployees = employees.filter(
        (e) =>
          e.fullName.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          (e.trade || "").toLowerCase().includes(q)
      );
    }

    let startDate = new Date();
    let endDate = new Date();
    let periodLabel = "";

    if (typeNormalized === "PERMANENT") {
      let year = new Date().getFullYear();
      let month = new Date().getMonth();
      if (period && period.includes("-")) {
        const parts = period.split("-");
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
      }
      startDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));
      endDate = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
      ];
      periodLabel = `${monthNames[month]} ${year}`;
    } else if (typeNormalized === "DAILY") {
      if (period && period.includes(",")) {
        const [s, e] = period.split(",");
        startDate = new Date(s);
        startDate.setUTCHours(0, 0, 0, 0);
        endDate = new Date(e);
        endDate.setUTCHours(23, 59, 59, 999);
      } else {
        endDate = new Date();
        endDate.setUTCHours(23, 59, 59, 999);
        startDate = new Date(endDate);
        startDate.setDate(startDate.getDate() - 6);
        startDate.setUTCHours(0, 0, 0, 0);
      }
      periodLabel = `Week (${startDate.toISOString().split("T")[0]} to ${endDate.toISOString().split("T")[0]})`;
    } else {
      periodLabel = period || "Current Contract Milestone Phase";
      startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      endDate = new Date();
    }

    const empIds = filteredEmployees.map((e) => e.id);
    let attendances = [];
    if (empIds.length > 0) {
      attendances = await prisma.attendance.findMany({
        where: {
          employeeId: { in: empIds },
          date: { gte: startDate, lte: endDate },
          approvalStatus: { in: ["SUBMITTED", "APPROVED"] },
        },
        select: {
          id: true,
          employeeId: true,
          status: true,
          workHours: true,
          overtimeHours: true,
          approvalStatus: true,
          laborCostPosted: true,
        },
      });
    }

    const attMap = new Map();
    attendances.forEach((a) => {
      if (!attMap.has(a.employeeId)) {
        attMap.set(a.employeeId, { workingDays: 0, workHours: 0, overtimeHours: 0, approvedCount: 0, totalCount: 0 });
      }
      const item = attMap.get(a.employeeId);
      item.totalCount++;
      if (a.approvalStatus === "APPROVED" || a.approvalStatus === "SUBMITTED") {
        item.approvedCount++;
      }
      if (["PRESENT", "LATE"].includes(a.status)) {
        item.workingDays += 1;
        item.workHours += Number(a.workHours || 8);
      } else if (a.status === "HALF_DAY") {
        item.workingDays += 0.5;
        item.workHours += Number(a.workHours || 4);
      }
      item.overtimeHours += Number(a.overtimeHours || 0);
    });

    let existingItemMap = new Map();
    if (empIds.length > 0) {
      try {
        const qRes = await pool.query(
          `SELECT "employeeId", "status", "paidAmount", "laborPaymentId", "paymentDate", "periodLabel", "createdAt"
           FROM "labor_payment_items"
           WHERE "employeeId" = ANY($1)
           ORDER BY "paymentDate" DESC, "createdAt" DESC`,
          [empIds]
        );
        qRes.rows.forEach((r) => {
          if (!existingItemMap.has(r.employeeId)) {
            existingItemMap.set(r.employeeId, r);
          }
        });
      } catch {
        // Continue if table is preparing
      }
    }

    const eligibleWorkers = filteredEmployees.map((emp) => {
      const att = attMap.get(emp.id) || { workingDays: 0, workHours: 0, overtimeHours: 0, approvedCount: 0, totalCount: 0 };
      const existingPay = existingItemMap.get(emp.id);

      let calc = {
        gross: 0,
        payeTax: 0,
        employeePension: 0,
        employerPension: 0,
        otherDeductions: 0,
        totalDeductions: 0,
        netPayable: 0,
      };

      const baseDaily = Number(emp.dailyRate || 0);
      const monthlySalary = Number(emp.monthlySalary || 0);

      const fullSalary = monthlySalary > 0 ? monthlySalary : baseDaily * 26;
      const attendanceDays = att.workingDays;
      const approvedDays = att.workingDays;
      const regularWages = Math.round(baseDaily * approvedDays * 100) / 100;
      const overtimeAmount = Math.round(Number(att.overtimeHours || 0) * (baseDaily / 8) * 1.5 * 100) / 100;
      const contractAmount = monthlySalary > 0 ? monthlySalary : baseDaily * 26;

      if (typeNormalized === "PERMANENT") {
        const ratio = fullSalary > 0 ? Math.min(1.0, attendanceDays / 26) : 0;
        calc = accountantService.ethiopianPayroll.calculatePermanent(fullSalary, ratio);
      } else if (typeNormalized === "DAILY") {
        calc = accountantService.ethiopianPayroll.calculateDaily(baseDaily, approvedDays, att.overtimeHours);
      } else {
        calc = accountantService.ethiopianPayroll.calculateContractual(contractAmount, 0.05, 0.02);
      }

      const isSysUser = Boolean(
        (emp.email && userByEmail.has(emp.email.toLowerCase().trim())) ||
        (emp.employeeCode && userByEmail.has(emp.employeeCode)) ||
        ["PROJECT_MANAGER", "SITE_ENGINEER", "SUPERVISOR", "SUPERVISER", "ACCOUNTANT", "GENERAL_MANAGER", "HR_MANAGER", "PROCUREMENT_OFFICER"].includes((emp.trade || "").toUpperCase())
      );
      const matchedUser = emp.email ? userByEmail.get(emp.email.toLowerCase().trim()) : null;
      const systemRole = matchedUser?.role?.name || emp.trade;

      const retentionAmount = typeNormalized === "CONTRACTUAL" ? (calc.retention || Math.round(contractAmount * 0.05 * 100) / 100) : 0;
      const withholdingTax = typeNormalized === "CONTRACTUAL" ? (calc.withholding || Math.round(contractAmount * 0.02 * 100) / 100) : 0;
      const position = systemRole || emp.trade || "Staff";
      const contractId = `CNT-${emp.assignedProject?.projectCode || "PRJ"}-${emp.employeeCode || emp.id.slice(0, 6)}`;
      const milestoneName = `${(emp.trade || "Site").replace(/_/g, " ")} Milestone Completion`;
      const paymentId = existingPay?.referenceNumber || existingPay?.laborPaymentId || (
        typeNormalized === "PERMANENT"
          ? `PAY-PERM-${emp.employeeCode || emp.id.slice(0, 6)}`
          : typeNormalized === "DAILY"
            ? `PAY-DAI-${emp.employeeCode || emp.id.slice(0, 6)}`
            : `PAY-CON-${emp.employeeCode || emp.id.slice(0, 6)}`
      );

      let paymentStatus = "PENDING";
      let paidAmount = 0;
      let isLocked = false;
      let cooldownDays = 0;
      let lastPaidDate = null;

      if (existingPay && existingPay.status === "PAID") {
        const lastDate = new Date(existingPay.paymentDate || existingPay.createdAt);
        lastPaidDate = lastDate.toISOString().split("T")[0];
        const nowTime = Date.now();
        const daysDiff = Math.max(0, Math.floor((nowTime - lastDate.getTime()) / (1000 * 60 * 60 * 24)));

        if (typeNormalized === "PERMANENT") {
          // Permanent workers restricted to once every 30 days
          if (daysDiff < 30 || existingPay.periodLabel === periodLabel) {
            paymentStatus = "PAID";
            isLocked = true;
            cooldownDays = Math.max(1, 30 - daysDiff);
            paidAmount = Number(existingPay.paidAmount || calc.netPayable);
          }
        } else if (typeNormalized === "DAILY") {
          // Daily workers restricted to weekly payouts (every 7 days)
          if (daysDiff < 7 || existingPay.periodLabel === periodLabel) {
            paymentStatus = "PAID";
            isLocked = true;
            cooldownDays = Math.max(1, 7 - daysDiff);
            paidAmount = Number(existingPay.paidAmount || calc.netPayable);
          }
        } else if (typeNormalized === "CONTRACTUAL") {
          // Milestone completion restriction
          if (existingPay.periodLabel === periodLabel) {
            paymentStatus = "PAID";
            isLocked = true;
            paidAmount = Number(existingPay.paidAmount || calc.netPayable);
          }
        }
      }


      return {
        id: emp.id,
        paymentId,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        trade: emp.trade,
        position,
        employmentType: emp.employmentType,
        isSystemUser: isSysUser,
        systemRole: systemRole,
        projectId: emp.assignedProjectId || projectId,
        projectName: emp.assignedProject?.projectName || "Site Assigned",
        projectCode: emp.assignedProject?.projectCode || "",
        periodLabel,
        basicSalary: fullSalary,
        attendanceDays,
        dailyRate: baseDaily,
        approvedWorkingDays: approvedDays,
        regularWages,
        overtimeHours: att.overtimeHours,
        overtimeAmount,
        contractId,
        milestoneName,
        contractAmount,
        retentionAmount,
        withholdingTax,
        approvalStatus: "APPROVED",
        workingDays: att.workingDays,
        workHours: att.workHours,
        overtimeHours: att.overtimeHours,
        rate: typeNormalized === "PERMANENT" ? (monthlySalary || baseDaily * 26) : baseDaily,
        grossAmount: calc.gross,
        payeTax: calc.payeTax,
        employeePension: calc.employeePension,
        employerPension: calc.employerPension,
        otherDeductions: calc.otherDeductions,
        totalDeductions: calc.totalDeductions,
        netPayable: calc.netPayable,
        paidAmount,
        paymentStatus,
        isLocked,
        cooldownDays,
        lastPaidDate,
        supervisorVerified: true,
        managerApproved: true,
      };
    });

    const activeEligible = eligibleWorkers.filter((w) => w.paymentStatus !== "PAID" && !w.isLocked);

    return {
      workerType: typeNormalized,
      periodLabel,
      startDate: startDate.toISOString().split("T")[0],
      endDate: endDate.toISOString().split("T")[0],
      workers: eligibleWorkers,
      summary: {
        totalEligible: activeEligible.length,
        totalGross: Math.round(activeEligible.reduce((s, w) => s + w.grossAmount, 0) * 100) / 100,
        totalPayeTax: Math.round(activeEligible.reduce((s, w) => s + w.payeTax, 0) * 100) / 100,
        totalEmployeePension: Math.round(activeEligible.reduce((s, w) => s + w.employeePension, 0) * 100) / 100,
        totalEmployerPension: Math.round(activeEligible.reduce((s, w) => s + w.employerPension, 0) * 100) / 100,
        totalOtherDeductions: Math.round(activeEligible.reduce((s, w) => s + w.otherDeductions, 0) * 100) / 100,
        totalDeductions: Math.round(activeEligible.reduce((s, w) => s + w.totalDeductions, 0) * 100) / 100,
        totalNetPayable: Math.round(activeEligible.reduce((s, w) => s + w.netPayable, 0) * 100) / 100,
      },
    };
  },

  /**
   * Generates formatted UTF-8 CSV string and filename for:
   * 1. PERMANENT: Monthly Payment CSV (15 columns)
   * 2. DAILY: Weekly Payment CSV (15 columns)
   * 3. CONTRACTUAL: Milestone Payment CSV (13 columns)
   * Does NOT modify database, create expenses, or reduce budgets.
   */
  async generateLaborPaymentCSV(workerType = "PERMANENT", query = {}, userContext = {}) {
    const typeNormalized = (workerType || "PERMANENT").toUpperCase();
    const result = await this.getEligibleLaborPaymentWorkers(
      {
        ...query,
        workerType: typeNormalized,
      },
      userContext
    );

    let workers = result.workers || [];

    // Filter by search query if provided
    if (query.search && query.search.trim() !== "") {
      const q = query.search.trim().toLowerCase();
      workers = workers.filter(
        (w) =>
          (w.fullName || "").toLowerCase().includes(q) ||
          (w.employeeCode || "").toLowerCase().includes(q) ||
          (w.trade || "").toLowerCase().includes(q) ||
          (w.systemRole || "").toLowerCase().includes(q)
      );
    }

    // Filter by category / staff filter if provided
    if (query.staffFilter === "system") {
      workers = workers.filter((w) => w.isSystemUser);
    } else if (query.staffFilter === "field") {
      workers = workers.filter((w) => !w.isSystemUser);
    }

    // Filter by payment status if provided
    if (query.paymentStatus && query.paymentStatus !== "all" && query.paymentStatus !== "ALL") {
      workers = workers.filter((w) => w.paymentStatus === query.paymentStatus.toUpperCase());
    }

    const esc = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const num = (val) => {
      if (val === null || val === undefined || isNaN(val)) return "0.00";
      return Number(val).toFixed(2);
    };

    let headers = [];
    let rows = [];
    let filename = "";

    const periodStr = query.period || result.periodLabel || new Date().toISOString().slice(0, 7);
    const sanitizedPeriod = String(periodStr).replace(/[^a-zA-Z0-9_\-\.]/g, "_");

    if (typeNormalized === "PERMANENT") {
      filename = `Permanent_Worker_Payments_${sanitizedPeriod}.csv`;
      headers = [
        "Payment ID",
        "Worker ID",
        "Worker Name",
        "Project Name",
        "Position",
        "Payment Month",
        "Basic Salary",
        "Attendance Days",
        "Gross Salary",
        "PAYE Tax",
        "Employee Pension",
        "Other Deductions",
        "Employer Pension",
        "Net Payable",
        "Payment Status",
      ];

      rows = workers.map((w) => [
        esc(w.paymentId || (w.employeeCode ? `PAY-PERM-${w.employeeCode}` : "PAY-PERM")),
        esc(w.employeeCode || "EMP"),
        esc(w.fullName || "Worker"),
        esc(w.projectName || "Construction Project"),
        esc(w.position || w.systemRole || w.trade || "Staff"),
        esc(w.periodLabel || periodStr),
        num(w.basicSalary || w.rate || 0),
        w.attendanceDays !== undefined ? w.attendanceDays : 26,
        num(w.grossAmount || 0),
        num(w.payeTax || 0),
        num(w.employeePension || 0),
        num(w.otherDeductions || 0),
        num(w.employerPension || 0),
        num(w.netPayable || 0),
        esc(w.paymentStatus || "PENDING"),
      ]);
    } else if (typeNormalized === "DAILY") {
      filename = `Daily_Worker_Payments_${sanitizedPeriod}.csv`;
      headers = [
        "Payment ID",
        "Worker ID",
        "Worker Name",
        "Project Name",
        "Trade",
        "Payment Week",
        "Daily Rate",
        "Approved Working Days",
        "Regular Wages",
        "Overtime Hours",
        "Overtime Amount",
        "Gross Amount",
        "Applicable Deductions",
        "Net Payable",
        "Payment Status",
      ];

      rows = workers.map((w) => [
        esc(w.paymentId || (w.employeeCode ? `PAY-DAI-${w.employeeCode}` : "PAY-DAI")),
        esc(w.employeeCode || "EMP"),
        esc(w.fullName || "Worker"),
        esc(w.projectName || "Construction Project"),
        esc(w.trade || "Daily Laborer"),
        esc(w.periodLabel || periodStr),
        num(w.dailyRate || w.rate || 0),
        w.approvedWorkingDays !== undefined ? w.approvedWorkingDays : (w.workingDays || 0),
        num(w.regularWages || 0),
        w.overtimeHours !== undefined ? w.overtimeHours : 0,
        num(w.overtimeAmount || 0),
        num(w.grossAmount || 0),
        num(w.otherDeductions || w.totalDeductions || 0),
        num(w.netPayable || 0),
        esc(w.paymentStatus || "PENDING"),
      ]);
    } else {
      // CONTRACTUAL
      const projStr = (workers[0]?.projectName || "Project").replace(/[^a-zA-Z0-9_\-\.]/g, "_");
      filename = `Contractual_Worker_Payments_${projStr}_${sanitizedPeriod}.csv`;
      headers = [
        "Payment ID",
        "Contractor ID",
        "Contractor Name",
        "Project Name",
        "Contract ID",
        "Milestone Name",
        "Contract Amount",
        "Retention Amount",
        "Withholding Tax",
        "Other Deductions",
        "Net Payable",
        "Approval Status",
        "Payment Status",
      ];

      rows = workers.map((w) => [
        esc(w.paymentId || (w.employeeCode ? `PAY-CON-${w.employeeCode}` : "PAY-CON")),
        esc(w.employeeCode || "CTR"),
        esc(w.fullName || "Contractor"),
        esc(w.projectName || "Construction Project"),
        esc(w.contractId || `CNT-${w.employeeCode || "CTR"}`),
        esc(w.milestoneName || "Milestone Completion Phase"),
        num(w.contractAmount || w.grossAmount || 0),
        num(w.retentionAmount || 0),
        num(w.withholdingTax || 0),
        num(w.otherDeductions || 0),
        num(w.netPayable || 0),
        esc(w.approvalStatus || "APPROVED"),
        esc(w.paymentStatus || "PENDING"),
      ]);
    }

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    return {
      filename,
      csvContent,
      count: workers.length,
      workerType: typeNormalized,
    };
  },

  /**
   * Worker Payment Management - Confirm and Record Payment
   * Automatically creates corresponding ProjectExpense in transaction without duplicates
   */
  async confirmLaborPayment(data, actorId, userRole = null) {
    const {
      projectId,
      workerType,
      periodType = "MONTHLY",
      periodLabel,
      periodStart,
      periodEnd,
      paymentDate = new Date().toISOString().split("T")[0],
      paymentMethod = "BANK_TRANSFER",
      referenceNumber,
      notes,
      items = [],
    } = data;

    if (!projectId || !items || items.length === 0) {
      throw new Error("Project and at least one worker payment line item are required");
    }
    await this.assertProjectAccess(projectId, actorId, userRole);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectCode: true },
    });
    if (!project) {
      throw new Error("Associated construction project not found");
    }

    const payDate = new Date(paymentDate);
    payDate.setUTCHours(12, 0, 0, 0);

    const normWorkerType = (workerType || "").toUpperCase();
    if (["PERMANENT", "CONTRACTUAL"].includes(normWorkerType)) {
      const nowLocal = new Date();
      const tomorrowLocal = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate() + 1);
      const todayIsLastDay = tomorrowLocal.getDate() === 1;
      const payLastDay = new Date(Date.UTC(payDate.getUTCFullYear(), payDate.getUTCMonth() + 1, 0)).getUTCDate();
      const payDateIsLastDay = payDate.getUTCDate() === payLastDay;
      if (!todayIsLastDay || !payDateIsLastDay) {
        const monthEndStr = new Date(nowLocal.getFullYear(), nowLocal.getMonth() + 1, 0)
          .toISOString()
          .split("T")[0];
        throw createAppError(
          `Permanent and Contractual workers can only be paid on the last day of the month (${monthEndStr}).`,
          400
        );
      }
    }

    let totalGross = 0;
    let totalPaye = 0;
    let totalEmployeePension = 0;
    let totalEmployerPension = 0;
    let totalOtherDeductions = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalPaid = 0;

    const isDailyWorkerPayment = (workerType || "").toUpperCase() === "DAILY";
    const resolvedPeriodType = isDailyWorkerPayment ? "WEEKLY" : periodType;

    items.forEach((item) => {
      const g = Number(item.grossAmount || 0);
      const paye = isDailyWorkerPayment ? 0 : Number(item.payeTax || 0);
      const empPen = isDailyWorkerPayment ? 0 : Number(item.employeePension || 0);
      const emprPen = isDailyWorkerPayment ? 0 : Number(item.employerPension || 0);
      const other = isDailyWorkerPayment ? 0 : Number(item.otherDeductions || 0);
      const ded = isDailyWorkerPayment
        ? 0
        : Number(item.totalDeductions !== undefined ? item.totalDeductions : (paye + empPen + other));
      const net = isDailyWorkerPayment
        ? g
        : Number(item.netAmount !== undefined ? item.netAmount : (g - ded));
      const paid = Number(item.paidAmount !== undefined ? item.paidAmount : net);

      if (Math.abs(paid - net) > 0.01) {
        throw createAppError(
          `Partial labor payments are not permitted. Full net payable (${net.toLocaleString()} ETB) must be confirmed for "${item.workerName || item.employeeCode || "worker"}".`,
          400
        );
      }

      totalGross += g;
      totalPaye += paye;
      totalEmployeePension += empPen;
      totalEmployerPension += emprPen;
      totalOtherDeductions += other;
      totalDeductions += ded;
      totalNet += net;
      totalPaid += net;
    });

    totalGross = Math.round(totalGross * 100) / 100;
    totalPaye = Math.round(totalPaye * 100) / 100;
    totalEmployeePension = Math.round(totalEmployeePension * 100) / 100;
    totalEmployerPension = Math.round(totalEmployerPension * 100) / 100;
    totalOtherDeductions = Math.round(totalOtherDeductions * 100) / 100;
    totalDeductions = Math.round(totalDeductions * 100) / 100;
    totalNet = Math.round(totalNet * 100) / 100;
    totalPaid = totalNet;

    if (Math.abs(totalPaid - totalNet) > 0.01) {
      throw createAppError(
        `Full net payable amount (${totalNet.toLocaleString()} ETB) must be confirmed. Partial labor payments are not permitted.`,
        400
      );
    }

    const totalExpenseAmount = Math.round((totalGross + totalEmployerPension) * 100) / 100;

    const timestampSeq = Date.now().toString().slice(-4);
    const dateFormatted = paymentDate.replace(/-/g, "");
    const paymentNumber = `LP-${dateFormatted}-${timestampSeq}`;
    const txRefNumber = referenceNumber && referenceNumber.trim() !== "" ? referenceNumber.trim() : `TX-${paymentNumber}`;

    // 0. Enforce Payment Frequency Restrictions (30 days for permanent, 7 days for daily)
    const nowTime = Date.now();
    for (const item of items) {
      if (!item.employeeId) continue;
      try {
        const recentPayRes = await pool.query(
          `SELECT "paymentDate", "workerType", "periodLabel", "status", "createdAt"
           FROM "labor_payment_items"
           WHERE "employeeId" = $1 AND "status" = 'PAID'
           ORDER BY "paymentDate" DESC, "createdAt" DESC
           LIMIT 1`,
          [item.employeeId]
        );
        if (recentPayRes.rows.length > 0) {
          const lastPay = recentPayRes.rows[0];
          const lastDate = new Date(lastPay.paymentDate || lastPay.createdAt);
          const daysDiff = Math.max(0, Math.floor((nowTime - lastDate.getTime()) / (1000 * 60 * 60 * 24)));

          if (workerType === "PERMANENT" && (daysDiff < 30 || lastPay.periodLabel === periodLabel)) {
            const daysLeft = Math.max(1, 30 - daysDiff);
            throw createAppError(
              `Payment restriction: Worker "${item.workerName || item.employeeCode}" was already paid on ${lastDate.toISOString().split("T")[0]} (${daysDiff} days ago). Permanent salary disbursements are restricted to once every 30 days (next payout in ${daysLeft} days).`,
              409
            );
          }

          if (workerType === "DAILY" && (daysDiff < 7 || lastPay.periodLabel === periodLabel)) {
            const daysLeft = Math.max(1, 7 - daysDiff);
            throw createAppError(
              `Payment restriction: Daily worker "${item.workerName || item.employeeCode}" was already paid on ${lastDate.toISOString().split("T")[0]} (${daysDiff} days ago). Daily wage disbursements are restricted to weekly payouts (next payout in ${daysLeft} days).`,
              409
            );
          }

          if (workerType === "CONTRACTUAL" && lastPay.periodLabel === periodLabel) {
            throw createAppError(
              `Payment restriction: Contractual worker "${item.workerName || item.employeeCode}" has already been paid in full for milestone "${periodLabel}".`,
              409
            );
          }
        }
      } catch (checkErr) {
        if (checkErr.statusCode === 409 || (checkErr.message && checkErr.message.startsWith("Payment restriction:"))) {
          throw checkErr;
        }
      }
    }

    // Prevent duplicate expense: check if an expense already has this referenceNumber
    const existingExpense = await prisma.projectExpense.findFirst({
      where: {
        projectId,
        category: "LABOR",
        referenceNumber: txRefNumber,
      },
    });

    if (existingExpense) {
      throw createAppError(`A labor payment expense has already been recorded under reference number "${txRefNumber}". Duplicate postings are prohibited.`, 409);
    }

    const paymentId = `lp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const overallStatus = "PAID";

    // Validate actor user ID to prevent foreign key errors
    let validActorId = null;
    if (actorId) {
      const u = await prisma.user.findUnique({
        where: { id: actorId },
        select: { id: true },
      });
      if (u) validActorId = u.id;
    }

    const parsedPeriodStart = periodStart ? new Date(periodStart) : null;
    const parsedPeriodEnd = periodEnd ? new Date(periodEnd) : null;
    if (parsedPeriodStart) parsedPeriodStart.setUTCHours(0, 0, 0, 0);
    if (parsedPeriodEnd) parsedPeriodEnd.setUTCHours(23, 59, 59, 999);

    const empIds = items.map((i) => i.employeeId).filter(Boolean);
    const validEmployees = empIds.length > 0
      ? await prisma.employee.findMany({ where: { id: { in: empIds } }, select: { id: true } })
      : [];
    const validEmpSet = new Set(validEmployees.map((e) => e.id));

    const expense = await prisma.$transaction(async (tx) => {
      // 1. Create the official ProjectExpense under category LABOR
      const createdExpense = await tx.projectExpense.create({
        data: {
          referenceNumber: txRefNumber,
          projectId,
          category: "LABOR",
          amount: totalExpenseAmount,
          currency: "ETB",
          description: `Labor Payment - ${workerType} Workers for ${periodLabel} (${items.length} workers)`,
          expenseDate: payDate,
          attendanceSheetDate: payDate,
          payee: `${items.length} ${workerType} Workers (${project.projectName})`,
          paymentMethod,
          approvalStatus: "APPROVED",
          approvedById: validActorId,
          approvedAt: new Date(),
          paymentStatus: overallStatus,
          expenseType: "LABOR_PAYMENT",
          sourceType: "LABOR_PAYMENT",
          sourceId: paymentId,
          grossLaborCost: totalGross,
          netCashPaid: totalPaid,
          employeeDeductions: totalDeductions,
          employerContributions: totalEmployerPension,
          status: "APPROVED",
          recordedById: validActorId,
          notes: notes || `Disbursed ${totalPaid.toLocaleString()} ETB net wages via ${paymentMethod} (Ref: ${txRefNumber})`,
        },
      });

      // 2. Update project's labor budget (increment spentAmount atomically; errors roll back transaction)
      const laborBudgets = await tx.projectBudget.findMany({
        where: { projectId },
        orderBy: { createdAt: "desc" },
      });
      const matchingBudget = laborBudgets.find((b) => (b.category || "").toUpperCase() === "LABOR") || laborBudgets[0];
      if (matchingBudget) {
        await tx.projectBudget.update({
          where: { id: matchingBudget.id },
          data: {
            spentAmount: { increment: totalExpenseAmount },
          },
        });
      }

      // 3. Insert into labor_payments & labor_payment_items atomically inside transaction
      await tx.$executeRaw`
        INSERT INTO "labor_payments" (
          "id", "paymentNumber", "projectId", "workerType", "periodType", "periodLabel",
          "periodStart", "periodEnd", "workerCount", "totalGross", "totalPaye", "totalEmployeePension",
          "totalEmployerPension", "totalOtherDeductions", "totalDeductions", "totalNet", "totalPaid",
          "remainingBalance", "status", "paymentDate", "paymentMethod", "referenceNumber", "expenseId",
          "createdById", "notes"
        ) VALUES (
          ${paymentId}, ${paymentNumber}, ${projectId}, ${workerType}, ${periodType}, ${periodLabel},
          ${parsedPeriodStart}, ${parsedPeriodEnd}, ${items.length}, ${totalGross}, ${totalPaye}, ${totalEmployeePension},
          ${totalEmployerPension}, ${totalOtherDeductions}, ${totalDeductions}, ${totalNet}, ${totalPaid},
          ${0}, ${overallStatus}, ${payDate}, ${paymentMethod}, ${txRefNumber}, ${createdExpense.id},
          ${validActorId}, ${notes || ""}
        )
      `;

      for (const item of items) {
        if (!item.employeeId || !validEmpSet.has(item.employeeId)) continue;
        const itemId = `lpi_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const iGross = Number(item.grossAmount || 0);
        const iPaye = Number(item.payeTax || 0);
        const iEmpPen = Number(item.employeePension || 0);
        const iEmprPen = Number(item.employerPension || 0);
        const iOther = Number(item.otherDeductions || 0);
        const iDed = Number(item.totalDeductions !== undefined ? item.totalDeductions : (iPaye + iEmpPen + iOther));
        const iNet = Number(item.netAmount !== undefined ? item.netAmount : (iGross - iDed));

        await tx.$executeRaw`
          INSERT INTO "labor_payment_items" (
            "id", "laborPaymentId", "employeeId", "employeeCode", "workerName", "workerType",
            "trade", "projectId", "periodLabel", "workingDays", "workHours", "rate",
            "grossAmount", "payeTax", "employeePension", "employerPension", "otherDeductions",
            "totalDeductions", "netAmount", "paidAmount", "remainingBalance", "status",
            "paymentDate", "paymentMethod", "referenceNumber", "expenseId", "notes"
          ) VALUES (
            ${itemId}, ${paymentId}, ${item.employeeId}, ${item.employeeCode || ""}, ${item.workerName}, ${workerType},
            ${item.trade || ""}, ${projectId}, ${periodLabel}, ${Number(item.workingDays || 0)}, ${Number(item.workHours || 0)}, ${Number(item.rate || 0)},
            ${iGross}, ${iPaye}, ${iEmpPen}, ${iEmprPen}, ${iOther},
            ${iDed}, ${iNet}, ${iNet}, ${0}, ${"PAID"},
            ${payDate}, ${paymentMethod}, ${txRefNumber}, ${createdExpense.id}, ${item.notes || ""}
          )
        `;
      }

      // 4. Mark only period-scoped submitted/approved attendance logs as posted
      if (empIds.length > 0) {
        const attWhere = {
          employeeId: { in: empIds },
          projectId,
          approvalStatus: { in: ["SUBMITTED", "APPROVED"] },
        };
        if (parsedPeriodStart && parsedPeriodEnd) {
          attWhere.date = { gte: parsedPeriodStart, lte: parsedPeriodEnd };
        }
        await tx.attendance.updateMany({
          where: attWhere,
          data: {
            laborCostPosted: true,
            expenseId: createdExpense.id,
          },
        });
      }

      return createdExpense;
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "CONFIRM_LABOR_PAYMENT",
          entityType: "ProjectExpense",
          entityId: expense.id,
          details: {
            paymentNumber,
            referenceNumber: txRefNumber,
            projectId,
            workerType,
            totalGross,
            totalPaid,
            workerCount: items.length,
          },
        },
      });

      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        title: "Labor Payment Confirmed & Disbursed",
        message: `Accountant recorded ${workerType} worker payment of ${totalPaid.toLocaleString()} ETB for "${project.projectName}" (${items.length} workers, Ref: ${txRefNumber}).`,
        type: "SUCCESS",
        category: "FINANCIAL",
        link: "/accountant/labor-costs",
      });
    } catch {
      // Continue
    }

    return {
      success: true,
      paymentId,
      paymentNumber,
      referenceNumber: txRefNumber,
      expenseId: expense.id,
      workerCount: items.length,
      totalGross,
      totalNet,
      totalPaid,
      status: overallStatus,
      paymentDate,
    };
  },

  /**
   * Worker Payment Management - Payment History
   */
  async getLaborPaymentHistory(query = {}, userContext = {}) {
    const { projectId, workerType, search, startDate, endDate, status } = query;
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    if (scope.scopedProjectIds !== null && scope.scopedProjectIds.length === 0) {
      return [];
    }

    let sql = `
      SELECT lp.*, p."projectName", p."projectCode", u."fullName" AS "recordedByName"
      FROM "labor_payments" lp
      JOIN "projects" p ON lp."projectId" = p."id"
      LEFT JOIN "users" u ON lp."createdById" = u."id"
      WHERE 1=1
    `;
    const params = [];
    let pIdx = 1;

    if (scope.scopedProjectIds !== null) {
      sql += ` AND lp."projectId" = ANY($${pIdx++})`;
      params.push(scope.scopedProjectIds);
    }
    if (workerType && workerType !== "all" && workerType !== "ALL") {
      sql += ` AND lp."workerType" = $${pIdx++}`;
      params.push(workerType.toUpperCase());
    }
    if (status && status !== "all" && status !== "ALL") {
      sql += ` AND lp."status" = $${pIdx++}`;
      params.push(status.toUpperCase());
    }
    if (startDate) {
      sql += ` AND lp."paymentDate" >= $${pIdx++}`;
      params.push(new Date(startDate));
    }
    if (endDate) {
      sql += ` AND lp."paymentDate" <= $${pIdx++}`;
      const endD = new Date(endDate);
      endD.setUTCHours(23, 59, 59, 999);
      params.push(endD);
    }

    sql += ` ORDER BY lp."paymentDate" DESC, lp."createdAt" DESC`;

    let payments = [];
    try {
      const res = await pool.query(sql, params);
      payments = res.rows;
    } catch {
      return [];
    }

    if (search && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      payments = payments.filter(
        (p) =>
          (p.paymentNumber || "").toLowerCase().includes(q) ||
          (p.referenceNumber || "").toLowerCase().includes(q) ||
          (p.projectName || "").toLowerCase().includes(q) ||
          (p.periodLabel || "").toLowerCase().includes(q)
      );
    }

    if (payments.length > 0) {
      const payIds = payments.map((p) => p.id);
      try {
        const itemsRes = await pool.query(
          `SELECT lpi.*, p."projectName", p."projectCode"
           FROM "labor_payment_items" lpi
           LEFT JOIN "projects" p ON lpi."projectId" = p."id"
           WHERE lpi."laborPaymentId" = ANY($1)
           ORDER BY lpi."workerName" ASC`,
          [payIds]
        );
        const itemMap = new Map();
        itemsRes.rows.forEach((it) => {
          if (!itemMap.has(it.laborPaymentId)) {
            itemMap.set(it.laborPaymentId, []);
          }
          itemMap.get(it.laborPaymentId).push(it);
        });
        payments.forEach((p) => {
          p.items = itemMap.get(p.id) || [];
        });
      } catch {
        payments.forEach((p) => {
          p.items = [];
        });
      }
    }

    return payments;
  },

  /**
   * Worker Payment Management - Single Payment Detail
   */
  async getLaborPaymentById(id, userContext = {}) {
    const payRes = await pool.query(
      `SELECT lp.*, p."projectName", p."projectCode", u."fullName" AS "recordedByName"
       FROM "labor_payments" lp
       JOIN "projects" p ON lp."projectId" = p."id"
       LEFT JOIN "users" u ON lp."createdById" = u."id"
       WHERE lp."id" = $1 OR lp."paymentNumber" = $1`,
      [id]
    );

    if (payRes.rows.length === 0) {
      throw new Error("Payment record not found");
    }

    const payment = payRes.rows[0];
    await this.assertProjectAccess(payment.projectId, userContext.actorId, userContext.userRole);

    const itemsRes = await pool.query(
      `SELECT * FROM "labor_payment_items"
       WHERE "laborPaymentId" = $1
       ORDER BY "workerName" ASC`,
      [payment.id]
    );

    payment.items = itemsRes.rows;
    return payment;
  },

  /**
   * Worker Payment Management - Complete Worker Details (Personal, Assignment, Attendance, Payment, Status, History)
   */
  async getWorkerPaymentDetails(employeeId, { period, workerType } = {}, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, null);
    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        assignedProject: {
          select: { id: true, projectName: true, projectCode: true, location: true, status: true },
        },
        projectAssignments: {
          include: {
            project: { select: { id: true, projectName: true, projectCode: true, location: true, status: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!emp) {
      throw new Error("Worker record not found");
    }

    if (!scope.isUnrestricted) {
      const workerProjectIds = [
        emp.assignedProjectId,
        ...(emp.projectAssignments || []).map((a) => a.projectId),
      ].filter(Boolean);
      const hasAccess = workerProjectIds.some((pid) => scope.assignedProjectIds.includes(pid));
      if (!hasAccess) {
        const err = new Error("Access denied: This worker is not assigned to your projects.");
        err.statusCode = 403;
        throw err;
      }
    }

    if (!emp) {
      throw new Error("Worker record not found");
    }

    const matchedUser = await prisma.user.findFirst({
      where: {
        OR: [
          { employeeId: emp.id },
          ...(emp.email ? [{ email: emp.email.toLowerCase().trim() }] : []),
        ],
      },
      select: { role: { select: { name: true } } },
    });

    const empTypeUpper = (emp.employmentType || "").toUpperCase();
    const inferredType =
      workerType?.toUpperCase() ||
      (["PERMANENT", "FULL_TIME", "SALARIED"].includes(empTypeUpper)
        ? "PERMANENT"
        : ["DAILY_LABORER", "CASUAL", "HOURLY"].includes(empTypeUpper)
          ? "DAILY"
          : "CONTRACTUAL");

    let startDate = new Date();
    let endDate = new Date();
    let periodLabel = "";

    if (inferredType === "PERMANENT") {
      let year = new Date().getFullYear();
      let month = new Date().getMonth();
      if (period && period.includes("-")) {
        const parts = period.split("-");
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
      }
      startDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));
      endDate = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
      ];
      periodLabel = `${monthNames[month]} ${year}`;
    } else if (inferredType === "DAILY") {
      if (period && period.includes(",")) {
        const [s, e] = period.split(",");
        startDate = new Date(s);
        startDate.setUTCHours(0, 0, 0, 0);
        endDate = new Date(e);
        endDate.setUTCHours(23, 59, 59, 999);
      } else {
        endDate = new Date();
        endDate.setUTCHours(23, 59, 59, 999);
        startDate = new Date(endDate);
        startDate.setDate(startDate.getDate() - 6);
        startDate.setUTCHours(0, 0, 0, 0);
      }
      periodLabel = `Week (${startDate.toISOString().split("T")[0]} to ${endDate.toISOString().split("T")[0]})`;
    } else {
      periodLabel = period || "Current Contract Milestone Phase";
      startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      endDate = new Date();
    }

    const [attendances, leaveRequests] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          employeeId: emp.id,
          date: { gte: startDate, lte: endDate },
        },
        select: {
          id: true,
          date: true,
          status: true,
          workHours: true,
          overtimeHours: true,
          approvalStatus: true,
        },
        orderBy: { date: "desc" },
      }),
      prisma.leaveRequest.findMany({
        where: {
          employeeId: emp.id,
          status: "APPROVED",
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        select: { id: true, startDate: true, endDate: true, leaveType: true },
      }),
    ]);

    let presentDays = 0;
    let absentDays = 0;
    let attLeaveDays = 0;
    let workHours = 0;
    let overtimeHours = 0;

    attendances.forEach((a) => {
      const st = (a.status || "").toUpperCase();
      if (["PRESENT", "LATE"].includes(st)) {
        presentDays += 1;
        workHours += Number(a.workHours || 8);
      } else if (st === "HALF_DAY") {
        presentDays += 0.5;
        workHours += Number(a.workHours || 4);
      } else if (st === "ABSENT") {
        absentDays += 1;
      } else if (st.includes("LEAVE")) {
        attLeaveDays += 1;
      }
      overtimeHours += Number(a.overtimeHours || 0);
    });

    const leaveDays = Math.max(attLeaveDays, leaveRequests.length);
    const totalWorkingDays =
      inferredType === "PERMANENT"
        ? 26
        : attendances.length > 0
          ? attendances.length
          : 0;
    const attendancePercentage =
      totalWorkingDays > 0
        ? Math.min(100, Math.round((presentDays / totalWorkingDays) * 1000) / 10)
        : null;

    const baseDaily = Number(emp.dailyRate || 0);
    const monthlySalary = Number(emp.monthlySalary || 0);

    const fullSalary = monthlySalary > 0 ? monthlySalary : baseDaily * 26;
    const contractAmount = monthlySalary > 0 ? monthlySalary : baseDaily * 26;
    const approvedDays = presentDays;
    const overtimeAmount =
      inferredType === "DAILY"
        ? Math.round(overtimeHours * (baseDaily / 8) * 1.5 * 100) / 100
        : 0;

    let calc;
    if (inferredType === "PERMANENT") {
      const ratio = fullSalary > 0 ? Math.min(1.0, approvedDays / 26) : 0;
      calc = accountantService.ethiopianPayroll.calculatePermanent(fullSalary, ratio);
    } else if (inferredType === "DAILY") {
      calc = accountantService.ethiopianPayroll.calculateDaily(baseDaily, approvedDays, overtimeHours);
    } else {
      calc = accountantService.ethiopianPayroll.calculateContractual(contractAmount, 0.05, 0.02);
    }

    let paymentHistoryRows = [];
    try {
      const histRes = await pool.query(
        `SELECT lpi.*, lp."paymentNumber", lp."paymentMethod" AS "batchMethod",
                lp."referenceNumber" AS "batchRef", lp."notes" AS "batchNotes",
                lp."paymentDate" AS "batchDate", u."fullName" AS "approvedByName"
         FROM "labor_payment_items" lpi
         LEFT JOIN "labor_payments" lp ON lpi."laborPaymentId" = lp."id"
         LEFT JOIN "users" u ON lp."createdById" = u."id"
         WHERE lpi."employeeId" = $1
         ORDER BY COALESCE(lpi."paymentDate", lp."paymentDate", lpi."createdAt") DESC, lpi."createdAt" DESC`,
        [emp.id]
      );
      paymentHistoryRows = histRes.rows || [];
    } catch {
      paymentHistoryRows = [];
    }

    const latestPayment = paymentHistoryRows[0] || null;
    const activeAssignment =
      emp.projectAssignments.find((a) => a.status === "ACTIVE") || emp.projectAssignments[0] || null;
    const projectObj = activeAssignment?.project || emp.assignedProject || null;

    const taxAmount =
      inferredType === "PERMANENT"
        ? calc.payeTax
        : inferredType === "CONTRACTUAL"
          ? calc.withholding || 0
          : 0;
    const otherDeductionsAmount =
      inferredType === "PERMANENT"
        ? Math.round(((calc.employeePension || 0) + (calc.otherDeductions || 0)) * 100) / 100
        : inferredType === "CONTRACTUAL"
          ? Math.round(((calc.retention || 0) + (calc.otherDeductions || 0)) * 100) / 100
          : calc.otherDeductions || 0;

    return {
      personal: {
        id: emp.id,
        fullName: emp.fullName,
        employeeCode: emp.employeeCode,
        phone: emp.phone,
        email: emp.email || null,
        workerType: emp.employmentType,
        category: inferredType,
        jobPosition: matchedUser?.role?.name || emp.trade,
        employmentStatus: emp.status,
      },
      assignment: {
        assignedProject: projectObj?.projectName || null,
        projectCode: projectObj?.projectCode || null,
        constructionSite: projectObj?.location || null,
        assignedPosition: activeAssignment?.jobRole || emp.trade || null,
        startDate: activeAssignment?.startDate || emp.hireDate || null,
        endDate: activeAssignment?.endDate || null,
        status: activeAssignment?.status || (projectObj ? "ACTIVE" : null),
      },
      attendance: {
        totalWorkingDays,
        presentDays,
        absentDays,
        leaveDays,
        overtimeHours: Math.round(overtimeHours * 100) / 100,
        workHours: Math.round(workHours * 100) / 100,
        attendancePercentage,
      },
      payment: {
        paymentPeriod: periodLabel,
        basicRate: inferredType === "PERMANENT" ? fullSalary : inferredType === "DAILY" ? baseDaily : contractAmount,
        rateLabel: inferredType === "PERMANENT" ? "Monthly Salary" : inferredType === "DAILY" ? "Daily Rate" : "Contract Amount",
        totalWorkingDays: approvedDays,
        overtimePayment: overtimeAmount,
        grossAmount: calc.gross,
        deductions: calc.totalDeductions,
        tax: taxAmount,
        otherDeductions: otherDeductionsAmount,
        netPayable: calc.netPayable,
      },
      paymentStatus: {
        status: latestPayment?.status || "PENDING",
        paymentDate: latestPayment?.paymentDate || latestPayment?.batchDate || null,
        paymentMethod: latestPayment?.paymentMethod || latestPayment?.batchMethod || null,
        transactionReference: latestPayment?.referenceNumber || latestPayment?.batchRef || null,
        approvedBy: latestPayment?.approvedByName || null,
        notes: latestPayment?.notes || latestPayment?.batchNotes || null,
      },
      history: paymentHistoryRows.map((h) => ({
        id: h.id,
        paymentNumber: h.paymentNumber || h.laborPaymentId,
        periodLabel: h.periodLabel,
        grossAmount: Number(h.grossAmount || 0),
        deductions: Number(h.totalDeductions || 0),
        netPaid: Number(h.paidAmount ?? h.netAmount ?? 0),
        paymentDate: h.paymentDate || h.batchDate || h.createdAt,
        paymentMethod: h.paymentMethod || h.batchMethod || null,
        referenceNumber: h.referenceNumber || h.batchRef || null,
        status: h.status || "PAID",
      })),
    };
  },

  /**
   * Procurement Costs Management (Real records from MaterialDelivery, SupplierInvoice, MaterialRequest & MATERIALS expenses)
   */
  async getProcurementCosts({ projectId, paymentStatus, search, startDate, endDate } = {}, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true },
    });
    const projectIds = projects.map((p) => p.id);

    const [invoices, deliveries, materialExpenses, materialRequests, materialOrders, stockIssuances, suppliers] = await Promise.all([
      prisma.supplierInvoice.findMany({
        where: { projectId: { in: projectIds } },
        include: { project: { select: { id: true, projectName: true, projectCode: true } } },
        orderBy: { invoiceDate: "desc" },
      }),
      prisma.materialDelivery.findMany({
        where: { projectId: { in: projectIds } },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, unit: true, unitPrice: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: { in: ["MATERIALS", "MATERIAL", "PROCUREMENT"] },
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
        },
        include: { project: { select: { id: true, projectName: true, projectCode: true } } },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.materialRequest.findMany({
        where: { projectId: { in: projectIds } },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.purchaseOrder.findMany({
        where: {
          projectId: { in: projectIds },
          kind: "MATERIAL_PO",
          status: { not: "CANCELLED" },
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          supplier: { select: { id: true, name: true } },
          lines: true,
          materialRequest: { select: { id: true, requestNumber: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.stockMovement.findMany({
        where: {
          projectId: { in: projectIds },
          movementType: "ISSUANCE",
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          material: { select: { id: true, name: true, unit: true, unitPrice: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.$queryRawUnsafe('SELECT id, name FROM suppliers').catch(() => []),
    ]);

    const supplierNameById = new Map();
    (suppliers || []).forEach((s) => supplierNameById.set(s.id, s.name));
    const poById = new Map();
    (materialOrders || []).forEach((po) => poById.set(po.id, po));

    const records = [];

    invoices.forEach((inv) => {
      records.push({
        id: `inv-${inv.id}`,
        sourceType: "SUPPLIER_INVOICE",
        reference: inv.invoiceNumber,
        projectId: inv.projectId,
        projectName: inv.project?.projectName || "Project",
        projectCode: inv.project?.projectCode || "",
        supplier: inv.supplierName || supplierNameById.get(inv.supplierId) || "Supplier",
        item: inv.notes || "Material Invoice",
        quantity: 1,
        unit: "Lot",
        unitPrice: Number(inv.totalAmount || 0),
        totalAmount: Number(inv.totalAmount || 0),
        paidAmount: Number(inv.paidAmount || 0),
        balanceDue: Number(inv.balanceDue || 0),
        purchaseDate: inv.issueDate || inv.invoiceDate,
        paymentStatus: inv.status,
      });
    });

    (materialOrders || []).forEach((po) => {
      const poLines = (po.lines || []).map((l) => ({
        id: l.id,
        itemName: l.itemName,
        quantity: Number(l.quantity || 0),
        unit: l.unit || "PCS",
        unitRateETB: Number(l.unitRateETB || 0),
        lineTotalETB: Number(l.lineTotalETB || 0),
      }));
      const totalQty = poLines.reduce((s, l) => s + l.quantity, 0) || 1;
      const subtotal = Number(po.subtotalETB || 0);
      const itemSummary =
        poLines.length === 1
          ? poLines[0].itemName
          : poLines.map((l) => `${l.itemName} (${l.quantity} ${l.unit})`).join(", ") || "Material PO";
      records.push({
        id: `po-${po.id}`,
        sourceType: "PURCHASE_ORDER",
        reference: po.orderNumber,
        projectId: po.projectId,
        projectName: po.project?.projectName || "Project",
        projectCode: po.project?.projectCode || "",
        supplier: po.supplierName || po.supplier?.name || "Supplier TBD",
        item: itemSummary,
        quantity: totalQty,
        unit: poLines.length === 1 ? poLines[0].unit : "Items",
        unitPrice: poLines.length === 1 ? poLines[0].unitRateETB : Math.round((subtotal / totalQty) * 100) / 100,
        subtotalETB: subtotal,
        vatAmountETB: Number(po.vatAmountETB || 0),
        totalAmount: Number(po.totalETB || 0),
        linkedRequest: po.materialRequest?.requestNumber || null,
        poLines,
        purchaseDate: po.issuedAt || po.createdAt,
        paymentStatus: po.status,
      });
    });

    deliveries.forEach((del) => {
      const qty = Number(del.receivedQuantity || del.orderedQuantity || 0);
      const matNameLower = (del.materialName || del.material?.name || "").toLowerCase();
      let unitP = 0;
      if (del.purchaseOrderId) {
        const linkedPo = poById.get(del.purchaseOrderId);
        const poLine = linkedPo?.lines?.find(
          (l) => (l.itemName || "").toLowerCase() === matNameLower
        ) || linkedPo?.lines?.[0];
        if (poLine?.unitRateETB) unitP = Number(poLine.unitRateETB);
      }
      if (!unitP && del.material?.unitPrice) {
        unitP = Number(del.material.unitPrice);
      }
      if (!unitP && del.materialRequestId) {
        const reqMatch = materialRequests.find((r) => r.id === del.materialRequestId);
        const itemMatch = reqMatch?.items?.find(
          (it) =>
            it.materialId === del.materialId ||
            (it.itemName || "").toLowerCase() === matNameLower
        );
        if (itemMatch?.estimatedUnitCost) unitP = Number(itemMatch.estimatedUnitCost);
      }
      records.push({
        id: `del-${del.id}`,
        sourceType: "MATERIAL_DELIVERY",
        reference: del.deliveryNumber,
        projectId: del.projectId,
        projectName: del.project?.projectName || "Project",
        projectCode: del.project?.projectCode || "",
        supplier: del.supplierName || "Supplier",
        item: del.materialName || del.material?.name || "Material",
        quantity: qty,
        unit: del.unit || del.material?.unit || "Unit",
        unitPrice: unitP,
        totalAmount: Math.round(qty * unitP * 100) / 100,
        purchaseDate: del.actualDeliveryDate || del.expectedDeliveryDate || del.createdAt,
        paymentStatus: del.deliveryStatus === "DELIVERED" ? "APPROVED" : "PENDING",
      });
    });

    (stockIssuances || []).forEach((mov) => {
      const qty = Number(mov.quantity || 0);
      const unitP = Number(mov.unitPrice || 0) > 0 ? Number(mov.unitPrice) : Number(mov.material?.unitPrice || 0);
      const totalAmt = Number(mov.totalCost || 0) > 0 ? Number(mov.totalCost) : Math.round(qty * unitP * 100) / 100;
      records.push({
        id: `siv-${mov.id}`,
        sourceType: "STOCK_ISSUANCE",
        reference: mov.sivNumber || mov.reference || mov.id.slice(0, 8),
        projectId: mov.projectId,
        projectName: mov.project?.projectName || "Project",
        projectCode: mov.project?.projectCode || "",
        supplier: "Warehouse Stock (SIV)",
        item: mov.material?.name || "Material",
        quantity: qty,
        unit: mov.material?.unit || "Unit",
        unitPrice: unitP,
        totalAmount: totalAmt,
        purchaseDate: mov.createdAt,
        paymentStatus: "APPROVED",
      });
    });

    materialExpenses.forEach((exp) => {
      records.push({
        id: `exp-${exp.id}`,
        sourceType: "MATERIAL_EXPENSE",
        reference: exp.referenceNumber || exp.invoiceNumber || exp.id.slice(0, 8),
        projectId: exp.projectId,
        projectName: exp.project?.projectName || "Project",
        projectCode: exp.project?.projectCode || "",
        supplier: exp.vendor || exp.payee || "Material Vendor",
        item: exp.description || "Material Purchase",
        quantity: 1,
        unit: "Lot",
        unitPrice: Number(exp.amount || 0),
        totalAmount: Number(exp.amount || 0),
        purchaseDate: exp.expenseDate,
        paymentStatus: exp.paymentStatus === "PAID" ? "PAID" : exp.approvalStatus === "APPROVED" ? "APPROVED" : "PENDING",
      });
    });

    materialRequests.forEach((req) => {
      const qty = req.items?.reduce((s, it) => s + Number(it.approvedQuantity ?? it.quantity ?? 0), 0) || 1;
      const totalEst = Number(req.totalEstimatedCost || 0);
      records.push({
        id: `req-${req.id}`,
        sourceType: "MATERIAL_REQUEST",
        reference: req.requestNumber,
        projectId: req.projectId,
        projectName: req.project?.projectName || "Project",
        projectCode: req.project?.projectCode || "",
        supplier: "Requisition",
        item: req.requestedMaterials || "Material Request",
        quantity: qty,
        unit: "Items",
        unitPrice: qty > 0 ? Math.round((totalEst / qty) * 100) / 100 : totalEst,
        totalAmount: totalEst,
        purchaseDate: req.createdAt,
        paymentStatus: req.status,
      });
    });

    let filtered = records;
    if (paymentStatus && paymentStatus !== "all") {
      filtered = filtered.filter((r) => (r.paymentStatus || "").toUpperCase() === paymentStatus.toUpperCase());
    }
    if (startDate) {
      const s = new Date(startDate);
      filtered = filtered.filter((r) => new Date(r.purchaseDate) >= s);
    }
    if (endDate) {
      const e = new Date(endDate);
      e.setUTCHours(23, 59, 59, 999);
      filtered = filtered.filter((r) => new Date(r.purchaseDate) <= e);
    }
    if (search && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        (r) =>
          (r.reference || "").toLowerCase().includes(q) ||
          (r.supplier || "").toLowerCase().includes(q) ||
          (r.projectName || "").toLowerCase().includes(q) ||
          (r.item || "").toLowerCase().includes(q)
      );
    }

    filtered.sort((a, b) => new Date(b.purchaseDate) - new Date(a.purchaseDate));

    const totalMaterialPurchases = materialExpenses
      .filter((e) => !e.invoiceId && ["APPROVED", "POSTED"].includes(e.approvalStatus))
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const recognizedInvoices = invoices
      .filter((i) => ["PAID", "APPROVED"].includes((i.status || "").toUpperCase()))
      .reduce((s, i) => s + Number(i.paidAmount || i.totalAmount || 0), 0);
    const pendingProcurementCosts = invoices
      .filter((i) => ["PENDING", "PENDING_APPROVAL"].includes((i.status || "").toUpperCase()))
      .reduce((s, i) => s + Number(i.balanceDue ?? i.totalAmount ?? 0), 0);
    const approvedProcurementCosts = materialExpenses
      .filter((e) => ["APPROVED", "POSTED"].includes(e.approvalStatus))
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const poCommittedCosts = (materialOrders || [])
      .filter((po) => ["ISSUED", "PARTIALLY_DELIVERED", "DELIVERED", "CLOSED"].includes(po.status))
      .reduce((s, po) => s + Number(po.totalETB || 0), 0);
    const stockIssuedCosts = (stockIssuances || []).reduce((s, mov) => {
      const qty = Number(mov.quantity || 0);
      const unitP = Number(mov.unitPrice || 0) > 0 ? Number(mov.unitPrice) : Number(mov.material?.unitPrice || 0);
      const totalAmt = Number(mov.totalCost || 0) > 0 ? Number(mov.totalCost) : qty * unitP;
      return s + totalAmt;
    }, 0);

    return {
      summary: {
        totalProcurementCosts: Math.round((totalMaterialPurchases + recognizedInvoices) * 100) / 100,
        totalMaterialPurchases: Math.round(totalMaterialPurchases * 100) / 100,
        pendingProcurementCosts: Math.round(pendingProcurementCosts * 100) / 100,
        approvedProcurementCosts: Math.round(approvedProcurementCosts * 100) / 100,
        poCommittedCosts: Math.round(poCommittedCosts * 100) / 100,
        stockIssuedCosts: Math.round(stockIssuedCosts * 100) / 100,
      },
      records: filtered,
      projects,
    };
  },

  /**
   * Equipment & Other Costs Management
   */
  async getEquipmentOtherCosts(filters = {}, userContext = {}) {
    const {
      projectId,
      siteFilter = "all",
      equipmentCategory = "all",
      ownership = "all",
      financialStatus = "all",
      otherCategory = "all",
      verificationStatus = "all",
      paymentStatus = "all",
      startDate,
      endDate,
      search,
    } = filters;

    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, location: true },
      orderBy: { projectName: "asc" },
    });
    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return {
        projects: [],
        sites: [],
        equipmentCategories: [],
        equipmentSummary: {
          totalEquipmentCost: 0,
          rentalEquipmentCost: 0,
          companyOwnedOperatingCost: 0,
          pendingEquipmentCost: 0,
          missingRateCount: 0,
        },
        equipmentRecords: [],
        pendingEquipmentExpenses: [],
        otherSummary: {
          totalOtherCosts: 0,
          fuelExpenses: 0,
          transportationExpenses: 0,
          maintenanceExpenses: 0,
          otherOperationalExpenses: 0,
          pendingOtherCosts: 0,
        },
        otherRecords: [],
        totalEquipmentAndOtherCosts: 0,
        summary: {
          totalEquipmentCosts: 0,
          rentalCosts: 0,
          maintenanceCosts: 0,
          otherExpenses: 0,
        },
        records: [],
        equipmentList: [],
      };
    }

    const equipExpenseCategories = [
      "EQUIPMENT",
      "EQUIPMENT_RENTAL",
      "EQUIPMENT_PURCHASE",
      "EQUIPMENT_REPAIRS",
      "EQUIPMENT_MAINTENANCE",
    ];

    const otherExpenseCategories = [
      "FUEL",
      "TRANSPORTATION",
      "EQUIPMENT_TRANSPORTATION",
      "MAINTENANCE",
      "REPAIRS",
      "COMMUNICATION",
      "ACCOMMODATION",
      "UTILITIES",
      "INSURANCE",
      "SITE_SECURITY",
      "OVERHEAD",
      "SUBCONTRACTOR",
      "OTHER",
    ];

    const expenseDateWhere = {};
    if (startDate) expenseDateWhere.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      expenseDateWhere.lte = end;
    }

    const usageDateWhere = {};
    if (startDate) usageDateWhere.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      usageDateWhere.lte = end;
    }

    const [gmEqOverview, equipHourlyRates, usageLogs, equipExpenses, otherExpenses] = await Promise.all([
      dashboardService.getEquipmentOverview(),
      prisma.equipment.findMany({
        where: { projectId: { in: projectIds } },
        select: { id: true, hourlyRate: true },
      }),
      prisma.equipmentUsageLog.findMany({
        where: {
          projectId: { in: projectIds },
          ...(startDate || endDate ? { activityDate: usageDateWhere } : {}),
        },
        include: {
          project: { select: { id: true, projectName: true, location: true } },
          loggedBy: { select: { fullName: true } },
        },
        orderBy: { activityDate: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: { in: equipExpenseCategories },
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
          ...(startDate || endDate ? { expenseDate: expenseDateWhere } : {}),
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: { in: otherExpenseCategories },
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
          ...(startDate || endDate ? { expenseDate: expenseDateWhere } : {}),
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const hourlyRateMap = new Map(equipHourlyRates.map((e) => [e.id, Number(e.hourlyRate || 0)]));
    const projectIdSet = new Set(projectIds);
    const scopedGmEquipment = (gmEqOverview.equipment || []).filter(
      (eq) => eq.projectId && projectIdSet.has(eq.projectId)
    );

    const logsByEqId = new Map();
    usageLogs.forEach((l) => {
      if (!logsByEqId.has(l.equipmentId)) logsByEqId.set(l.equipmentId, []);
      logsByEqId.get(l.equipmentId).push(l);
    });

    const linkedEquipExpenseIds = new Set();
    let rentalEquipmentCost = 0;
    let companyOwnedOperatingCost = 0;
    let missingRateCount = 0;

    let equipmentRecords = scopedGmEquipment.map((eq) => {
      const eqLogs = logsByEqId.get(eq.id) || [];
      const usageHours = eqLogs.reduce((s, l) => s + Number(l.operatingHours || 0), 0);
      const usageDays = Math.round((usageHours / 8) * 100) / 100;
      const hourlyRate = hourlyRateMap.get(eq.id) || 0;
      const dailyRate = Number(eq.dailyRateETB || 0);

      let pricingMethod = "UNPRICED";
      let applicableRate = null;
      let rateUnit = "day";
      let usageCost = 0;
      let priceMissing = false;

      if (hourlyRate > 0) {
        pricingMethod = "HOURLY";
        applicableRate = hourlyRate;
        rateUnit = "hr";
        usageCost = Math.round(usageHours * hourlyRate * 100) / 100;
      } else if (dailyRate > 0) {
        pricingMethod = eq.ownership === "RENTED" ? "DAILY_RENTAL" : "INTERNAL_DAILY";
        applicableRate = dailyRate;
        rateUnit = "day";
        if (usageHours > 0) {
          usageCost = Math.round((usageHours / 8) * dailyRate * 100) / 100;
        } else if (eq.ownership === "RENTED" && Number(eq.rentalCostTotal || 0) > 0) {
          usageCost = Number(eq.rentalCostTotal || 0);
        }
      } else if (usageHours > 0) {
        priceMissing = true;
        missingRateCount += 1;
      }

      // Match direct ProjectExpense records linked to this equipment without double-counting
      const matchedExpenses = equipExpenses.filter(
        (ex) =>
          ex.sourceId === eq.id ||
          (eq.code && (ex.referenceNumber === eq.code || (ex.description || "").includes(eq.code)))
      );
      matchedExpenses.forEach((ex) => linkedEquipExpenseIds.add(ex.id));

      const verifiedDirect = matchedExpenses
        .filter((ex) => ["APPROVED", "POSTED"].includes(ex.approvalStatus) && ex.sourceType !== "EQUIPMENT_USAGE")
        .reduce((s, ex) => s + Number(ex.amount || 0), 0);

      const pendingDirect = matchedExpenses
        .filter((ex) => !["APPROVED", "POSTED"].includes(ex.approvalStatus))
        .reduce((s, ex) => s + Number(ex.amount || 0), 0);

      const totalCost = Math.round((usageCost + verifiedDirect) * 100) / 100;
      if (eq.ownership === "RENTED") rentalEquipmentCost += totalCost;
      else companyOwnedOperatingCost += totalCost;

      const financialStatus =
        pendingDirect > 0 && totalCost === 0
          ? "PENDING"
          : priceMissing
            ? "RATE_MISSING"
            : totalCost > 0
              ? "RECOGNIZED"
              : "NO_USAGE";

      const costPeriod =
        startDate || endDate
          ? `${startDate || "Start"} – ${endDate || "Now"}`
          : eq.rentalStartDate && eq.rentalEndDate
            ? `${new Date(eq.rentalStartDate).toLocaleDateString()} – ${new Date(eq.rentalEndDate).toLocaleDateString()}`
            : "Active Period";

      return {
        id: eq.id,
        code: eq.code,
        name: eq.name,
        model: eq.model,
        category: eq.category,
        ownership: eq.ownership,
        status: eq.status,
        condition: eq.condition,
        serialOrPlate: eq.serialOrPlate,
        agreementRef: eq.agreementRef,
        fuelRateType: eq.fuelRateType,
        projectId: eq.projectId,
        projectName: eq.projectName,
        siteName: eq.siteName,
        supplierName: eq.supplierName,
        operatorName: eq.operatorName,
        pricingMethod,
        usageHours: Math.round(usageHours * 100) / 100,
        usageDays,
        applicableRate,
        rateUnit,
        priceMissing,
        totalCost,
        pendingAmount: Math.round(pendingDirect * 100) / 100,
        costPeriod,
        financialStatus,
        rentalStartDate: eq.rentalStartDate,
        rentalEndDate: eq.rentalEndDate,
        usageLogs: eqLogs.length > 0 ? eqLogs : eq.usageLogs || [],
        maintenanceReports: eq.maintenanceReports || [],
        directExpenses: matchedExpenses,
        notes: eq.notes,
      };
    });

    // Unlinked direct equipment expenses (e.g., general equipment rental/purchase invoices)
    const unlinkedEquipExpenses = equipExpenses.filter((ex) => !linkedEquipExpenseIds.has(ex.id));
    let unlinkedVerifiedEquipCost = 0;
    let pendingEquipmentCost = 0;

    equipExpenses.forEach((ex) => {
      if (!["APPROVED", "POSTED"].includes(ex.approvalStatus)) {
        pendingEquipmentCost += Number(ex.amount || 0);
      }
    });

    unlinkedEquipExpenses.forEach((ex) => {
      if (["APPROVED", "POSTED"].includes(ex.approvalStatus)) {
        const amt = Number(ex.amount || 0);
        unlinkedVerifiedEquipCost += amt;
        if (ex.category === "EQUIPMENT_RENTAL") rentalEquipmentCost += amt;
        else companyOwnedOperatingCost += amt;
      }
    });

    // Apply Part A filters
    if (siteFilter && siteFilter !== "all") {
      equipmentRecords = equipmentRecords.filter((r) => r.siteName === siteFilter);
    }
    if (equipmentCategory && equipmentCategory !== "all") {
      equipmentRecords = equipmentRecords.filter((r) => r.category === equipmentCategory);
    }
    if (ownership && ownership !== "all") {
      equipmentRecords = equipmentRecords.filter((r) => r.ownership === ownership);
    }
    if (financialStatus && financialStatus !== "all") {
      equipmentRecords = equipmentRecords.filter((r) => r.financialStatus === financialStatus);
    }
    if (search && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      equipmentRecords = equipmentRecords.filter(
        (r) =>
          (r.code || "").toLowerCase().includes(q) ||
          (r.name || "").toLowerCase().includes(q) ||
          (r.model || "").toLowerCase().includes(q) ||
          (r.projectName || "").toLowerCase().includes(q) ||
          (r.supplierName || "").toLowerCase().includes(q) ||
          (r.operatorName || "").toLowerCase().includes(q)
      );
    }

    const totalEquipmentCost = Math.round((rentalEquipmentCost + companyOwnedOperatingCost) * 100) / 100;

    // Part B: Other Operational Cost Management
    let fuelExpenses = 0;
    let transportationExpenses = 0;
    let maintenanceExpenses = 0;
    let otherOperationalExpenses = 0;
    let pendingOtherCosts = 0;

    otherExpenses.forEach((e) => {
      const amt = Number(e.amount || 0);
      const isVerified = ["APPROVED", "POSTED"].includes(e.approvalStatus);
      if (!isVerified) {
        pendingOtherCosts += amt;
        return;
      }
      const cat = (e.category || "OTHER").toUpperCase();
      if (cat === "FUEL") fuelExpenses += amt;
      else if (cat === "TRANSPORTATION" || cat === "EQUIPMENT_TRANSPORTATION") transportationExpenses += amt;
      else if (cat === "MAINTENANCE" || cat === "REPAIRS") maintenanceExpenses += amt;
      else otherOperationalExpenses += amt;
    });

    const totalOtherCosts =
      Math.round((fuelExpenses + transportationExpenses + maintenanceExpenses + otherOperationalExpenses) * 100) / 100;

    let filteredOtherRecords = otherExpenses.map((e) => {
      const isVerified = ["APPROVED", "POSTED"].includes(e.approvalStatus);
      return {
        id: e.id,
        referenceNumber: e.referenceNumber || e.invoiceNumber || `OTH-${e.id.slice(0, 8).toUpperCase()}`,
        description: e.description,
        category: e.category || "OTHER",
        projectId: e.projectId,
        projectName: e.project?.projectName || "Project",
        projectCode: e.project?.projectCode || "",
        siteName: e.project?.location || "Main Site",
        quantity: null,
        unit: null,
        unitPrice: null,
        totalAmount: Number(e.amount || 0),
        expenseDate: e.expenseDate,
        verificationStatus: isVerified ? "VERIFIED" : "PENDING",
        approvalStatus: e.approvalStatus || "PENDING",
        paymentStatus: e.paymentStatus || "UNPAID",
        paymentMethod: e.paymentMethod || "BANK_TRANSFER",
        vendor: e.vendor || e.payee || null,
        receiptUrl: e.receiptUrl || null,
        notes: e.notes || null,
        recordedByName: e.recordedBy?.fullName || null,
      };
    });

    if (otherCategory && otherCategory !== "all") {
      filteredOtherRecords = filteredOtherRecords.filter((r) => r.category === otherCategory);
    }
    if (verificationStatus && verificationStatus !== "all") {
      filteredOtherRecords = filteredOtherRecords.filter((r) => r.verificationStatus === verificationStatus);
    }
    if (paymentStatus && paymentStatus !== "all") {
      filteredOtherRecords = filteredOtherRecords.filter((r) => r.paymentStatus === paymentStatus);
    }
    if (search && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      filteredOtherRecords = filteredOtherRecords.filter(
        (r) =>
          (r.referenceNumber || "").toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q) ||
          (r.category || "").toLowerCase().includes(q) ||
          (r.projectName || "").toLowerCase().includes(q) ||
          (r.vendor || "").toLowerCase().includes(q)
      );
    }

    const sites = Array.from(new Set(projects.map((p) => p.location).filter(Boolean))).sort();
    const equipmentCategories = Array.from(new Set(scopedGmEquipment.map((e) => e.category).filter(Boolean))).sort();

    return {
      projects,
      sites,
      equipmentCategories,
      equipmentSummary: {
        totalEquipmentCost,
        rentalEquipmentCost: Math.round(rentalEquipmentCost * 100) / 100,
        companyOwnedOperatingCost: Math.round(companyOwnedOperatingCost * 100) / 100,
        pendingEquipmentCost: Math.round(pendingEquipmentCost * 100) / 100,
        missingRateCount,
      },
      equipmentRecords,
      pendingEquipmentExpenses: equipExpenses.filter((ex) => !["APPROVED", "POSTED"].includes(ex.approvalStatus)),
      otherSummary: {
        totalOtherCosts,
        fuelExpenses: Math.round(fuelExpenses * 100) / 100,
        transportationExpenses: Math.round(transportationExpenses * 100) / 100,
        maintenanceExpenses: Math.round(maintenanceExpenses * 100) / 100,
        otherOperationalExpenses: Math.round(otherOperationalExpenses * 100) / 100,
        pendingOtherCosts: Math.round(pendingOtherCosts * 100) / 100,
      },
      otherRecords: filteredOtherRecords,
      totalEquipmentAndOtherCosts: Math.round((totalEquipmentCost + totalOtherCosts) * 100) / 100,
      // Backwards-compatible fields
      summary: {
        totalEquipmentCosts: totalEquipmentCost,
        rentalCosts: Math.round(rentalEquipmentCost * 100) / 100,
        maintenanceCosts: Math.round(maintenanceExpenses * 100) / 100,
        otherExpenses: totalOtherCosts,
      },
      records: filteredOtherRecords,
      equipmentList: scopedGmEquipment,
    };
  },

  async getEquipmentCostSummary(projectId, filters = {}, userContext = {}) {
    const data = await this.getEquipmentOtherCosts({ ...filters, projectId }, userContext);
    return data.equipmentSummary;
  },

  async getEquipmentCostDetails(projectId, filters = {}, userContext = {}) {
    const data = await this.getEquipmentOtherCosts({ ...filters, projectId }, userContext);
    return data.equipmentRecords;
  },

  async getEquipmentUsageCost(projectId, filters = {}, userContext = {}) {
    const data = await this.getEquipmentOtherCosts({ ...filters, projectId }, userContext);
    return data.equipmentRecords.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      usageHours: r.usageHours,
      usageDays: r.usageDays,
      applicableRate: r.applicableRate,
      rateUnit: r.rateUnit,
      totalCost: r.totalCost,
    }));
  },

  async getOtherCostSummary(projectId, filters = {}, userContext = {}) {
    const data = await this.getEquipmentOtherCosts({ ...filters, projectId }, userContext);
    return data.otherSummary;
  },

  async getOtherCostDetails(projectId, filters = {}, userContext = {}) {
    const data = await this.getEquipmentOtherCosts({ ...filters, projectId }, userContext);
    return data.otherRecords;
  },

  /**
   * Financial Analysis (Real DB aggregations without double counting)
   */
  async getFinancialAnalysis({ projectId, startDate, endDate, category } = {}, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, budget: true, status: true },
      orderBy: { createdAt: "desc" },
    });
    const projectIds = projects.map((p) => p.id);
    const totalBudget = projects.reduce((s, p) => s + Number(p.budget || 0), 0);

    const expWhere = {
      projectId: { in: projectIds },
      approvalStatus: { in: ["APPROVED", "POSTED"] },
    };
    if (category && category !== "all") expWhere.category = category;
    if (startDate || endDate) {
      expWhere.expenseDate = {};
      if (startDate) expWhere.expenseDate.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        expWhere.expenseDate.lte = end;
      }
    }

    const expenses = await prisma.projectExpense.findMany({
      where: expWhere,
      select: { id: true, projectId: true, category: true, amount: true, expenseDate: true },
    });

    let totalLabor = 0;
    let totalProcurement = 0;
    let totalEquipment = 0;
    let totalOther = 0;

    expenses.forEach((e) => {
      const cat = (e.category || "OTHER").toUpperCase();
      const amt = Number(e.amount || 0);
      if (cat === "LABOR") totalLabor += amt;
      else if (["MATERIALS", "MATERIAL", "PROCUREMENT"].includes(cat)) totalProcurement += amt;
      else if (["EQUIPMENT", "EQUIPMENT_RENTAL", "MAINTENANCE", "EQUIPMENT_MAINTENANCE", "TRANSPORTATION", "EQUIPMENT_TRANSPORTATION", "FUEL"].includes(cat)) {
        totalEquipment += amt;
      } else {
        totalOther += amt;
      }
    });

    const totalExpenses = totalLabor + totalProcurement + totalEquipment + totalOther;
    const remainingBudget = Math.max(0, totalBudget - totalExpenses);
    const overallUtilization = totalBudget > 0 ? Math.round((totalExpenses / totalBudget) * 10000) / 100 : 0;

    // Monthly trends (last 6 months)
    const monthlyTrends = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStart = new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1));
      const mEnd = new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999));
      const mExp = expenses.filter((e) => {
        const ed = new Date(e.expenseDate);
        return ed >= mStart && ed <= mEnd;
      });
      monthlyTrends.push({
        monthName: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        total: Math.round(mExp.reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100,
        labor: Math.round(mExp.filter((e) => (e.category || "").toUpperCase() === "LABOR").reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100,
        procurement: Math.round(mExp.filter((e) => ["MATERIALS", "MATERIAL", "PROCUREMENT"].includes((e.category || "").toUpperCase())).reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100,
        equipment: Math.round(mExp.filter((e) => ["EQUIPMENT", "EQUIPMENT_RENTAL", "MAINTENANCE", "EQUIPMENT_MAINTENANCE", "TRANSPORTATION", "EQUIPMENT_TRANSPORTATION", "FUEL"].includes((e.category || "").toUpperCase())).reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100,
      });
    }

    const projectPerformance = projects.map((p) => {
      const pExp = expenses.filter((e) => e.projectId === p.id);
      let laborCosts = 0;
      let procurementCosts = 0;
      let equipmentCosts = 0;
      let otherCosts = 0;
      pExp.forEach((e) => {
        const cat = (e.category || "OTHER").toUpperCase();
        const amt = Number(e.amount || 0);
        if (cat === "LABOR") laborCosts += amt;
        else if (["MATERIALS", "MATERIAL", "PROCUREMENT"].includes(cat)) procurementCosts += amt;
        else if (["EQUIPMENT", "EQUIPMENT_RENTAL", "MAINTENANCE", "EQUIPMENT_MAINTENANCE", "TRANSPORTATION", "EQUIPMENT_TRANSPORTATION", "FUEL"].includes(cat)) {
          equipmentCosts += amt;
        } else {
          otherCosts += amt;
        }
      });
      const projTotal = laborCosts + procurementCosts + equipmentCosts + otherCosts;
      const alloc = Number(p.budget || 0);
      const rem = Math.max(0, alloc - projTotal);
      const util = alloc > 0 ? Math.round((projTotal / alloc) * 10000) / 100 : 0;
      const financialStatus = util > 100 ? "OVER_BUDGET" : util >= 85 ? "WARNING" : "HEALTHY";

      return {
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        allocatedBudget: alloc,
        laborCosts: Math.round(laborCosts * 100) / 100,
        procurementCosts: Math.round(procurementCosts * 100) / 100,
        equipmentCosts: Math.round(equipmentCosts * 100) / 100,
        otherCosts: Math.round(otherCosts * 100) / 100,
        totalExpenses: Math.round(projTotal * 100) / 100,
        remainingBudget: Math.round(rem * 100) / 100,
        utilization: util,
        financialStatus,
      };
    });

    return {
      summary: {
        totalBudget: Math.round(totalBudget * 100) / 100,
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        remainingBudget: Math.round(remainingBudget * 100) / 100,
        overallUtilization,
      },
      categoryComparison: {
        labor: Math.round(totalLabor * 100) / 100,
        procurement: Math.round(totalProcurement * 100) / 100,
        equipment: Math.round(totalEquipment * 100) / 100,
        other: Math.round(totalOther * 100) / 100,
      },
      monthlyTrends,
      projectPerformance,
    };
  },

  /**
   * Centralized Project Expenses – Material Cost Details
   * Aggregates confirmed MaterialConsumption (minus returns) with applicable unit prices
   * and direct Material ProjectExpense records without double-counting.
   */
  async _resolveScopedProjects(projectId, userContext = {}, preResolved = null) {
    if (preResolved) return preResolved;
    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };
    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, status: true },
      orderBy: { projectName: "asc" },
    });
    return { projects, projectIds: projects.map((p) => p.id) };
  },

  async getMaterialExpenseDetails(projectId, filters = {}, userContext = {}, preResolved = null) {
    const { projectIds } = await this._resolveScopedProjects(projectId, userContext, preResolved);
    if (projectIds.length === 0) {
      return { records: [], totalVerified: 0, pendingTotal: 0, missingPriceCount: 0 };
    }

    const [consumptions, materialRequests, directExpenses] = await Promise.all([
      prisma.materialConsumption.findMany({
        where: { projectId: { in: projectIds }, isConfirmed: true },
        include: {
          material: { select: { id: true, code: true, name: true, unit: true } },
          project: { select: { id: true, projectName: true, projectCode: true } },
        },
        orderBy: { consumptionDate: "desc" },
      }),
      prisma.materialRequest.findMany({
        where: { projectId: { in: projectIds }, status: { notIn: ["REJECTED", "CANCELLED"] } },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: { in: ["MATERIALS", "MATERIAL", "PROCUREMENT"] },
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    // Build applicable unit price lookup from approved/submitted GM/Site-Engineer material requests
    const priceByMaterialId = new Map();
    const priceByMaterialName = new Map();
    materialRequests.forEach((req) => {
      (req.items || []).forEach((it) => {
        const unitCost = Number(it.estimatedUnitCost || 0);
        if (unitCost > 0) {
          if (it.materialId && !priceByMaterialId.has(it.materialId)) {
            priceByMaterialId.set(it.materialId, unitCost);
          }
          const key = (it.itemName || "").trim().toLowerCase();
          if (key && !priceByMaterialName.has(key)) {
            priceByMaterialName.set(key, unitCost);
          }
        }
      });
    });

    const recordedConsumptionIds = new Set(
      directExpenses
        .filter((e) => e.sourceType === "MATERIAL_CONSUMPTION" && e.sourceId)
        .map((e) => e.sourceId)
    );

    const records = [];

    consumptions.forEach((c) => {
      if (recordedConsumptionIds.has(c.id)) return;
      const effectiveQty = Math.max(0, Number(c.quantity || 0) - Number(c.returnedQuantity || 0));
      if (effectiveQty <= 0) return;

      const matName = c.materialName || c.material?.name || "Material";
      const unitPrice =
        priceByMaterialId.get(c.materialId) ??
        priceByMaterialName.get(matName.trim().toLowerCase()) ??
        null;

      const totalAmount = unitPrice !== null ? Math.round(effectiveQty * unitPrice * 100) / 100 : null;

      records.push({
        id: `mc-${c.id}`,
        rawId: c.id,
        sourceType: "MATERIAL_CONSUMPTION",
        sourceLabel: "Material Consumption",
        categoryGroup: "MATERIAL",
        subCategory: "MATERIALS",
        projectId: c.projectId,
        projectName: c.project?.projectName || "Project",
        projectCode: c.project?.projectCode || "",
        expenseDate: c.consumptionDate,
        description: `${matName}${c.material?.code ? ` (${c.material.code})` : ""}${c.taskName ? ` — ${c.taskName}` : ""}`,
        materialCode: c.material?.code || null,
        materialName: matName,
        quantity: effectiveQty,
        returnedQuantity: Number(c.returnedQuantity || 0),
        unit: c.unit || c.material?.unit || "Unit",
        unitPrice,
        priceMissing: unitPrice === null,
        totalAmount,
        referenceNumber: c.material?.code || `MC-${c.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: c.isConfirmed ? "VERIFIED" : "PENDING",
        approvalStatus: c.isConfirmed ? "APPROVED" : "PENDING",
        paymentStatus: "RECORDED",
        receiptUrl: null,
        attachments: Array.isArray(c.attachments) ? c.attachments : [],
        notes: c.notes || c.purpose || null,
        recordedByName: c.recordedByName || null,
      });
    });

    directExpenses.forEach((e) => {
      const isVerified = ["APPROVED", "POSTED"].includes(e.approvalStatus);
      records.push({
        id: `pe-${e.id}`,
        rawId: e.id,
        sourceType: e.sourceType || "PROJECT_EXPENSE",
        sourceLabel: e.sourceType === "SUPPLIER_INVOICE" ? "Supplier Invoice" : "Material Expense",
        categoryGroup: "MATERIAL",
        subCategory: e.category || "MATERIALS",
        projectId: e.projectId,
        projectName: e.project?.projectName || "Project",
        projectCode: e.project?.projectCode || "",
        expenseDate: e.expenseDate,
        description: e.description,
        quantity: null,
        unit: null,
        unitPrice: null,
        priceMissing: false,
        totalAmount: Number(e.amount || 0),
        referenceNumber: e.referenceNumber || e.invoiceNumber || `EXP-${e.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: isVerified ? "VERIFIED" : "PENDING",
        approvalStatus: e.approvalStatus || "PENDING",
        paymentStatus: e.paymentStatus || "UNPAID",
        vendor: e.vendor || e.payee || null,
        receiptUrl: e.receiptUrl || null,
        attachments: e.receiptUrl ? [e.receiptUrl] : [],
        notes: e.notes || null,
        recordedByName: e.recordedBy?.fullName || null,
      });
    });

    const filtered = this._filterUnifiedExpenseRecords(records, filters);
    const totalVerified = filtered
      .filter((r) => r.verificationStatus === "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const pendingTotal = filtered
      .filter((r) => r.verificationStatus !== "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const missingPriceCount = filtered.filter((r) => r.priceMissing).length;

    return {
      records: filtered,
      totalVerified: Math.round(totalVerified * 100) / 100,
      pendingTotal: Math.round(pendingTotal * 100) / 100,
      missingPriceCount,
    };
  },

  /**
   * Centralized Project Expenses – Equipment Cost Details
   * Aggregates EquipmentUsageLog (hourly/daily), EquipmentMaintenance actualCost,
   * and Equipment ProjectExpense records without double-counting.
   */
  async getEquipmentExpenseDetails(projectId, filters = {}, userContext = {}, preResolved = null) {
    const { projectIds } = await this._resolveScopedProjects(projectId, userContext, preResolved);
    if (projectIds.length === 0) {
      return { records: [], totalVerified: 0, pendingTotal: 0, missingPriceCount: 0 };
    }

    const equipCategories = [
      "EQUIPMENT",
      "EQUIPMENT_RENTAL",
      "EQUIPMENT_PURCHASE",
      "EQUIPMENT_REPAIRS",
      "EQUIPMENT_MAINTENANCE",
    ];

    const [usageLogs, maintenanceLogs, directExpenses] = await Promise.all([
      prisma.equipmentUsageLog.findMany({
        where: { projectId: { in: projectIds } },
        include: {
          equipment: {
            select: {
              id: true,
              code: true,
              name: true,
              category: true,
              ownership: true,
              rentalRateDailyETB: true,
              internalCostPerDayETB: true,
              hourlyRate: true,
              agreementRef: true,
            },
          },
          project: { select: { id: true, projectName: true, projectCode: true } },
          loggedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { activityDate: "desc" },
      }),
      prisma.equipmentMaintenance.findMany({
        where: { projectId: { in: projectIds }, actualCost: { gt: 0 } },
        include: {
          equipment: { select: { id: true, code: true, name: true, category: true } },
          project: { select: { id: true, projectName: true, projectCode: true } },
          reportedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { reportDate: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: { in: equipCategories },
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const recordedSourceKeys = new Set(
      directExpenses
        .filter((e) => e.sourceType && e.sourceId)
        .map((e) => `${e.sourceType}:${e.sourceId}`)
    );

    const records = [];

    usageLogs.forEach((log) => {
      if (recordedSourceKeys.has(`EQUIPMENT_USAGE:${log.id}`)) return;
      const eq = log.equipment;
      const hours = Number(log.operatingHours || 0);
      const hourlyRate = Number(eq?.hourlyRate || 0);
      const dailyRate =
        eq?.ownership === "RENTED"
          ? Number(eq?.rentalRateDailyETB || 0)
          : Number(eq?.internalCostPerDayETB || 0);

      let pricingMethod = "UNPRICED";
      let qty = hours > 0 ? hours : 1;
      let unit = "hr";
      let unitPrice = null;
      let totalAmount = null;

      if (hourlyRate > 0) {
        pricingMethod = "HOURLY_RENTAL";
        qty = hours;
        unit = "hr";
        unitPrice = hourlyRate;
        totalAmount = Math.round(hours * hourlyRate * 100) / 100;
      } else if (dailyRate > 0) {
        pricingMethod = "DAILY_RENTAL";
        qty = hours > 0 ? Math.round((hours / 8) * 100) / 100 : 1;
        unit = "day";
        unitPrice = dailyRate;
        totalAmount = Math.round(qty * dailyRate * 100) / 100;
      }

      if (qty <= 0 && totalAmount === 0) return;

      records.push({
        id: `eq-log-${log.id}`,
        rawId: log.id,
        sourceType: "EQUIPMENT_USAGE",
        sourceLabel: `Equipment Usage (${pricingMethod.replace(/_/g, " ")})`,
        categoryGroup: "EQUIPMENT",
        subCategory: pricingMethod,
        equipmentType: eq?.category || null,
        pricingMethod,
        projectId: log.projectId,
        projectName: log.project?.projectName || "Project",
        projectCode: log.project?.projectCode || "",
        expenseDate: log.activityDate,
        description: `${eq?.name || "Equipment"}${eq?.code ? ` (${eq.code})` : ""}${log.activityName ? ` — ${log.activityName}` : ""}`,
        quantity: qty,
        unit,
        unitPrice,
        priceMissing: unitPrice === null,
        totalAmount,
        referenceNumber: eq?.agreementRef || eq?.code || `EQ-${log.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: "VERIFIED",
        approvalStatus: "APPROVED",
        paymentStatus: "RECORDED",
        receiptUrl: null,
        attachments: [],
        notes: log.remarks || null,
        recordedByName: log.loggedBy?.fullName || log.operatorName || null,
      });
    });

    maintenanceLogs.forEach((m) => {
      if (recordedSourceKeys.has(`EQUIPMENT_MAINTENANCE:${m.id}`)) return;
      const amt = Number(m.actualCost || 0);
      if (amt <= 0) return;
      records.push({
        id: `eq-maint-${m.id}`,
        rawId: m.id,
        sourceType: "EQUIPMENT_MAINTENANCE",
        sourceLabel: "Equipment Maintenance",
        categoryGroup: "EQUIPMENT",
        subCategory: "EQUIPMENT_REPAIRS",
        equipmentType: m.equipment?.category || null,
        pricingMethod: "FIXED_CHARGE",
        projectId: m.projectId,
        projectName: m.project?.projectName || "Project",
        projectCode: m.project?.projectCode || "",
        expenseDate: m.repairDate || m.reportDate,
        description: `${m.equipment?.name || "Equipment"} Maintenance — ${m.description}`,
        quantity: null,
        unit: null,
        unitPrice: null,
        priceMissing: false,
        totalAmount: amt,
        referenceNumber: m.maintenanceNumber,
        verificationStatus: ["COMPLETED", "VERIFIED", "CLOSED"].includes((m.status || "").toUpperCase()) ? "VERIFIED" : "PENDING",
        approvalStatus: ["COMPLETED", "VERIFIED", "CLOSED"].includes((m.status || "").toUpperCase()) ? "APPROVED" : "PENDING",
        paymentStatus: "RECORDED",
        receiptUrl: null,
        attachments: [],
        notes: m.notes || m.actionTaken || null,
        recordedByName: m.reportedBy?.fullName || m.repairedBy || null,
      });
    });

    directExpenses.forEach((e) => {
      const isVerified = ["APPROVED", "POSTED"].includes(e.approvalStatus);
      records.push({
        id: `pe-${e.id}`,
        rawId: e.id,
        sourceType: e.sourceType || "PROJECT_EXPENSE",
        sourceLabel: e.category === "EQUIPMENT_RENTAL" ? "Contractual Equipment Rental" : "Equipment Expense",
        categoryGroup: "EQUIPMENT",
        subCategory: e.category,
        pricingMethod: e.category === "EQUIPMENT_RENTAL" ? "CONTRACTUAL_RENTAL" : "FIXED_CHARGE",
        projectId: e.projectId,
        projectName: e.project?.projectName || "Project",
        projectCode: e.project?.projectCode || "",
        expenseDate: e.expenseDate,
        description: e.description,
        quantity: null,
        unit: null,
        unitPrice: null,
        priceMissing: false,
        totalAmount: Number(e.amount || 0),
        referenceNumber: e.referenceNumber || e.invoiceNumber || `EXP-${e.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: isVerified ? "VERIFIED" : "PENDING",
        approvalStatus: e.approvalStatus || "PENDING",
        paymentStatus: e.paymentStatus || "UNPAID",
        vendor: e.vendor || e.payee || null,
        receiptUrl: e.receiptUrl || null,
        attachments: e.receiptUrl ? [e.receiptUrl] : [],
        notes: e.notes || null,
        recordedByName: e.recordedBy?.fullName || null,
      });
    });

    const filtered = this._filterUnifiedExpenseRecords(records, filters);
    const totalVerified = filtered
      .filter((r) => r.verificationStatus === "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const pendingTotal = filtered
      .filter((r) => r.verificationStatus !== "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const missingPriceCount = filtered.filter((r) => r.priceMissing).length;

    return {
      records: filtered,
      totalVerified: Math.round(totalVerified * 100) / 100,
      pendingTotal: Math.round(pendingTotal * 100) / 100,
      missingPriceCount,
    };
  },

  /**
   * Centralized Project Expenses – Labor Cost Details
   * Reuses Accountant Labor Payments & ProjectExpense (LABOR) without double-counting.
   */
  async getLaborExpenseDetails(projectId, filters = {}, userContext = {}, preResolved = null) {
    const { projectIds } = await this._resolveScopedProjects(projectId, userContext, preResolved);
    if (projectIds.length === 0) {
      return { records: [], totalVerified: 0, pendingTotal: 0 };
    }

    const [laborExpenses, laborPaymentsRes] = await Promise.all([
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: "LABOR",
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
      pool
        .query(
          `SELECT lp.*, p."projectName", p."projectCode", u."fullName" AS "recordedByName"
           FROM "labor_payments" lp
           JOIN "projects" p ON lp."projectId" = p."id"
           LEFT JOIN "users" u ON lp."createdById" = u."id"
           WHERE lp."projectId" = ANY($1) AND lp."status" != 'CANCELLED'
           ORDER BY lp."paymentDate" DESC, lp."createdAt" DESC`,
          [projectIds]
        )
        .catch(() => ({ rows: [] })),
    ]);

    const lpByExpenseId = new Map();
    const lpById = new Map();
    (laborPaymentsRes.rows || []).forEach((lp) => {
      if (lp.projectExpenseId) lpByExpenseId.set(lp.projectExpenseId, lp);
      lpById.set(lp.id, lp);
    });

    const consumedLaborPaymentIds = new Set();
    const records = [];

    laborExpenses.forEach((e) => {
      const matchedLp = lpByExpenseId.get(e.id) || (e.sourceId ? lpById.get(e.sourceId) : null);
      if (matchedLp) consumedLaborPaymentIds.add(matchedLp.id);

      const isVerified = ["APPROVED", "POSTED"].includes(e.approvalStatus);
      records.push({
        id: `pe-${e.id}`,
        rawId: e.id,
        sourceType: e.sourceType || "LABOR_PAYMENT",
        sourceLabel: matchedLp ? `Labor Payroll (${matchedLp.workerType || "ALL"})` : "Labor Expense",
        categoryGroup: "LABOR",
        subCategory: matchedLp?.workerType || "LABOR",
        projectId: e.projectId,
        projectName: e.project?.projectName || "Project",
        projectCode: e.project?.projectCode || "",
        expenseDate: e.expenseDate,
        description: e.description,
        quantity: null,
        unit: null,
        unitPrice: null,
        priceMissing: false,
        totalAmount: Number(e.amount || 0),
        grossLaborCost: e.grossLaborCost !== null ? Number(e.grossLaborCost) : matchedLp ? Number(matchedLp.grossAmount || 0) : null,
        employeeDeductions: e.employeeDeductions !== null ? Number(e.employeeDeductions) : matchedLp ? Number(matchedLp.totalDeductions || 0) : null,
        employerContributions: e.employerContributions !== null ? Number(e.employerContributions) : null,
        netCashPaid: e.netCashPaid !== null ? Number(e.netCashPaid) : matchedLp ? Number(matchedLp.netPayable || 0) : null,
        referenceNumber: e.referenceNumber || matchedLp?.paymentNumber || `LAB-${e.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: isVerified ? "VERIFIED" : "PENDING",
        approvalStatus: e.approvalStatus || "PENDING",
        paymentStatus: e.paymentStatus || matchedLp?.status || "UNPAID",
        receiptUrl: e.receiptUrl || null,
        attachments: e.receiptUrl ? [e.receiptUrl] : [],
        notes: e.notes || null,
        recordedByName: e.recordedBy?.fullName || matchedLp?.recordedByName || null,
      });
    });

    (laborPaymentsRes.rows || []).forEach((lp) => {
      if (consumedLaborPaymentIds.has(lp.id)) return;
      const isVerified = lp.status === "PAID";
      records.push({
        id: `lp-${lp.id}`,
        rawId: lp.id,
        sourceType: "LABOR_PAYMENT",
        sourceLabel: `Labor Payroll (${lp.workerType || "ALL"})`,
        categoryGroup: "LABOR",
        subCategory: lp.workerType || "LABOR",
        projectId: lp.projectId,
        projectName: lp.projectName || "Project",
        projectCode: lp.projectCode || "",
        expenseDate: lp.paymentDate || lp.createdAt,
        description: `Labor payment ${lp.paymentNumber || ""} (${lp.workerType || "Workers"})`.trim(),
        quantity: null,
        unit: null,
        unitPrice: null,
        priceMissing: false,
        totalAmount: Number(lp.netPayable || lp.grossAmount || 0),
        grossLaborCost: Number(lp.grossAmount || 0),
        employeeDeductions: Number(lp.totalDeductions || 0),
        employerContributions: null,
        netCashPaid: Number(lp.netPayable || 0),
        referenceNumber: lp.referenceNumber || lp.paymentNumber || `LP-${lp.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: isVerified ? "VERIFIED" : "PENDING",
        approvalStatus: isVerified ? "APPROVED" : "PENDING",
        paymentStatus: lp.status || "PENDING",
        receiptUrl: null,
        attachments: [],
        notes: lp.notes || null,
        recordedByName: lp.recordedByName || null,
      });
    });

    const filtered = this._filterUnifiedExpenseRecords(records, filters);
    const totalVerified = filtered
      .filter((r) => r.verificationStatus === "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const pendingTotal = filtered
      .filter((r) => r.verificationStatus !== "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);

    return {
      records: filtered,
      totalVerified: Math.round(totalVerified * 100) / 100,
      pendingTotal: Math.round(pendingTotal * 100) / 100,
    };
  },

  /**
   * Centralized Project Expenses – Other Costs Details
   * Covers Fuel, Transportation, Maintenance, Communication, Accommodation, Utilities, Insurance, Site Security, and Other operational expenses.
   */
  async getOtherExpenseDetails(projectId, filters = {}, userContext = {}, preResolved = null) {
    const { projectIds } = await this._resolveScopedProjects(projectId, userContext, preResolved);
    if (projectIds.length === 0) {
      return { records: [], totalVerified: 0, pendingTotal: 0 };
    }

    const excludedCategories = [
      "MATERIALS",
      "MATERIAL",
      "PROCUREMENT",
      "EQUIPMENT",
      "EQUIPMENT_RENTAL",
      "EQUIPMENT_PURCHASE",
      "EQUIPMENT_REPAIRS",
      "EQUIPMENT_MAINTENANCE",
      "LABOR",
    ];

    const otherExpenses = await prisma.projectExpense.findMany({
      where: {
        projectId: { in: projectIds },
        category: { notIn: excludedCategories },
        approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        recordedBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    });

    const records = otherExpenses.map((e) => {
      const isVerified = ["APPROVED", "POSTED"].includes(e.approvalStatus);
      return {
        id: `pe-${e.id}`,
        rawId: e.id,
        sourceType: e.sourceType || "PROJECT_EXPENSE",
        sourceLabel: (e.category || "OTHER").replace(/_/g, " "),
        categoryGroup: "OTHER",
        subCategory: e.category || "OTHER",
        projectId: e.projectId,
        projectName: e.project?.projectName || "Project",
        projectCode: e.project?.projectCode || "",
        expenseDate: e.expenseDate,
        description: e.description,
        quantity: null,
        unit: null,
        unitPrice: null,
        priceMissing: false,
        totalAmount: Number(e.amount || 0),
        referenceNumber: e.referenceNumber || e.invoiceNumber || `OTH-${e.id.slice(0, 8).toUpperCase()}`,
        verificationStatus: isVerified ? "VERIFIED" : "PENDING",
        approvalStatus: e.approvalStatus || "PENDING",
        paymentStatus: e.paymentStatus || "UNPAID",
        vendor: e.vendor || e.payee || null,
        receiptUrl: e.receiptUrl || null,
        attachments: e.receiptUrl ? [e.receiptUrl] : [],
        notes: e.notes || null,
        recordedByName: e.recordedBy?.fullName || null,
      };
    });

    const filtered = this._filterUnifiedExpenseRecords(records, filters);
    const totalVerified = filtered
      .filter((r) => r.verificationStatus === "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);
    const pendingTotal = filtered
      .filter((r) => r.verificationStatus !== "VERIFIED" && r.totalAmount !== null)
      .reduce((s, r) => s + Number(r.totalAmount || 0), 0);

    return {
      records: filtered,
      totalVerified: Math.round(totalVerified * 100) / 100,
      pendingTotal: Math.round(pendingTotal * 100) / 100,
    };
  },

  _filterUnifiedExpenseRecords(records, { startDate, endDate, search, verificationStatus, subCategory } = {}) {
    let list = records;
    if (startDate) {
      const start = new Date(startDate);
      list = list.filter((r) => new Date(r.expenseDate) >= start);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      list = list.filter((r) => new Date(r.expenseDate) <= end);
    }
    if (verificationStatus && verificationStatus !== "all") {
      list = list.filter((r) => r.verificationStatus === verificationStatus.toUpperCase());
    }
    if (subCategory && subCategory !== "all") {
      list = list.filter((r) => (r.subCategory || "").toUpperCase() === subCategory.toUpperCase());
    }
    if (search && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          (r.description || "").toLowerCase().includes(q) ||
          (r.referenceNumber || "").toLowerCase().includes(q) ||
          (r.projectName || "").toLowerCase().includes(q) ||
          (r.sourceLabel || "").toLowerCase().includes(q) ||
          (r.vendor || "").toLowerCase().includes(q)
      );
    }
    return list;
  },

  async getProjectExpenseSummary(projectId, filters = {}, userContext = {}) {
    const [material, equipment, labor, other] = await Promise.all([
      this.getMaterialExpenseDetails(projectId, filters, userContext),
      this.getEquipmentExpenseDetails(projectId, filters, userContext),
      this.getLaborExpenseDetails(projectId, filters, userContext),
      this.getOtherExpenseDetails(projectId, filters, userContext),
    ]);

    const materialCost = material.totalVerified;
    const equipmentCost = equipment.totalVerified;
    const laborCost = labor.totalVerified;
    const otherCosts = other.totalVerified;
    const totalProjectExpenses =
      Math.round((materialCost + equipmentCost + laborCost + otherCosts) * 100) / 100;

    return {
      materialCost,
      equipmentCost,
      laborCost,
      otherCosts,
      totalProjectExpenses,
      pendingTotal:
        Math.round(
          (material.pendingTotal + equipment.pendingTotal + labor.pendingTotal + other.pendingTotal) * 100
        ) / 100,
      missingPriceCount: (material.missingPriceCount || 0) + (equipment.missingPriceCount || 0),
    };
  },

  async getAllProjectExpenses(projectId, filters = {}, userContext = {}) {
    const {
      category = "all",
      verificationStatus = "all",
      subCategory = "all",
      startDate,
      endDate,
      search,
      sortBy = "date",
      sortDir = "desc",
      page = 1,
      limit = 15,
    } = filters;

    const resolved = await this._resolveScopedProjects(projectId, userContext);
    const { projects } = resolved;

    const baseFilters = { startDate, endDate, search, verificationStatus: "all" };
    const [material, equipment, labor, other] = await Promise.all([
      this.getMaterialExpenseDetails(projectId, baseFilters, userContext, resolved),
      this.getEquipmentExpenseDetails(projectId, baseFilters, userContext, resolved),
      this.getLaborExpenseDetails(projectId, baseFilters, userContext, resolved),
      this.getOtherExpenseDetails(projectId, baseFilters, userContext, resolved),
    ]);

    const materialCost = material.totalVerified;
    const equipmentCost = equipment.totalVerified;
    const laborCost = labor.totalVerified;
    const otherCosts = other.totalVerified;
    const totalProjectExpenses =
      Math.round((materialCost + equipmentCost + laborCost + otherCosts) * 100) / 100;

    let combined = [
      ...material.records,
      ...equipment.records,
      ...labor.records,
      ...other.records,
    ];

    if (category && category !== "all") {
      combined = combined.filter((r) => r.categoryGroup === category.toUpperCase());
    }
    if (verificationStatus && verificationStatus !== "all") {
      combined = combined.filter((r) => r.verificationStatus === verificationStatus.toUpperCase());
    }
    if (subCategory && subCategory !== "all") {
      combined = combined.filter((r) => (r.subCategory || "").toUpperCase() === subCategory.toUpperCase());
    }

    const dir = sortDir === "asc" ? 1 : -1;
    combined.sort((a, b) => {
      if (sortBy === "amount") {
        return (Number(a.totalAmount || 0) - Number(b.totalAmount || 0)) * dir;
      }
      return (new Date(a.expenseDate).getTime() - new Date(b.expenseDate).getTime()) * dir;
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 15));
    const total = combined.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const safePage = Math.min(pageNum, totalPages);
    const records = combined.slice((safePage - 1) * limitNum, safePage * limitNum);

    return {
      projects,
      summary: {
        materialCost,
        equipmentCost,
        laborCost,
        otherCosts,
        totalProjectExpenses,
        pendingTotal:
          Math.round(
            (material.pendingTotal + equipment.pendingTotal + labor.pendingTotal + other.pendingTotal) * 100
          ) / 100,
        missingPriceCount: (material.missingPriceCount || 0) + (equipment.missingPriceCount || 0),
        currency: "ETB",
      },
      records,
      pagination: {
        page: safePage,
        limit: limitNum,
        total,
        totalPages,
      },
    };
  },

  /**
   * Accountant Material Cost Management & Financial Analysis
   * Integrates General Manager Inventory & Procurement data with Accountant budgets/expenses.
   * Preserves historical unit prices, prevents double-counting, and enforces project scoping.
   */
  async getMaterialCostAnalysis(projectId, filters = {}, userContext = {}) {
    const {
      siteFilter = "all",
      categoryFilter = "all",
      supplierFilter = "all",
      startDate,
      endDate,
      search,
    } = filters;

    const scope = await this.resolveAuthorizedProjectScope(userContext, projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, location: true, budget: true, currency: true },
      orderBy: { projectName: "asc" },
    });
    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return {
        projects: [],
        sites: [],
        categories: [],
        suppliers: [],
        summary: {
          totalMaterialCost: 0,
          materialPurchases: 0,
          materialConsumption: 0,
          pendingMaterialCost: 0,
          missingPriceCount: 0,
          currency: "ETB",
        },
        budgetComparison: {
          allocatedMaterialBudget: 0,
          materialConsumptionCost: 0,
          remainingMaterialBudget: 0,
          budgetUtilization: 0,
        },
        allMaterials: [],
        purchases: [],
        consumptions: [],
        pendingRecords: [],
      };
    }

    const [
      materials,
      materialCategories,
      deliveries,
      consumptions,
      adjustments,
      materialRequests,
      invoices,
      materialExpenses,
      materialBudgets,
    ] = await Promise.all([
      prisma.material.findMany({
        where: { isActive: true },
        include: { category: { select: { id: true, name: true } } },
        orderBy: { code: "asc" },
      }),
      prisma.materialCategory.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.materialDelivery.findMany({
        where: { projectId: { in: projectIds } },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          material: { select: { id: true, code: true, name: true, unit: true, category: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.materialConsumption.findMany({
        where: { projectId: { in: projectIds }, isConfirmed: true },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          material: { select: { id: true, code: true, name: true, unit: true, category: { select: { name: true } } } },
        },
        orderBy: { consumptionDate: "desc" },
      }),
      prisma.materialStockAdjustment.findMany({
        where: { projectId: { in: projectIds } },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          material: { select: { id: true, code: true, name: true, unit: true, category: { select: { name: true } } } },
        },
        orderBy: { adjustmentDate: "desc" },
      }),
      prisma.materialRequest.findMany({
        where: { projectId: { in: projectIds }, status: { notIn: ["REJECTED", "CANCELLED"] } },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.supplierInvoice.findMany({
        where: { projectId: { in: projectIds }, status: { notIn: ["CANCELLED", "REJECTED"] } },
        include: { project: { select: { id: true, projectName: true, projectCode: true, location: true } } },
        orderBy: { invoiceDate: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: projectIds },
          category: { in: ["MATERIALS", "MATERIAL", "PROCUREMENT"] },
          approvalStatus: { notIn: ["REJECTED", "CANCELLED"] },
        },
        include: { project: { select: { id: true, projectName: true, projectCode: true, location: true } } },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.projectBudget.findMany({
        where: { projectId: { in: projectIds } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    // Build historical/applicable unit price maps per project+material and global fallback from approved/submitted requests
    const priceByProjMat = new Map();
    const priceByProjName = new Map();
    const priceByMatGlobal = new Map();

    materialRequests.forEach((req) => {
      (req.items || []).forEach((it) => {
        const unitCost = Number(it.estimatedUnitCost || 0);
        if (unitCost > 0) {
          if (it.materialId) {
            const pmKey = `${req.projectId}__${it.materialId}`;
            if (!priceByProjMat.has(pmKey)) priceByProjMat.set(pmKey, unitCost);
            if (!priceByMatGlobal.has(it.materialId)) priceByMatGlobal.set(it.materialId, unitCost);
          }
          const itemKey = (it.itemName || "").trim().toLowerCase();
          if (itemKey) {
            const pnKey = `${req.projectId}__${itemKey}`;
            if (!priceByProjName.has(pnKey)) priceByProjName.set(pnKey, unitCost);
          }
        }
      });
    });

    const resolveUnitPrice = (projId, matId, matName) => {
      if (matId && priceByProjMat.has(`${projId}__${matId}`)) return priceByProjMat.get(`${projId}__${matId}`);
      const nameKey = (matName || "").trim().toLowerCase();
      if (nameKey && priceByProjName.has(`${projId}__${nameKey}`)) return priceByProjName.get(`${projId}__${nameKey}`);
      if (matId && priceByMatGlobal.has(matId)) return priceByMatGlobal.get(matId);
      return null;
    };

    const inDateRange = (dateVal) => {
      if (!startDate && !endDate) return true;
      if (!dateVal) return false;
      const d = new Date(dateVal);
      if (startDate && d < new Date(startDate)) return false;
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        if (d > end) return false;
      }
      return true;
    };

    // Map per-(materialId, projectId) for All Materials tab
    const matMap = new Map(materials.map((m) => [m.id, m]));
    const siteRowMap = new Map();

    const ensureRow = (matObj, projObj) => {
      if (!matObj || !projObj) return null;
      const key = `${matObj.id}__${projObj.id}`;
      if (!siteRowMap.has(key)) {
        const fullMat = matMap.get(matObj.id) || matObj;
        const unitPrice = resolveUnitPrice(projObj.id, fullMat.id, fullMat.name);
        siteRowMap.set(key, {
          id: key,
          materialId: fullMat.id,
          materialName: fullMat.name,
          materialCode: fullMat.code || "—",
          categoryName: fullMat.category?.name || "Uncategorized",
          unit: fullMat.unit || "Unit",
          projectId: projObj.id,
          projectName: projObj.projectName,
          projectCode: projObj.projectCode || "",
          siteName: projObj.location || "Main Site",
          purchasedQty: 0,
          receivedQty: 0,
          consumedQty: 0,
          returnedQty: 0,
          adjustmentQty: 0,
          stockBalance: 0,
          unitPrice,
          priceMissing: unitPrice === null,
          purchaseValue: 0,
          consumptionCost: 0,
          suppliers: new Set(),
          latestDate: null,
        });
      }
      return siteRowMap.get(key);
    };

    const purchaseRows = [];
    const consumptionRows = [];
    const pendingRows = [];

    // 1. Process MaterialDelivery (Purchases & Deliveries)
    deliveries.forEach((del) => {
      const txDate = del.actualDeliveryDate || del.expectedDeliveryDate || del.createdAt;
      if (!inDateRange(txDate)) return;

      const matName = del.materialName || del.material?.name || "Material";
      const unitPrice = resolveUnitPrice(del.projectId, del.materialId, matName);
      const orderedQty = Number(del.orderedQuantity || 0);
      const receivedQty = ["DELIVERED", "PARTIAL"].includes((del.deliveryStatus || "").toUpperCase())
        ? Number(del.receivedQuantity || 0)
        : 0;
      const purchaseVal = unitPrice !== null ? Math.round((receivedQty > 0 ? receivedQty : orderedQty) * unitPrice * 100) / 100 : null;

      const row = ensureRow(del.material || { id: del.materialId, name: matName, unit: del.unit }, del.project);
      if (row) {
        row.purchasedQty += orderedQty;
        row.receivedQty += receivedQty;
        if (purchaseVal !== null) row.purchaseValue = Math.round((row.purchaseValue + purchaseVal) * 100) / 100;
        if (del.supplierName) row.suppliers.add(del.supplierName);
        if (!row.latestDate || new Date(txDate) > new Date(row.latestDate)) row.latestDate = txDate;
      }

      purchaseRows.push({
        id: `del-${del.id}`,
        materialId: del.materialId,
        materialName: matName,
        materialCode: del.material?.code || "—",
        categoryName: del.material?.category?.name || "Uncategorized",
        projectId: del.projectId,
        projectName: del.project?.projectName || "Project",
        projectCode: del.project?.projectCode || "",
        siteName: del.project?.location || "Main Site",
        supplier: del.supplierName || "Supplier",
        reference: del.deliveryNumber,
        purchasedQty: orderedQty,
        receivedQty,
        unit: del.unit || del.material?.unit || "Unit",
        unitPrice,
        priceMissing: unitPrice === null,
        purchaseValue: purchaseVal,
        purchaseDate: txDate,
        status: del.deliveryStatus || "PENDING",
        sourceType: "MATERIAL_DELIVERY",
      });
    });

    // 2. Process SupplierInvoices (financial purchase commitments/payments)
    invoices.forEach((inv) => {
      const txDate = inv.issueDate || inv.invoiceDate;
      if (!inDateRange(txDate)) return;

      const invTotal = Number(inv.totalAmount || 0);
      const balanceDue = Number(inv.balanceDue ?? Math.max(0, invTotal - Number(inv.paidAmount || 0)));

      purchaseRows.push({
        id: `inv-${inv.id}`,
        materialId: null,
        materialName: inv.notes || "Material Supplier Invoice",
        materialCode: inv.invoiceNumber,
        categoryName: "Supplier Invoice",
        projectId: inv.projectId,
        projectName: inv.project?.projectName || "Project",
        projectCode: inv.project?.projectCode || "",
        siteName: inv.project?.location || "Main Site",
        supplier: inv.supplierName || "Supplier",
        reference: inv.invoiceNumber,
        purchasedQty: 1,
        receivedQty: 1,
        unit: "Lot",
        unitPrice: invTotal,
        priceMissing: false,
        purchaseValue: invTotal,
        purchaseDate: txDate,
        status: inv.status || "PENDING",
        sourceType: "SUPPLIER_INVOICE",
      });

      if (["PENDING", "PARTIAL", "OVERDUE"].includes((inv.status || "").toUpperCase()) && balanceDue > 0) {
        pendingRows.push({
          id: `pend-inv-${inv.id}`,
          materialId: null,
          materialName: inv.notes || `Supplier Invoice ${inv.invoiceNumber}`,
          materialCode: inv.invoiceNumber,
          categoryName: "Supplier Invoice",
          projectId: inv.projectId,
          projectName: inv.project?.projectName || "Project",
          projectCode: inv.project?.projectCode || "",
          siteName: inv.project?.location || "Main Site",
          supplier: inv.supplierName || "Supplier",
          reference: inv.invoiceNumber,
          amount: balanceDue,
          date: txDate,
          status: inv.status || "PENDING",
          sourceType: "SUPPLIER_INVOICE",
        });
      }
    });

    // 3. Process MaterialConsumption (Actual Consumed Quantities minus Returns)
    let totalConsumptionCost = 0;
    let missingPriceCount = 0;

    consumptions.forEach((c) => {
      if (!inDateRange(c.consumptionDate)) return;
      const matName = c.materialName || c.material?.name || "Material";
      const effectiveQty = Math.max(0, Number(c.quantity || 0) - Number(c.returnedQuantity || 0));
      if (effectiveQty <= 0) return;

      const unitPrice = resolveUnitPrice(c.projectId, c.materialId, matName);
      const cost = unitPrice !== null ? Math.round(effectiveQty * unitPrice * 100) / 100 : null;

      if (cost !== null) totalConsumptionCost += cost;
      else missingPriceCount += 1;

      const row = ensureRow(c.material || { id: c.materialId, name: matName, unit: c.unit }, c.project);
      if (row) {
        row.consumedQty += effectiveQty;
        row.returnedQty += Number(c.returnedQuantity || 0);
        if (cost !== null) row.consumptionCost = Math.round((row.consumptionCost + cost) * 100) / 100;
        if (!row.latestDate || new Date(c.consumptionDate) > new Date(row.latestDate)) {
          row.latestDate = c.consumptionDate;
        }
      }

      consumptionRows.push({
        id: `mc-${c.id}`,
        materialId: c.materialId,
        materialName: matName,
        materialCode: c.material?.code || "—",
        categoryName: c.material?.category?.name || "Uncategorized",
        projectId: c.projectId,
        projectName: c.project?.projectName || "Project",
        projectCode: c.project?.projectCode || "",
        siteName: c.project?.location || "Main Site",
        reference: c.material?.code || `MC-${c.id.slice(0, 8).toUpperCase()}`,
        consumedQty: effectiveQty,
        returnedQty: Number(c.returnedQuantity || 0),
        unit: c.unit || c.material?.unit || "Unit",
        unitPrice,
        priceMissing: unitPrice === null,
        consumptionCost: cost,
        consumptionDate: c.consumptionDate,
        taskName: c.taskName || null,
        recordedByName: c.recordedByName || null,
        sourceType: "MATERIAL_CONSUMPTION",
      });
    });

    // 4. Process Stock Adjustments (affects stock balance, NOT counted as purchase or expense)
    adjustments.forEach((adj) => {
      if (!inDateRange(adj.adjustmentDate)) return;
      const row = ensureRow(adj.material || { id: adj.materialId, name: "Material", unit: adj.unit }, adj.project);
      if (row) {
        row.adjustmentQty += Number(adj.quantity || 0);
      }
    });

    // 5. Direct Material ProjectExpenses (verified vs pending, avoiding double-counting consumption)
    let directVerifiedMaterialExpense = 0;
    let pendingDirectExpense = 0;

    materialExpenses.forEach((e) => {
      if (!inDateRange(e.expenseDate)) return;
      const amt = Number(e.amount || 0);
      if (["APPROVED", "POSTED"].includes(e.approvalStatus)) {
        if (e.sourceType !== "MATERIAL_CONSUMPTION") {
          directVerifiedMaterialExpense += amt;
        }
      } else {
        pendingDirectExpense += amt;
        pendingRows.push({
          id: `pend-exp-${e.id}`,
          materialId: null,
          materialName: e.description,
          materialCode: e.referenceNumber || e.invoiceNumber || "—",
          categoryName: e.category || "MATERIALS",
          projectId: e.projectId,
          projectName: e.project?.projectName || "Project",
          projectCode: e.project?.projectCode || "",
          siteName: e.project?.location || "Main Site",
          supplier: e.vendor || e.payee || "—",
          reference: e.referenceNumber || e.invoiceNumber || `EXP-${e.id.slice(0, 8).toUpperCase()}`,
          amount: amt,
          date: e.expenseDate,
          status: e.approvalStatus || "PENDING",
          sourceType: "PROJECT_EXPENSE",
        });
      }
    });

    // Finalize All Materials rows (compute stockBalance and apply filters)
    let allMaterials = Array.from(siteRowMap.values()).map((r) => {
      const stockBalance = Math.max(0, Math.round((r.receivedQty - r.consumedQty + r.adjustmentQty) * 100) / 100);
      return {
        ...r,
        supplier: Array.from(r.suppliers).join(", ") || "—",
        suppliers: undefined,
        stockBalance,
      };
    });

    const applyCommonFilters = (list, getCat, getSite, getSupplier, getTextFields) => {
      let out = list;
      if (siteFilter && siteFilter !== "all") {
        out = out.filter((item) => getSite(item) === siteFilter);
      }
      if (categoryFilter && categoryFilter !== "all") {
        out = out.filter((item) => getCat(item) === categoryFilter);
      }
      if (supplierFilter && supplierFilter !== "all" && getSupplier) {
        out = out.filter((item) => (getSupplier(item) || "").includes(supplierFilter));
      }
      if (search && search.trim() !== "") {
        const q = search.trim().toLowerCase();
        out = out.filter((item) => getTextFields(item).some((f) => (f || "").toLowerCase().includes(q)));
      }
      return out;
    };

    allMaterials = applyCommonFilters(
      allMaterials,
      (r) => r.categoryName,
      (r) => r.siteName,
      (r) => r.supplier,
      (r) => [r.materialName, r.materialCode, r.projectName, r.siteName, r.categoryName]
    );

    const filteredPurchases = applyCommonFilters(
      purchaseRows,
      (r) => r.categoryName,
      (r) => r.siteName,
      (r) => r.supplier,
      (r) => [r.materialName, r.materialCode, r.reference, r.supplier, r.projectName]
    );

    const filteredConsumptions = applyCommonFilters(
      consumptionRows,
      (r) => r.categoryName,
      (r) => r.siteName,
      null,
      (r) => [r.materialName, r.materialCode, r.reference, r.projectName, r.taskName]
    );

    const filteredPending = applyCommonFilters(
      pendingRows,
      (r) => r.categoryName,
      (r) => r.siteName,
      (r) => r.supplier,
      (r) => [r.materialName, r.materialCode, r.reference, r.supplier, r.projectName]
    );

    // Budget Integration: Allocated Material Budget vs Consumption Cost
    let allocatedMaterialBudget = 0;
    const seenMatBudgetProj = new Set();
    materialBudgets.forEach((b) => {
      if (Number(b.materialsBudget || 0) > 0 && !seenMatBudgetProj.has(b.projectId)) {
        seenMatBudgetProj.add(b.projectId);
        allocatedMaterialBudget += Number(b.materialsBudget || 0);
      } else if ((b.category || "").toUpperCase() === "MATERIALS" && !seenMatBudgetProj.has(b.projectId)) {
        seenMatBudgetProj.add(b.projectId);
        allocatedMaterialBudget += Number(b.revisedAmount || b.allocatedAmount || 0);
      }
    });

    const totalMaterialPurchases = filteredPurchases
      .filter((p) => p.purchaseValue !== null && (p.sourceType === "SUPPLIER_INVOICE" || p.receivedQty > 0))
      .reduce((s, p) => s + Number(p.purchaseValue || 0), 0);

    const materialConsumptionSum = Math.round(totalConsumptionCost * 100) / 100;
    const totalMaterialCost = Math.round((materialConsumptionSum + directVerifiedMaterialExpense) * 100) / 100;
    const pendingMaterialCost = Math.round(
      (pendingDirectExpense +
        filteredPending
          .filter((p) => p.sourceType === "SUPPLIER_INVOICE")
          .reduce((s, p) => s + Number(p.amount || 0), 0)) *
      100
    ) / 100;

    const remainingMaterialBudget = Math.round((allocatedMaterialBudget - totalMaterialCost) * 100) / 100;
    const budgetUtilization =
      allocatedMaterialBudget > 0
        ? Math.round((totalMaterialCost / allocatedMaterialBudget) * 10000) / 100
        : 0;

    const sites = Array.from(new Set(projects.map((p) => p.location).filter(Boolean))).sort();
    const suppliersList = Array.from(
      new Set(purchaseRows.map((p) => p.supplier).filter((s) => s && s !== "—"))
    ).sort();

    return {
      projects,
      sites,
      categories: materialCategories.map((c) => c.name),
      suppliers: suppliersList,
      summary: {
        totalMaterialCost,
        materialPurchases: Math.round(totalMaterialPurchases * 100) / 100,
        materialConsumption: materialConsumptionSum,
        pendingMaterialCost,
        missingPriceCount,
        currency: "ETB",
      },
      budgetComparison: {
        allocatedMaterialBudget: Math.round(allocatedMaterialBudget * 100) / 100,
        materialConsumptionCost: totalMaterialCost,
        remainingMaterialBudget,
        budgetUtilization,
      },
      allMaterials,
      purchases: filteredPurchases,
      consumptions: filteredConsumptions,
      pendingRecords: filteredPending,
    };
  },

  async getMaterialCostSummary(projectId, filters = {}, userContext = {}) {
    const data = await this.getMaterialCostAnalysis(projectId, filters, userContext);
    return { summary: data.summary, budgetComparison: data.budgetComparison };
  },

  async getMaterialCostDetails(projectId, filters = {}, userContext = {}) {
    const data = await this.getMaterialCostAnalysis(projectId, filters, userContext);
    return data.allMaterials;
  },

  async getMaterialPurchaseAnalysis(projectId, filters = {}, userContext = {}) {
    const data = await this.getMaterialCostAnalysis(projectId, filters, userContext);
    return data.purchases;
  },

  async getMaterialConsumptionAnalysis(projectId, filters = {}, userContext = {}) {
    const data = await this.getMaterialCostAnalysis(projectId, filters, userContext);
    return data.consumptions;
  },

  /**
   * Reuses procurementService (materialService.getStockHistory) + project-scoped deliveries/consumptions/adjustments
   */
  async getMaterialMovementHistory(materialId, filters = {}, userContext = {}) {
    const scope = await this.resolveAuthorizedProjectScope(userContext, filters.projectId);
    const projWhere = { archivedAt: null };
    if (scope.scopedProjectIds !== null) projWhere.id = { in: scope.scopedProjectIds };

    const projects = await prisma.project.findMany({
      where: projWhere,
      select: { id: true, projectName: true, projectCode: true, location: true },
    });
    const projectIds = projects.map((p) => p.id);

    const [stockMovements, deliveries, consumptions, adjustments, requests] = await Promise.all([
      materialService.getStockHistory(materialId),
      projectIds.length > 0
        ? prisma.materialDelivery.findMany({
          where: { materialId, projectId: { in: projectIds } },
          include: { project: { select: { id: true, projectName: true, location: true } } },
          orderBy: { createdAt: "desc" },
        })
        : [],
      projectIds.length > 0
        ? prisma.materialConsumption.findMany({
          where: { materialId, projectId: { in: projectIds }, isConfirmed: true },
          include: { project: { select: { id: true, projectName: true, location: true } } },
          orderBy: { consumptionDate: "desc" },
        })
        : [],
      projectIds.length > 0
        ? prisma.materialStockAdjustment.findMany({
          where: { materialId, projectId: { in: projectIds } },
          include: { project: { select: { id: true, projectName: true, location: true } } },
          orderBy: { adjustmentDate: "desc" },
        })
        : [],
      projectIds.length > 0
        ? prisma.materialRequest.findMany({
          where: { projectId: { in: projectIds }, status: { notIn: ["REJECTED", "CANCELLED"] } },
          include: { items: { where: { materialId } } },
          orderBy: { createdAt: "desc" },
        })
        : [],
    ]);

    const priceByProject = new Map();
    requests.forEach((req) => {
      (req.items || []).forEach((it) => {
        if (Number(it.estimatedUnitCost || 0) > 0 && !priceByProject.has(req.projectId)) {
          priceByProject.set(req.projectId, Number(it.estimatedUnitCost));
        }
      });
    });

    const timeline = [];

    deliveries.forEach((d) => {
      const qty = Number(d.receivedQuantity || d.orderedQuantity || 0);
      const unitPrice = priceByProject.get(d.projectId) ?? null;
      timeline.push({
        id: `del-${d.id}`,
        type: "DELIVERY",
        transactionDate: d.actualDeliveryDate || d.expectedDeliveryDate || d.createdAt,
        quantity: qty,
        unit: d.unit,
        reference: d.deliveryNumber,
        projectName: d.project?.projectName || "—",
        siteName: d.project?.location || "Main Site",
        unitPrice,
        financialValue: unitPrice !== null ? Math.round(qty * unitPrice * 100) / 100 : null,
        notes: d.supplierName ? `Supplier: ${d.supplierName}` : d.notes || null,
      });
    });

    consumptions.forEach((c) => {
      const qty = Math.max(0, Number(c.quantity || 0) - Number(c.returnedQuantity || 0));
      const unitPrice = priceByProject.get(c.projectId) ?? null;
      timeline.push({
        id: `cons-${c.id}`,
        type: "CONSUMPTION",
        transactionDate: c.consumptionDate,
        quantity: qty,
        unit: c.unit,
        reference: c.taskName || `MC-${c.id.slice(0, 8).toUpperCase()}`,
        projectName: c.project?.projectName || "—",
        siteName: c.project?.location || "Main Site",
        unitPrice,
        financialValue: unitPrice !== null ? Math.round(qty * unitPrice * 100) / 100 : null,
        notes: c.purpose || c.notes || null,
      });
    });

    adjustments.forEach((a) => {
      timeline.push({
        id: `adj-${a.id}`,
        type: "STOCK_ADJUSTMENT",
        transactionDate: a.adjustmentDate,
        quantity: Number(a.quantity || 0),
        unit: a.unit,
        reference: `ADJ-${a.id.slice(0, 8).toUpperCase()}`,
        projectName: a.project?.projectName || "—",
        siteName: a.project?.location || "Main Site",
        unitPrice: null,
        financialValue: null,
        notes: a.reason,
      });
    });

    if (timeline.length === 0 && Array.isArray(stockMovements)) {
      stockMovements.forEach((sm) => {
        timeline.push({
          id: `sm-${sm.id}`,
          type: sm.type || "MOVEMENT",
          transactionDate: sm.createdAt,
          quantity: Number(sm.quantity || 0),
          unit: "",
          reference: sm.reference || `SM-${sm.id.slice(0, 8).toUpperCase()}`,
          projectName: "Central Warehouse",
          siteName: "Main Yard",
          unitPrice: null,
          financialValue: null,
          notes: sm.reason || null,
        });
      });
    }

    timeline.sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());
    return timeline;
  },

  /**
   * Report Generation & Distribution (Accountant -> GM & PM)
   */
  async getReportRecipients(projectId, userContext = {}) {
    await this.resolveAuthorizedProjectScope(userContext, projectId);

    const [gmUsers, project] = await Promise.all([
      prisma.user.findMany({
        where: {
          isActive: true,
          role: { name: "GENERAL_MANAGER" },
        },
        select: { id: true, fullName: true, email: true, role: { select: { name: true } } },
        orderBy: { fullName: "asc" },
      }),
      projectId && projectId !== "all"
        ? prisma.project.findUnique({
          where: { id: projectId },
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            projectManager: { select: { id: true, fullName: true, email: true, isActive: true } },
            staffAssignments: {
              where: { status: "ACTIVE", role: "PROJECT_MANAGER" },
              include: { user: { select: { id: true, fullName: true, email: true, isActive: true } } },
            },
          },
        })
        : null,
    ]);

    const pmMap = new Map();
    if (project?.projectManager && project.projectManager.isActive) {
      pmMap.set(project.projectManager.id, {
        id: project.projectManager.id,
        fullName: project.projectManager.fullName,
        email: project.projectManager.email,
        role: "PROJECT_MANAGER",
      });
    }
    (project?.staffAssignments || []).forEach((sa) => {
      if (sa.user && sa.user.isActive) {
        pmMap.set(sa.user.id, {
          id: sa.user.id,
          fullName: sa.user.fullName,
          email: sa.user.email,
          role: "PROJECT_MANAGER",
        });
      }
    });

    return {
      generalManagers: gmUsers.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        role: "GENERAL_MANAGER",
      })),
      projectManagers: Array.from(pmMap.values()),
    };
  },

  async computeFinancialReportPayload({ reportType, projectId, siteName, startDate, endDate }, userCtx) {
    let metrics = {};
    let tables = {};

    const buildLabor = async () => {
      const [permData, dailyData, contractData, historyRes] = await Promise.all([
        this.getEligibleLaborPaymentWorkers({ projectId, workerType: "PERMANENT" }, userCtx).catch(() => ({ workers: [] })),
        this.getEligibleLaborPaymentWorkers({ projectId, workerType: "DAILY" }, userCtx).catch(() => ({ workers: [] })),
        this.getEligibleLaborPaymentWorkers({ projectId, workerType: "CONTRACTUAL" }, userCtx).catch(() => ({ workers: [] })),
        this.getLaborPaymentHistory({ projectId, startDate, endDate }, userCtx).catch(() => []),
      ]);
      const permWorkers = permData?.workers || [];
      const dailyWorkersList = dailyData?.workers || [];
      const contractWorkersList = contractData?.workers || [];
      const records = [...permWorkers, ...dailyWorkersList, ...contractWorkersList];
      const historyRows = Array.isArray(historyRes) ? historyRes : historyRes?.payments || historyRes?.rows || [];

      const totalHours = records.reduce((s, r) => s + Number(r.totalHours || r.workHours || 0), 0);
      const grossLaborCost = records.reduce((s, r) => s + Number(r.grossAmount || r.grossWage || 0), 0);
      const netLaborCost = records.reduce((s, r) => s + Number(r.netPayable || r.netWage || 0), 0);
      const employeeDeductions = records.reduce((s, r) => s + Number(r.totalDeductions || 0), 0) || Math.max(0, grossLaborCost - netLaborCost);
      const paidAmount = historyRows.reduce((s, p) => s + Number(p.netPayable || p.totalPaid || 0), 0);
      const outstandingAmount = Math.max(0, netLaborCost - paidAmount);

      return {
        metrics: {
          totalWorkers: records.length,
          permanentWorkers: permWorkers.length,
          dailyWorkers: dailyWorkersList.length,
          contractualWorkers: contractWorkersList.length,
          totalWorkingHours: Math.round(totalHours * 100) / 100,
          grossLaborCost: Math.round(grossLaborCost * 100) / 100,
          employeeDeductions: Math.round(employeeDeductions * 100) / 100,
          netLaborCost: Math.round(netLaborCost * 100) / 100,
          paidAmount: Math.round(paidAmount * 100) / 100,
          outstandingAmount: Math.round(outstandingAmount * 100) / 100,
        },
        tables: {
          workerDetails: records.slice(0, 50).map((r) => ({
            name: r.fullName || r.workerName || "Worker",
            type: r.employmentType || "DAILY",
            days: Number(r.daysWorked || r.workingDays || 1),
            hours: Number(r.totalHours || r.workHours || 0),
            netPay: Number(r.netPayable || r.netWage || 0),
          })),
          paymentHistory: historyRows.slice(0, 30).map((p) => ({
            ref: p.paymentNumber || p.referenceNumber || "—",
            type: p.workerType || "ALL",
            amount: Number(p.netPayable || p.totalPaid || 0),
            status: p.status || "PAID",
            date: p.paymentDate || p.createdAt,
          })),
        },
      };
    };

    const buildMaterial = async () => {
      const matData = await this.getMaterialCostAnalysis(
        projectId,
        { siteFilter: siteName || "all", startDate, endDate },
        userCtx
      );
      return {
        metrics: {
          totalMaterialCost: matData.summary.totalMaterialCost,
          materialPurchases: matData.summary.materialPurchases,
          materialConsumption: matData.summary.materialConsumption,
          pendingMaterialCost: matData.summary.pendingMaterialCost,
          allocatedMaterialBudget: matData.budgetComparison.allocatedMaterialBudget,
          remainingMaterialBudget: matData.budgetComparison.remainingMaterialBudget,
          budgetUtilization: matData.budgetComparison.budgetUtilization,
        },
        tables: {
          allMaterials: (matData.allMaterials || []).slice(0, 50).map((m) => ({
            name: m.materialName,
            code: m.materialCode,
            category: m.categoryName,
            purchasedQty: m.purchasedQty,
            consumedQty: m.consumedQty,
            unit: m.unit,
            unitPrice: m.unitPrice,
            purchaseValue: m.purchaseValue,
            consumptionCost: m.consumptionCost,
            stockBalance: m.stockBalance,
          })),
          purchases: (matData.purchases || []).slice(0, 30),
          consumptions: (matData.consumptions || []).slice(0, 30),
          pendingRecords: (matData.pendingRecords || []).slice(0, 30),
        },
      };
    };

    const buildEquipmentAndOther = async () => {
      return this.getEquipmentOtherCosts(
        { projectId, siteFilter: siteName || "all", startDate, endDate },
        userCtx
      );
    };

    if (reportType === "LABOR_COST_REPORT") {
      ({ metrics, tables } = await buildLabor());
    } else if (reportType === "MATERIAL_COST_REPORT") {
      ({ metrics, tables } = await buildMaterial());
    } else if (reportType === "EQUIPMENT_COST_REPORT") {
      const eqData = await buildEquipmentAndOther();
      metrics = {
        totalEquipmentCost: eqData.equipmentSummary.totalEquipmentCost,
        rentalEquipmentCost: eqData.equipmentSummary.rentalEquipmentCost,
        companyOwnedOperatingCost: eqData.equipmentSummary.companyOwnedOperatingCost,
        pendingEquipmentCost: eqData.equipmentSummary.pendingEquipmentCost,
      };
      tables = {
        equipmentRecords: (eqData.equipmentRecords || []).slice(0, 50).map((e) => ({
          code: e.code,
          name: e.name,
          ownership: e.ownership,
          supplier: e.supplierName,
          usageHours: e.usageHours,
          rate: e.applicableRate,
          totalCost: e.totalCost,
          status: e.financialStatus,
        })),
      };
    } else if (reportType === "OTHER_OPERATIONAL_COST_REPORT") {
      const eqData = await buildEquipmentAndOther();
      const otherList = eqData.otherRecords || [];
      const sumByCat = (needle) =>
        Math.round(
          otherList
            .filter((o) => String(o.category || "").toUpperCase().includes(needle))
            .reduce((s, o) => s + Number(o.totalAmount || 0), 0) * 100
        ) / 100;
      metrics = {
        totalOtherCosts: eqData.otherSummary.totalOtherCosts,
        fuelExpenses: eqData.otherSummary.fuelExpenses,
        transportationExpenses: eqData.otherSummary.transportationExpenses,
        maintenanceExpenses: eqData.otherSummary.maintenanceExpenses,
        communicationExpenses: sumByCat("COMMUN"),
        accommodationExpenses: sumByCat("ACCOM"),
        otherOperationalExpenses: eqData.otherSummary.otherOperationalExpenses,
      };
      tables = {
        otherRecords: otherList.slice(0, 50).map((o) => ({
          ref: o.referenceNumber,
          description: o.description,
          category: o.category,
          amount: o.totalAmount,
          date: o.expenseDate,
          status: o.verificationStatus,
        })),
      };
    } else if (reportType === "COMBINED_PROJECT_FINANCIAL_REPORT") {
      const [laborRes, matRes, eqData, budgetData] = await Promise.all([
        buildLabor(),
        buildMaterial(),
        buildEquipmentAndOther(),
        this.getBudgets(projectId, userCtx),
      ]);
      const laborCost = Number(laborRes.metrics.netLaborCost || 0);
      const materialCost = Number(matRes.metrics.totalMaterialCost || 0);
      const equipmentCost = Number(eqData.equipmentSummary?.totalEquipmentCost || 0);
      const otherCost = Number(eqData.otherSummary?.totalOtherCosts || 0);
      const totalProjectExpenses = Math.round((laborCost + materialCost + equipmentCost + otherCost) * 100) / 100;

      const projBudget = (budgetData?.projects || []).find((p) => p.id === projectId) || {};
      const allocatedBudget = Number(projBudget.totalAllocated || 0);
      const totalBudgetSpent = Number(projBudget.totalSpent ?? totalProjectExpenses);
      const remainingBudget = Math.round((allocatedBudget - totalBudgetSpent) * 100) / 100;
      const budgetUtilization =
        allocatedBudget > 0 ? Math.round((totalBudgetSpent / allocatedBudget) * 10000) / 100 : 0;

      metrics = {
        laborCost,
        materialCost,
        equipmentCost,
        otherOperationalCost: otherCost,
        totalProjectExpenses,
        allocatedBudget,
        totalBudgetSpent,
        remainingBudget,
        budgetUtilization,
      };
      tables = {
        categorySummary: [
          { category: "Labor Costs", amount: laborCost },
          { category: "Material Costs", amount: materialCost },
          { category: "Equipment Costs", amount: equipmentCost },
          { category: "Other Operational Costs", amount: otherCost },
        ],
        workerDetails: laborRes.tables.workerDetails.slice(0, 15),
        allMaterials: matRes.tables.allMaterials.slice(0, 15),
        equipmentRecords: (eqData.equipmentRecords || []).slice(0, 15).map((e) => ({
          code: e.code,
          name: e.name,
          ownership: e.ownership,
          totalCost: e.totalCost,
          status: e.financialStatus,
        })),
        otherRecords: (eqData.otherRecords || []).slice(0, 15).map((o) => ({
          ref: o.referenceNumber,
          description: o.description,
          category: o.category,
          amount: o.totalAmount,
          date: o.expenseDate,
        })),
      };
    } else {
      const eqData = await buildEquipmentAndOther();
      metrics = {
        totalEquipmentAndOtherCosts: eqData.totalEquipmentAndOtherCosts,
        totalEquipmentCost: eqData.equipmentSummary.totalEquipmentCost,
        rentalEquipmentCost: eqData.equipmentSummary.rentalEquipmentCost,
        companyOwnedOperatingCost: eqData.equipmentSummary.companyOwnedOperatingCost,
        pendingEquipmentCost: eqData.equipmentSummary.pendingEquipmentCost,
        totalOtherCosts: eqData.otherSummary.totalOtherCosts,
        fuelExpenses: eqData.otherSummary.fuelExpenses,
        transportationExpenses: eqData.otherSummary.transportationExpenses,
        maintenanceExpenses: eqData.otherSummary.maintenanceExpenses,
        otherOperationalExpenses: eqData.otherSummary.otherOperationalExpenses,
      };
      tables = {
        equipmentRecords: (eqData.equipmentRecords || []).slice(0, 40).map((e) => ({
          code: e.code,
          name: e.name,
          ownership: e.ownership,
          supplier: e.supplierName,
          usageHours: e.usageHours,
          rate: e.applicableRate,
          totalCost: e.totalCost,
          status: e.financialStatus,
        })),
        otherRecords: (eqData.otherRecords || []).slice(0, 40).map((o) => ({
          ref: o.referenceNumber,
          description: o.description,
          category: o.category,
          amount: o.totalAmount,
          date: o.expenseDate,
          status: o.verificationStatus,
        })),
      };
    }

    return { metrics, tables };
  },

  async previewFinancialReport(payload = {}, userId, userRole) {
    const { title, reportType, projectId, siteName, reportingPeriod = "MONTHLY", startDate, endDate } = payload;
    if (!projectId || projectId === "all") throw createAppError("Please select a specific project.", 400);
    if (!VALID_REPORT_TYPES.includes(reportType)) throw createAppError("Invalid report category.", 400);
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      throw createAppError("Start date cannot be later than end date.", 400);
    }

    const userCtx = { actorId: userId, userRole };
    await this.resolveAuthorizedProjectScope(userCtx, projectId);
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectCode: true, location: true },
    });
    if (!project) throw createAppError("Selected project not found.", 404);

    const { metrics, tables } = await this.computeFinancialReportPayload(
      { reportType, projectId, siteName, startDate, endDate },
      userCtx
    );

    return {
      title: title?.trim() || REPORT_CATEGORY_LABELS[reportType],
      reportType,
      categoryLabel: REPORT_CATEGORY_LABELS[reportType],
      project,
      siteName: siteName && siteName !== "all" ? siteName : project.location || null,
      reportingPeriod,
      startDate,
      endDate,
      metrics,
      tables,
    };
  },

  async generateAndDistributeReport(payload = {}, userId, userRole) {
    const {
      title,
      reportType,
      projectId,
      siteName,
      reportingPeriod = "MONTHLY",
      startDate,
      endDate,
      description,
      remarks,
      fileFormat = "PDF",
      selectedSections = [],
      sendToGM = false,
      sendToPM = false,
    } = payload;

    if (!title || !title.trim()) throw createAppError("Report title is required.", 400);
    if (!projectId || projectId === "all") throw createAppError("Please select a specific project.", 400);
    if (!VALID_REPORT_TYPES.includes(reportType)) {
      throw createAppError("Invalid report category.", 400);
    }
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      throw createAppError("Start date cannot be later than end date.", 400);
    }

    const userCtx = { actorId: userId, userRole };
    await this.resolveAuthorizedProjectScope(userCtx, projectId);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, projectCode: true, location: true },
    });
    if (!project) throw createAppError("Selected project not found.", 404);

    // 1. Resolve and deduplicate recipients
    const { generalManagers, projectManagers } = await this.getReportRecipients(projectId, userCtx);
    const recipientMap = new Map();
    const nowIso = new Date().toISOString();

    if (sendToGM) {
      if (generalManagers.length === 0) {
        throw createAppError("No active General Manager is available to receive this report.", 400);
      }
      generalManagers.forEach((gm) => {
        if (!recipientMap.has(gm.id)) {
          recipientMap.set(gm.id, {
            userId: gm.id,
            fullName: gm.fullName,
            role: "GENERAL_MANAGER",
            status: "SENT",
            sentAt: nowIso,
            viewedAt: null,
          });
        }
      });
    }

    if (sendToPM) {
      if (projectManagers.length === 0) {
        throw createAppError(
          `No active Project Manager is assigned to ${project.projectName}. Uncheck "Send to Project Manager" or assign a PM first.`,
          400
        );
      }
      projectManagers.forEach((pm) => {
        if (!recipientMap.has(pm.id)) {
          recipientMap.set(pm.id, {
            userId: pm.id,
            fullName: pm.fullName,
            role: "PROJECT_MANAGER",
            status: "SENT",
            sentAt: nowIso,
            viewedAt: null,
          });
        }
      });
    }

    const recipients = Array.from(recipientMap.values());

    // 2. Compute real backend financial metrics & tables
    const { metrics, tables } = await this.computeFinancialReportPayload(
      { reportType, projectId, siteName, startDate, endDate },
      userCtx
    );

    const reportNumber = `REP-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    const normalizedFormat = (fileFormat || "PDF").toUpperCase() === "EXCEL" ? "EXCEL" : "PDF";
    const categoryLabel = REPORT_CATEGORY_LABELS[reportType] || reportType.replace(/_/g, " ");

    const created = await prisma.generatedReport.create({
      data: {
        reportNumber,
        title: title.trim(),
        reportType,
        projectId,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        reportingPeriod,
        description: description?.trim() || null,
        fileFormat: normalizedFormat,
        generatedById: userId,
        summaryData: {
          siteName: siteName && siteName !== "all" ? siteName : project.location || null,
          remarks: remarks?.trim() || null,
          selectedSections,
          metrics,
          tables,
          recipients,
          deliveryStatus: recipients.length > 0 ? "SENT" : "GENERATED",
        },
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        generatedBy: { select: { id: true, fullName: true } },
      },
    });

    // 3. Persist individual recipient delivery rows
    for (const r of recipients) {
      await prisma.$executeRaw`
        INSERT INTO generated_report_recipients (id, "reportId", "recipientUserId", "recipientRole", "deliveryStatus", "viewedStatus", "sentAt")
        VALUES (${randomUUID()}, ${created.id}, ${r.userId}, ${r.role}, 'SENT', false, NOW())
        ON CONFLICT ("reportId", "recipientUserId") DO NOTHING
      `;
    }

    // 4. Create deduplicated notifications for each recipient
    for (const r of recipients) {
      const targetLink =
        r.role === "GENERAL_MANAGER"
          ? `/general-manager/reports?reportId=${created.id}`
          : `/project-manager/reports?reportId=${created.id}`;
      const message =
        r.role === "GENERAL_MANAGER"
          ? `New ${categoryLabel} received for ${project.projectName}. Prepared by the Accountant.`
          : `New ${categoryLabel} received for your project ${project.projectName}.`;
      await notificationService
        .createNotification({
          userId: r.userId,
          projectId,
          title: `New ${categoryLabel}: ${title.trim()}`,
          message,
          type: "REPORT_SUBMITTED",
          category: "FINANCIAL_REPORT",
          link: targetLink,
          actorId: userId,
        })
        .catch(() => {});
    }

    return created;
  },

  async getGeneratedReportsHistory(filters = {}, userContext = {}) {
    const role = (userContext.userRole || "").toUpperCase();
    const where = {};

    if (role === "PROJECT_MANAGER") {
      where.project = {
        OR: [
          { projectManagerId: userContext.actorId },
          { staffAssignments: { some: { userId: userContext.actorId, status: "ACTIVE" } } },
        ],
      };
      if (filters.projectId && filters.projectId !== "all") {
        where.projectId = filters.projectId;
      }
    } else {
      const scope = await this.resolveAuthorizedProjectScope(userContext, filters.projectId);
      if (scope.scopedProjectIds !== null) {
        where.OR = [
          { generatedById: userContext.actorId },
          { projectId: { in: scope.scopedProjectIds } },
        ];
      } else if (filters.projectId && filters.projectId !== "all") {
        where.projectId = filters.projectId;
      }
    }

    const reports = await prisma.generatedReport.findMany({
      where,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        generatedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (reports.length === 0) return [];

    const reportIds = reports.map((r) => r.id);
    const recipientRows = await prisma.$queryRaw`
      SELECT grr."reportId", grr."recipientUserId", grr."recipientRole",
             grr."deliveryStatus", grr."viewedStatus", grr."viewedAt", grr."sentAt",
             u."fullName"
      FROM generated_report_recipients grr
      JOIN users u ON u.id = grr."recipientUserId"
      WHERE grr."reportId" = ANY(${reportIds}::text[])
    `;
    const byReport = new Map();
    for (const rr of recipientRows) {
      if (!byReport.has(rr.reportId)) byReport.set(rr.reportId, []);
      byReport.get(rr.reportId).push(rr);
    }

    const mapped = reports.map((r) => {
      const dbRecips = byReport.get(r.id) || [];
      const myDbRecip = dbRecips.find((rc) => rc.recipientUserId === userContext.actorId);
      const jsonRecips = Array.isArray(r.summaryData?.recipients) ? r.summaryData.recipients : [];
      const myJsonRecip = jsonRecips.find((rc) => rc.userId === userContext.actorId);
      return {
        ...r,
        recipientRecords: dbRecips.length > 0
          ? dbRecips.map((rc) => ({
              userId: rc.recipientUserId,
              fullName: rc.fullName,
              role: rc.recipientRole,
              deliveryStatus: rc.deliveryStatus,
              viewedStatus: Boolean(rc.viewedStatus),
              viewedAt: rc.viewedAt,
              sentAt: rc.sentAt,
            }))
          : jsonRecips.map((rc) => ({
              userId: rc.userId,
              fullName: rc.fullName,
              role: rc.role,
              deliveryStatus: rc.status || "SENT",
              viewedStatus: rc.status === "VIEWED",
              viewedAt: rc.viewedAt || null,
              sentAt: rc.sentAt || null,
            })),
        myRecipientStatus: myDbRecip
          ? {
              deliveryStatus: myDbRecip.deliveryStatus,
              viewedStatus: Boolean(myDbRecip.viewedStatus),
              viewedAt: myDbRecip.viewedAt,
            }
          : myJsonRecip
          ? {
              deliveryStatus: myJsonRecip.status || "SENT",
              viewedStatus: myJsonRecip.status === "VIEWED",
              viewedAt: myJsonRecip.viewedAt || null,
            }
          : null,
      };
    });

    if (role === "GENERAL_MANAGER" || role === "PROJECT_MANAGER") {
      return mapped.filter((r) => {
        if (r.recipientRecords.length === 0) return true;
        return r.recipientRecords.some(
          (rc) => rc.userId === userContext.actorId || rc.role === role
        );
      });
    }

    return mapped;
  },

  async getReportForViewOrDownload(reportId, userContext = {}) {
    const report = await prisma.generatedReport.findUnique({
      where: { id: reportId },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, location: true, projectManagerId: true } },
        generatedBy: { select: { id: true, fullName: true } },
      },
    });
    if (!report) throw createAppError("Report not found.", 404);

    const role = (userContext.userRole || "").toUpperCase();
    const actorId = userContext.actorId;

    if (role === "PROJECT_MANAGER") {
      const assigned =
        report.project?.projectManagerId === actorId ||
        (report.projectId
          ? Boolean(
            await prisma.projectStaffAssignment.findFirst({
              where: { projectId: report.projectId, userId: actorId, status: "ACTIVE" },
            })
          )
          : false);
      if (!assigned) throw createAppError("You are not authorized to access reports for this project.", 403);
    } else if (role === "ACCOUNTANT" && report.generatedById !== actorId) {
      await this.resolveAuthorizedProjectScope(userContext, report.projectId);
    }

    return report;
  },

  async markReportViewed(reportId, userContext = {}) {
    const report = await this.getReportForViewOrDownload(reportId, userContext);
    const summaryData = report.summaryData && typeof report.summaryData === "object" ? { ...report.summaryData } : {};
    const recipients = Array.isArray(summaryData.recipients) ? [...summaryData.recipients] : [];
    const nowIso = new Date().toISOString();

    let updatedAny = false;
    const updatedRecipients = recipients.map((r) => {
      if (r.userId === userContext.actorId && r.status !== "VIEWED") {
        updatedAny = true;
        return { ...r, status: "VIEWED", viewedAt: nowIso };
      }
      return r;
    });

    await prisma.$executeRaw`
      UPDATE generated_report_recipients
      SET "viewedStatus" = true,
          "viewedAt" = COALESCE("viewedAt", NOW()),
          "updatedAt" = NOW()
      WHERE "reportId" = ${report.id} AND "recipientUserId" = ${userContext.actorId}
    `;

    if (updatedAny) {
      summaryData.recipients = updatedRecipients;
      summaryData.deliveryStatus = updatedRecipients.every((r) => r.status === "VIEWED") ? "VIEWED" : "SENT";
      return prisma.generatedReport.update({
        where: { id: report.id },
        data: { summaryData },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          generatedBy: { select: { id: true, fullName: true } },
        },
      });
    }
    return report;
  },

  async getProjectManagerReceivedReports(userId) {
    const [directProjects, staffAssignments] = await Promise.all([
      prisma.project.findMany({
        where: { projectManagerId: userId, archivedAt: null },
        select: { id: true },
      }),
      prisma.projectStaffAssignment.findMany({
        where: { userId, role: "PROJECT_MANAGER", status: "ACTIVE" },
        select: { projectId: true },
      }),
    ]);

    const pmProjectIds = Array.from(
      new Set([
        ...directProjects.map((p) => p.id),
        ...staffAssignments.map((sa) => sa.projectId),
      ])
    );
    if (pmProjectIds.length === 0) return [];

    const reports = await prisma.generatedReport.findMany({
      where: { projectId: { in: pmProjectIds } },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, location: true } },
        generatedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return reports.filter((r) => {
      const recips = r.summaryData?.recipients;
      if (!Array.isArray(recips) || recips.length === 0) return true;
      return recips.some((rc) => rc.userId === userId || rc.role === "PROJECT_MANAGER");
    });
  },
};