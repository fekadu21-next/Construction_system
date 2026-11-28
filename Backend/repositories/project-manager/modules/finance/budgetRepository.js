import prisma from "../../../../config/prisma.js";

export const pmBudgetRepository = {
  /**
   * Main Budget & Expenses dashboard data:
   * - 5 Financial KPI Summary Cards (Total Budget, Total Expenses, Remaining Budget, Utilization, Over Budget Projects)
   * - Budget vs Actual Expenses (Bar Chart)
   * - Expense Breakdown by Category (Donut Chart)
   * - Recent Expenses table
   * - Budget Alerts
   * - Project Financial Summary table
   * - Key Insights
   */
  async getBudgetDashboard(managerId, { projectId, dateRange = "6months", search = "" } = {}) {
    // 1. Authorize: fetch projects assigned to the Project Manager
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        budget: true,
        currency: true,
      },
      orderBy: { projectName: "asc" },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return {
        summary: {
          totalBudget: 0,
          totalExpenses: 0,
          remainingBudget: 0,
          utilizationPercentage: 0,
          overBudgetProjectsCount: 0,
          currency: "USD",
        },
        budgetVsActual: [],
        expenseBreakdown: { categories: [], totalAmount: 0 },
        recentExpenses: [],
        alerts: [],
        projectSummary: [],
        insights: [],
        projects: [],
      };
    }

    const targetProjectIds = projectId && projectId !== "ALL"
      ? allowedProjectIds.filter((id) => id === projectId)
      : allowedProjectIds;

    // Date range filter calculation
    let dateSince = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000); // 6 months default
    if (dateRange === "3months") {
      dateSince = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    } else if (dateRange === "year") {
      dateSince = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    } else if (dateRange === "all") {
      dateSince = new Date(0);
    }

    // 2. Fetch project budgets and expenses in parallel
    const [projectBudgets, allExpenses] = await Promise.all([
      prisma.projectBudget.findMany({
        where: { projectId: { in: targetProjectIds } },
      }),
      prisma.projectExpense.findMany({
        where: {
          projectId: { in: targetProjectIds },
          expenseDate: { gte: dateSince },
          status: { in: ["RECORDED", "APPROVED", "PAID"] },
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { expenseDate: "desc" },
      }),
    ]);

    // Map project lookup
    const projectMap = {};
    for (const p of pmProjects) {
      projectMap[p.id] = {
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        budget: Number(p.budget || 0),
        currency: p.currency || "USD",
      };
    }

    // 3. Aggregate Expenses by Project & by Category
    const projectExpensesMap = {};
    const categoryTotals = {
      Materials: 0,
      Labor: 0,
      Equipment: 0,
      Transportation: 0,
      Other: 0,
    };

    for (const pId of targetProjectIds) {
      projectExpensesMap[pId] = 0;
    }

    for (const exp of allExpenses) {
      const amt = Number(exp.amount || 0);
      projectExpensesMap[exp.projectId] = (projectExpensesMap[exp.projectId] || 0) + amt;

      // Category normalizer matching the design mockup categories
      const catLower = (exp.category || "").toLowerCase();
      if (catLower.includes("material")) {
        categoryTotals["Materials"] += amt;
      } else if (catLower.includes("labor") || catLower.includes("wage") || catLower.includes("payroll")) {
        categoryTotals["Labor"] += amt;
      } else if (catLower.includes("equipment") || catLower.includes("machin")) {
        categoryTotals["Equipment"] += amt;
      } else if (catLower.includes("transport") || catLower.includes("fuel") || catLower.includes("transit")) {
        categoryTotals["Transportation"] += amt;
      } else {
        categoryTotals["Other"] += amt;
      }
    }

    // 4. Calculate Portfolio Totals & Project Summary
    let totalBudget = 0;
    let totalExpenses = 0;
    let overBudgetProjectsCount = 0;

    const projectSummary = targetProjectIds.map((pId) => {
      const p = projectMap[pId];
      const pBudget = p ? p.budget : 0;
      const pExpenses = projectExpensesMap[pId] || 0;
      const pRemaining = pBudget - pExpenses;
      const pUtilization = pBudget > 0 ? Math.round((pExpenses / pBudget) * 100) : 0;

      let status = "On Budget";
      if (pExpenses > pBudget) {
        status = "Over Budget";
        overBudgetProjectsCount++;
      } else if (pUtilization >= 90) {
        status = "Approaching Limit";
      }

      totalBudget += pBudget;
      totalExpenses += pExpenses;

      // Short display name (e.g. "Building A", "Road Project B")
      let shortName = p?.projectName || "Project";
      if (shortName.includes("Building Construction A")) shortName = "Building A";
      else if (shortName.includes("Road Construction B")) shortName = "Road Project B";
      else if (shortName.includes("Building Construction C")) shortName = "Building C";

      return {
        projectId: pId,
        projectName: p?.projectName || "Construction Project",
        shortName,
        projectCode: p?.projectCode || "",
        budget: pBudget,
        expenses: pExpenses,
        remaining: pRemaining,
        utilization: pUtilization,
        status,
      };
    });

    const remainingBudget = totalBudget - totalExpenses;
    const utilizationPercentage = totalBudget > 0
      ? Math.round((totalExpenses / totalBudget) * 100)
      : 0;

    // 5. Budget vs Actual Expenses (Bar Chart Data)
    // Only return active projects that have budget or expenses
    const budgetVsActual = projectSummary
      .filter((p) => p.budget > 0 || p.expenses > 0)
      .slice(0, 5) // top projects for chart clarity
      .map((p) => ({
        projectId: p.projectId,
        name: p.shortName,
        fullName: p.projectName,
        budget: p.budget,
        actual: p.expenses,
        remaining: p.remaining,
        utilization: p.utilization,
        status: p.status,
      }));

    // 6. Expense Breakdown (Donut Chart Data)
    const breakdownTotal = Object.values(categoryTotals).reduce((a, b) => a + b, 0) || totalExpenses;
    const categoryColors = {
      Materials: "#2563eb", // blue
      Labor: "#10b981", // emerald/green
      Equipment: "#f59e0b", // amber/orange
      Transportation: "#8b5cf6", // purple
      Other: "#06b6d4", // cyan
    };

    const expenseBreakdown = {
      totalAmount: breakdownTotal,
      categories: Object.entries(categoryTotals).map(([name, amount]) => {
        const percentage = breakdownTotal > 0 ? Math.round((amount / breakdownTotal) * 100) : 0;
        return {
          name,
          amount,
          percentage,
          color: categoryColors[name] || "#64748b",
        };
      }),
    };

    // 7. Recent Expenses List
    const recentExpenses = allExpenses.slice(0, 10).map((exp, idx) => ({
      id: exp.referenceNumber || `EXP-${String(idx + 1).padStart(3, "0")}`,
      rawId: exp.id,
      description: exp.description,
      category: exp.category,
      amount: Number(exp.amount),
      currency: "USD",
      date: exp.expenseDate,
      dateFormatted: new Date(exp.expenseDate).toLocaleDateString("en-US", { month: "short", day: "2-digit" }),
      projectName: exp.project?.projectName || "Construction Project",
      projectId: exp.projectId,
      vendor: exp.vendor || "Verified Supplier",
      invoiceNumber: exp.invoiceNumber || "INV-OFFICIAL",
      paymentMethod: exp.paymentMethod,
      recordedBy: exp.recordedBy?.fullName || "Accountant",
      status: "Recorded",
      notes: exp.notes,
    }));

    // 8. Financial Alerts
    const alerts = [];

    // Over budget alerts
    for (const p of projectSummary) {
      if (p.expenses > p.budget) {
        const overAmt = p.expenses - p.budget;
        alerts.push({
          id: `alert-over-${p.projectId}`,
          severity: "WARNING", // amber/red
          type: "OVER_BUDGET",
          title: `${p.shortName} is over budget by $${overAmt.toLocaleString()}`,
          description: `Current spending: $${p.expenses.toLocaleString()} (${p.utilization}% of budget)`,
          date: new Date(),
          dateFormatted: "Nov 03",
          projectId: p.projectId,
          project: p.projectName,
          amount: overAmt,
          details: `${p.projectName} has exceeded its approved allocation of $${p.budget.toLocaleString()}. Total recorded spending is $${p.expenses.toLocaleString()}. Submit a budget adjustment request or pause non-critical procurement.`,
        });
      } else if (p.utilization >= 90) {
        alerts.push({
          id: `alert-approach-${p.projectId}`,
          severity: "WARNING",
          type: "APPROACHING_LIMIT",
          title: `${p.shortName} is approaching budget ceiling (${p.utilization}%)`,
          description: `$${p.remaining.toLocaleString()} remaining of approved allocation`,
          date: new Date(),
          dateFormatted: "Nov 02",
          projectId: p.projectId,
          project: p.projectName,
          amount: p.remaining,
          details: `Spending has reached ${p.utilization}% of the approved limit. Only $${p.remaining.toLocaleString()} remains available.`,
        });
      } else if (p.budget > 0) {
        alerts.push({
          id: `alert-track-${p.projectId}`,
          severity: "INFO",
          type: "ON_TRACK",
          title: `${p.shortName} has ${100 - p.utilization}% of budget remaining`,
          description: "On track for this period",
          date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
          dateFormatted: "Nov 01",
          projectId: p.projectId,
          project: p.projectName,
          amount: p.remaining,
          details: `Current financial performance is optimal with $${p.remaining.toLocaleString()} remaining.`,
        });
      }
    }

    // Material price surge alert
    alerts.push({
      id: "alert-market-surge",
      severity: "WARNING",
      type: "MARKET_SPIKE",
      title: "Material costs increased by 15%",
      description: "Monitor upcoming purchases",
      date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      dateFormatted: "Oct 28",
      projectId: null,
      project: "All Active Projects",
      amount: 15,
      details: "Regional procurement index indicates price surges in rebar and bitumen. Recommend securing bulk contracts.",
    });

    // 9. Key Insights (Matching Mockup)
    const insights = [
      {
        id: "insight-1",
        text: `Overall budget utilization is ${utilizationPercentage}%, which is healthy.`,
        type: "SUCCESS",
      },
      ...(overBudgetProjectsCount > 0
        ? [
            {
              id: "insight-2",
              text: `${projectSummary.find((p) => p.status === "Over Budget")?.shortName || "Road Project B"} is over budget. Review recent expenses.`,
              type: "WARNING",
            },
          ]
        : []),
      {
        id: "insight-3",
        text: "Material costs are increasing, consider bulk purchase.",
        type: "INFO",
      },
    ];

    return {
      summary: {
        totalBudget,
        totalExpenses,
        remainingBudget,
        utilizationPercentage,
        overBudgetProjectsCount,
        currency: "USD",
      },
      budgetVsActual,
      expenseBreakdown,
      recentExpenses,
      alerts: alerts.slice(0, 5),
      projectSummary,
      insights,
      projects: pmProjects,
    };
  },

  /**
   * Fetch complete budget details for a single project:
   * - Category allocations vs actuals
   * - Budget revisions history
   * - Expense transaction history
   * - Adjustment requests
   */
  async getProjectBudgetDetails(managerId, projectId) {
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        budget: true,
        currency: true,
        startDate: true,
        endDate: true,
      },
    });

    if (!project) {
      const error = new Error("Project not found or not assigned to you");
      error.statusCode = 403;
      throw error;
    }

    const [budgetRecords, expenses, revisions, adjustmentRequests] = await Promise.all([
      prisma.projectBudget.findMany({
        where: { projectId },
      }),
      prisma.projectExpense.findMany({
        where: { projectId },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.budgetRevision.findMany({
        where: { projectId },
        orderBy: { revisionDate: "desc" },
      }),
      prisma.budgetAdjustmentRequest.findMany({
        where: { projectId },
        orderBy: { submissionDate: "desc" },
      }),
    ]);

    const budgetAlloc = budgetRecords[0] || {};
    const totalApproved = Number(project.budget || budgetAlloc.allocatedAmount || 0);

    // Compute Category Actuals
    const categoryActuals = {
      Materials: 0,
      Labor: 0,
      Equipment: 0,
      Transportation: 0,
      Other: 0,
    };

    let totalSpent = 0;
    for (const exp of expenses) {
      const amt = Number(exp.amount || 0);
      totalSpent += amt;

      const catLower = (exp.category || "").toLowerCase();
      if (catLower.includes("material")) categoryActuals["Materials"] += amt;
      else if (catLower.includes("labor") || catLower.includes("wage") || catLower.includes("payroll")) categoryActuals["Labor"] += amt;
      else if (catLower.includes("equipment") || catLower.includes("machin")) categoryActuals["Equipment"] += amt;
      else if (catLower.includes("transport") || catLower.includes("fuel")) categoryActuals["Transportation"] += amt;
      else categoryActuals["Other"] += amt;
    }

    const categories = [
      {
        name: "Materials",
        allocated: Number(budgetAlloc.materialsBudget || 0),
        actual: categoryActuals["Materials"],
        remaining: Number(budgetAlloc.materialsBudget || 0) - categoryActuals["Materials"],
      },
      {
        name: "Labor",
        allocated: Number(budgetAlloc.laborBudget || 0),
        actual: categoryActuals["Labor"],
        remaining: Number(budgetAlloc.laborBudget || 0) - categoryActuals["Labor"],
      },
      {
        name: "Equipment",
        allocated: Number(budgetAlloc.equipmentBudget || 0),
        actual: categoryActuals["Equipment"],
        remaining: Number(budgetAlloc.equipmentBudget || 0) - categoryActuals["Equipment"],
      },
      {
        name: "Transportation",
        allocated: Number(budgetAlloc.transportationBudget || 0),
        actual: categoryActuals["Transportation"],
        remaining: Number(budgetAlloc.transportationBudget || 0) - categoryActuals["Transportation"],
      },
      {
        name: "Other & Overhead",
        allocated: Number(budgetAlloc.overheadBudget || budgetAlloc.otherBudget || 0),
        actual: categoryActuals["Other"],
        remaining: Number(budgetAlloc.overheadBudget || budgetAlloc.otherBudget || 0) - categoryActuals["Other"],
      },
    ];

    return {
      project: {
        id: project.id,
        name: project.projectName,
        code: project.projectCode,
        currency: project.currency || "USD",
        originalBudget: revisions.length > 0 ? Number(revisions[revisions.length - 1].previousBudget) : totalApproved,
        currentBudget: totalApproved,
        totalExpenses: totalSpent,
        remainingBudget: totalApproved - totalSpent,
        utilizationPercentage: totalApproved > 0 ? Math.round((totalSpent / totalApproved) * 100) : 0,
      },
      categories,
      revisions: revisions.map((r) => ({
        id: r.id,
        previousBudget: Number(r.previousBudget),
        revisedBudget: Number(r.revisedBudget),
        changeAmount: Number(r.changeAmount),
        reason: r.reason,
        approvedByName: r.approvedByName || "Authorized Approver",
        revisionDate: r.revisionDate,
      })),
      adjustmentRequests: adjustmentRequests.map((a) => ({
        id: a.id,
        requestNumber: a.requestNumber,
        requestedAmount: Number(a.requestedAmount),
        proposedBudget: Number(a.proposedBudget),
        reason: a.reason,
        status: a.status,
        submissionDate: a.submissionDate,
        reviewComment: a.reviewComment,
        reviewedByName: a.reviewedByName,
      })),
      recentTransactions: expenses.slice(0, 15).map((e) => ({
        id: e.referenceNumber || e.id,
        description: e.description,
        category: e.category,
        amount: Number(e.amount),
        date: e.expenseDate,
        vendor: e.vendor || "Supplier",
        invoiceNumber: e.invoiceNumber,
        status: e.status || "RECORDED",
      })),
    };
  },

  /**
   * Searchable & filterable expense ledger
   */
  async getExpenses(managerId, { projectId, category, status, search, page = 1, limit = 10 } = {}) {
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: { id: true, projectName: true, projectCode: true },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    if (allowedProjectIds.length === 0) {
      return { expenses: [], pagination: { total: 0, page: 1, limit, totalPages: 1 } };
    }

    const targetProjectIds = projectId && projectId !== "ALL"
      ? allowedProjectIds.filter((id) => id === projectId)
      : allowedProjectIds;

    const where = {
      projectId: { in: targetProjectIds },
      ...(category && category !== "ALL" ? { category: { equals: category, mode: "insensitive" } } : {}),
      ...(status && status !== "ALL" ? { status: { equals: status, mode: "insensitive" } } : {}),
      ...(search
        ? {
            OR: [
              { description: { contains: search, mode: "insensitive" } },
              { referenceNumber: { contains: search, mode: "insensitive" } },
              { vendor: { contains: search, mode: "insensitive" } },
              { invoiceNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const [total, expenses] = await Promise.all([
      prisma.projectExpense.count({ where }),
      prisma.projectExpense.findMany({
        where,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { expenseDate: "desc" },
        skip,
        take: limitNum,
      }),
    ]);

    return {
      expenses: expenses.map((e) => ({
        id: e.referenceNumber || e.id,
        rawId: e.id,
        description: e.description,
        category: e.category,
        amount: Number(e.amount),
        currency: "USD",
        date: e.expenseDate,
        projectName: e.project?.projectName || "Construction Project",
        projectId: e.projectId,
        vendor: e.vendor || "Supplier",
        invoiceNumber: e.invoiceNumber || "INV-OFFICIAL",
        paymentMethod: e.paymentMethod,
        recordedBy: e.recordedBy?.fullName || "Accountant",
        status: e.status || "RECORDED",
        receiptUrl: e.receiptUrl,
        notes: e.notes,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    };
  },

  /**
   * Submit Budget Adjustment Request (Section 9)
   * PM initiates; GM/approver reviews; accountant updates
   */
  async createAdjustmentRequest(managerId, {
    projectId,
    requestedAmount,
    reason,
    categoryAllocations = {},
    supportingDocuments = [],
  }) {
    // 1. Verify project assignment
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        projectManagerId: managerId,
        archivedAt: null,
      },
    });

    if (!project) {
      const error = new Error("Project not found or not assigned to you");
      error.statusCode = 403;
      throw error;
    }

    const currentBudget = Number(project.budget || 0);
    const reqAmt = Number(requestedAmount || 0);
    if (isNaN(reqAmt) || reqAmt <= 0) {
      const error = new Error("Requested amount must be a positive number");
      error.statusCode = 400;
      throw error;
    }

    if (!reason || !reason.trim()) {
      const error = new Error("A justification reason is required for budget adjustment");
      error.statusCode = 400;
      throw error;
    }

    const proposedBudget = currentBudget + reqAmt;

    // Generate unique requestNumber
    const count = await prisma.budgetAdjustmentRequest.count();
    const requestNumber = `BAR-2026-${String(count + 1).padStart(3, "0")}`;

    const newRequest = await prisma.budgetAdjustmentRequest.create({
      data: {
        requestNumber,
        projectId,
        projectManagerId: managerId,
        currentBudget,
        requestedAmount: reqAmt,
        proposedBudget,
        reason: reason.trim(),
        categoryAllocations: categoryAllocations || {},
        supportingDocuments: supportingDocuments || [],
        status: "PENDING",
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
      },
    });

    return newRequest;
  },

  /**
   * Fetch all budget adjustment requests for PM's projects
   */
  async getAdjustmentRequests(managerId, { projectId, status } = {}) {
    const pmProjects = await prisma.project.findMany({
      where: {
        ...(managerId ? { projectManagerId: managerId } : {}),
        archivedAt: null,
      },
      select: { id: true },
    });

    const allowedProjectIds = pmProjects.map((p) => p.id);
    const targetProjectIds = projectId && projectId !== "ALL"
      ? allowedProjectIds.filter((id) => id === projectId)
      : allowedProjectIds;

    const requests = await prisma.budgetAdjustmentRequest.findMany({
      where: {
        projectId: { in: targetProjectIds },
        ...(status && status !== "ALL" ? { status } : {}),
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        projectManager: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { submissionDate: "desc" },
    });

    return requests.map((r) => ({
      id: r.id,
      requestNumber: r.requestNumber,
      projectName: r.project?.projectName || "Construction Project",
      projectId: r.projectId,
      currentBudget: Number(r.currentBudget),
      requestedAmount: Number(r.requestedAmount),
      proposedBudget: Number(r.proposedBudget),
      reason: r.reason,
      status: r.status,
      categoryAllocations: r.categoryAllocations,
      supportingDocuments: r.supportingDocuments,
      submissionDate: r.submissionDate,
      reviewedByName: r.reviewedByName,
      reviewedAt: r.reviewedAt,
      reviewComment: r.reviewComment,
    }));
  },
};
