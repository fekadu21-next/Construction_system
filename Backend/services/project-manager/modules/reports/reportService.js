import { pmReportRepository, pmDashboardRepository } from "../../../../repositories/project-manager/index.js";

export const pmReportService = {
  /**
   * Backward-compatible performance reports
   */
  async getPerformanceReports(managerId, userRole = "PROJECT_MANAGER") {
    if (!managerId) {
      const error = new Error("User ID is required");
      error.statusCode = 401;
      throw error;
    }
    return pmReportRepository.getAnalyticsOverview(managerId, userRole, {});
  },

  /**
   * Complete Analytics Overview
   */
  async getAnalyticsOverview(userId, userRole, query = {}) {
    return pmReportRepository.getAnalyticsOverview(userId, userRole, query);
  },

  /**
   * Project Progress Analytics
   */
  async getProjectProgress(userId, userRole, query = {}) {
    return pmReportRepository.getProjectProgress(userId, userRole, query);
  },

  /**
   * Material Reports
   */
  async getMaterialReports(userId, userRole, query = {}) {
    return pmReportRepository.getMaterialReports(userId, userRole, query);
  },

  /**
   * Workforce Reports
   */
  async getWorkforceReports(userId, userRole, query = {}) {
    return pmReportRepository.getWorkforceReports(userId, userRole, query);
  },

  /**
   * Financial Reports
   */
  async getFinancialReports(userId, userRole, query = {}) {
    return pmReportRepository.getFinancialReports(userId, userRole, query);
  },

  /**
   * Generated Reports List
   */
  async getGeneratedReports(userId, userRole, query = {}) {
    return pmReportRepository.getGeneratedReports(userId, userRole, query);
  },

  /**
   * Generate a new Report
   */
  async generateReport(userId, userRole, reportInput) {
    if (!reportInput.title || !reportInput.reportType) {
      const error = new Error("Report title and type are required");
      error.statusCode = 400;
      throw error;
    }

    // Compile dynamic snapshot based on reportType
    let snapshot = {};
    if (reportInput.reportType.includes("Progress") || reportInput.reportType.includes("Schedule")) {
      snapshot = await pmReportRepository.getProjectProgress(userId, userRole, {
        projectId: reportInput.projectId,
      });
    } else if (reportInput.reportType.includes("Material")) {
      snapshot = await pmReportRepository.getMaterialReports(userId, userRole, {
        projectId: reportInput.projectId,
      });
    } else if (reportInput.reportType.includes("Workforce") || reportInput.reportType.includes("Attendance")) {
      snapshot = await pmReportRepository.getWorkforceReports(userId, userRole, {
        projectId: reportInput.projectId,
      });
    } else if (reportInput.reportType.includes("Financial") || reportInput.reportType.includes("Budget")) {
      snapshot = await pmReportRepository.getFinancialReports(userId, userRole, {
        projectId: reportInput.projectId,
      });
    } else {
      // Comprehensive Project Report
      const [overview, progress, financials, materials, workforce] = await Promise.all([
        pmReportRepository.getAnalyticsOverview(userId, userRole, { projectId: reportInput.projectId }),
        pmReportRepository.getProjectProgress(userId, userRole, { projectId: reportInput.projectId }),
        pmReportRepository.getFinancialReports(userId, userRole, { projectId: reportInput.projectId }),
        pmReportRepository.getMaterialReports(userId, userRole, { projectId: reportInput.projectId }),
        pmReportRepository.getWorkforceReports(userId, userRole, { projectId: reportInput.projectId }),
      ]);
      snapshot = { overview, progress, financials, materials, workforce };
    }

    const payload = {
      ...reportInput,
      summaryData: snapshot,
    };

    return pmReportRepository.createGeneratedReport(userId, payload);
  },

  /**
   * Get single report
   */
  async getReportById(userId, userRole, reportId) {
    return pmReportRepository.getReportById(userId, userRole, reportId);
  },

  /**
   * Delete report
   */
  async deleteReport(userId, userRole, reportId) {
    return pmReportRepository.deleteGeneratedReport(userId, userRole, reportId);
  },
};
