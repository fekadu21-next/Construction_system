import prisma from "../../config/prisma.js";
import { hrService } from "../../services/hr/hrService.js";

export const hrController = {
  async getApprovedResourceRequests(req, res) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT
          i.id AS "itemId",
          rr.id AS "requestId",
          rr."requestNumber",
          rr."projectId",
          rr."activityId",
          rr.reason,
          rr.status AS "requestStatus",
          rr."reviewNotes",
          rr."reviewedAt",
          rr."createdAt",
          i.type,
          i."resourceId",
          i."resourceName",
          i.unit,
          i."requestedQuantity",
          i."approvedQuantity",
          i.status AS "itemStatus",
          p."projectName",
          p."projectCode",
          a.title AS "activityTitle",
          req_user."fullName" AS "requestedByName",
          rev_user."fullName" AS "reviewedByName",
          COALESCE((
            SELECT SUM(wri."assignedQuantity")::int
            FROM worker_requests wr
            JOIN worker_request_items wri ON wri."workerRequestId" = wr.id
            WHERE wr."projectId" = rr."projectId"
              AND (wr.description LIKE '%' || rr."requestNumber" || '%' OR wr.justification LIKE '%' || rr."requestNumber" || '%')
              AND UPPER(REPLACE(wri.trade, '_', ' ')) = UPPER(REGEXP_REPLACE(TRIM(i."resourceName"), 's$', '', 'i'))
          ), 0) AS "wrAssignedQuantity",
          COALESCE((
            SELECT COUNT(*)::int
            FROM project_assignments pa
            WHERE pa."projectId" = rr."projectId"
              AND pa.status = 'ACTIVE'
              AND pa.notes LIKE '%' || rr."requestNumber" || '%'
              AND (
                UPPER(REPLACE(COALESCE(pa."jobRole", ''), '_', ' ')) = UPPER(TRIM(i."resourceName"))
                OR UPPER(REGEXP_REPLACE(REPLACE(COALESCE(pa."jobRole", ''), '_', ' '), 's$', '', 'i')) = UPPER(REGEXP_REPLACE(TRIM(i."resourceName"), 's$', '', 'i'))
              )
          ), 0) AS "paAssignedQuantity"
        FROM resource_request_items i
        JOIN resource_requests rr ON rr.id = i."resourceRequestId"
        JOIN projects p ON p.id = rr."projectId"
        LEFT JOIN activities a ON a.id = rr."activityId"
        LEFT JOIN users req_user ON req_user.id = rr."requestedById"
        LEFT JOIN users rev_user ON rev_user.id = rr."reviewedById"
        WHERE i.type = 'WORKFORCE'
          AND i.status IN ('APPROVED', 'PARTIALLY_APPROVED')
          AND COALESCE(i."approvedQuantity", 0) > 0
          AND p."archivedAt" IS NULL
        ORDER BY rr."reviewedAt" DESC NULLS LAST, rr."createdAt" DESC
        LIMIT 100
      `;
      res.json({
        success: true,
        data: rows.map((r) => {
          const approvedQty = Number(r.approvedQuantity || 0);
          const assignedQty = Math.max(Number(r.wrAssignedQuantity || 0), Number(r.paAssignedQuantity || 0));
          const hrStatus =
            approvedQty > 0 && assignedQty >= approvedQty
              ? "APPROVED"
              : assignedQty > 0
              ? "PARTIALLY_ASSIGNED"
              : "PENDING";
          return {
            ...r,
            requestedQuantity: Number(r.requestedQuantity || 0),
            approvedQuantity: approvedQty,
            assignedQuantity: assignedQty,
            hrStatus,
          };
        }),
      });
    } catch (error) {
      console.error("Get HR approved resource requests error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch approved workforce resource requests",
      });
    }
  },

  async getHRMetrics(req, res, next) {
    try {
      const metrics = await hrService.getHRMetrics();
      res.json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      console.error("Get HR metrics error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch HR metrics",
      });
    }
  },

  async getNextEmployeeCode(req, res, next) {
    try {
      const code = await hrService.generateNextEmployeeCode();
      res.json({
        success: true,
        data: { nextCode: code },
      });
    } catch (error) {
      console.error("Get next employee code error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to generate employee code",
      });
    }
  },

  async getSystemUsers(req, res, next) {
    try {
      const users = await hrService.getSystemUsersForImport();
      res.json({
        success: true,
        data: users,
      });
    } catch (error) {
      console.error("Get system users error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch system users for workforce import",
      });
    }
  },

  async getNextSystemUserCode(req, res, next) {
    try {
      const employeeCode = await hrService.generateNextEmployeeCode();
      res.json({ success: true, data: { employeeCode } });
    } catch (error) {
      console.error("Generate next employee code error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to generate employee ID",
      });
    }
  },

  async registerSystemUser(req, res, next) {
    try {
      const result = await hrService.registerSystemUser(req.body || {}, req.userId);
      res.status(201).json({
        success: true,
        data: result,
        message: `System user "${result.fullName}" registered successfully`,
      });
    } catch (error) {
      const status = error.statusCode || 400;
      console.error("Register system user error:", error);
      res.status(status).json({
        success: false,
        message: error.message || "Failed to register system user",
      });
    }
  },

  async assignProjectsToSystemUser(req, res, next) {
    try {
      const { id } = req.params;
      const { projectIds, notes } = req.body || {};
      const actorId = req.userId;
      const result = await hrService.assignProjectsToSystemUser(id, { projectIds, notes }, actorId);
      res.json({
        success: true,
        data: result,
        message: "Project assignments updated successfully",
      });
    } catch (error) {
      console.error("Assign projects to system user error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Failed to update project assignments for system user",
      });
    }
  },

  async getAccountantAssignments(req, res, next) {
    try {
      const data = await hrService.getAccountantAssignments();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get accountant assignments error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Unable to fetch accountant assignments",
      });
    }
  },

  async assignAccountantProjects(req, res, next) {
    try {
      const { accountantId, projectIds, notes } = req.body || {};
      const result = await hrService.assignAccountantProjects(
        { accountantId, projectIds, notes },
        req.userId
      );
      res.json({
        success: true,
        data: result,
        message: "Accountant project assignments updated successfully",
      });
    } catch (error) {
      console.error("Assign accountant projects error:", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to assign projects to accountant",
      });
    }
  },

  async reassignProjectAccountant(req, res, next) {
    try {
      const { projectId, accountantId, notes } = req.body || {};
      const result = await hrService.reassignProjectAccountant(
        { projectId, accountantId, notes },
        req.userId
      );
      res.json({
        success: true,
        data: result,
        message: "Project accountant reassigned successfully",
      });
    } catch (error) {
      console.error("Reassign project accountant error:", error);
      res.status(400).json({
        success: false,
        message: error.message || "Failed to reassign project accountant",
      });
    }
  },

  async importUsersToEmployees(req, res, next) {
    try {
      const actorId = req.userId;
      const { userIds } = req.body || {};
      const result = await hrService.importUsersToEmployees(actorId, userIds);

      res.status(200).json({
        success: true,
        data: result,
        message: result.importedCount > 0
          ? `Successfully imported ${result.importedCount} user(s) into workforce roster.`
          : `No new users were imported (${result.skippedCount} already exist in workforce).`,
      });
    } catch (error) {
      console.error("Import users to workforce error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Failed to import users to employee table",
      });
    }
  },

  async getEmployees(req, res, next) {
    try {
      const {
        page,
        limit,
        search,
        trade,
        employmentType,
        status,
        assignedProjectId,
        sortBy,
        sortOrder,
      } = req.query;

      const result = await hrService.getEmployees({
        page,
        limit,
        search,
        trade,
        employmentType,
        status,
        assignedProjectId,
        sortBy,
        sortOrder,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get employees error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch workforce roster",
      });
    }
  },

  async getEmployeeById(req, res, next) {
    try {
      const { id } = req.params;
      const employee = await hrService.getEmployeeById(id);

      res.json({
        success: true,
        data: employee,
      });
    } catch (error) {
      if (error.message === "Employee not found") {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }
      console.error("Get employee by ID error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch employee details",
      });
    }
  },

  async createEmployee(req, res, next) {
    try {
      const actorId = req.userId;
      const employee = await hrService.createEmployee(req.body, actorId);

      res.status(201).json({
        success: true,
        data: employee,
        message: "Employee registered successfully",
      });
    } catch (error) {
      if (
        error.message === "Employee code already exists" ||
        error.message === "Assigned project not found"
      ) {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }
      if (error.message?.includes("numeric field overflow") || error.code === "22003") {
        return res.status(400).json({
          success: false,
          message: "Daily wage rate or monthly salary exceeds the allowed system limit.",
        });
      }
      console.error("Create employee error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Unable to register employee",
      });
    }
  },

  async updateEmployee(req, res, next) {
    try {
      const { id } = req.params;
      const actorId = req.userId;
      const updated = await hrService.updateEmployee(id, req.body, actorId);

      res.json({
        success: true,
        data: updated,
        message: "Employee details updated successfully",
      });
    } catch (error) {
      if (error.message === "Employee not found") {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }
      return res.status(400).json({
        success: false,
        message: error.message || "Unable to update employee",
      });
    }
  },

  async approveEmployee(req, res, next) {
    try {
      const { id } = req.params;
      const actorId = req.userId;
      const approved = await hrService.approveDailyWorker(id, actorId);

      res.json({
        success: true,
        data: approved,
        message: `Worker ${approved.fullName} (${approved.employeeCode}) approved successfully`,
      });
    } catch (error) {
      console.error("Approve employee error:", error);
      if (error.message === "Employee not found") {
        return res.status(404).json({ success: false, message: "Employee not found" });
      }
      return res.status(400).json({
        success: false,
        message: error.message || "Unable to approve employee",
      });
    }
  },

  async rejectEmployee(req, res, next) {
    try {
      const { id } = req.params;
      const actorId = req.userId;
      const { reason } = req.body || {};
      const rejected = await hrService.rejectDailyWorker(id, reason, actorId);

      res.json({
        success: true,
        data: rejected,
        message: `Worker registration rejected`,
      });
    } catch (error) {
      if (error.message === "Employee not found") {
        return res.status(404).json({ success: false, message: "Employee not found" });
      }
      return res.status(400).json({
        success: false,
        message: error.message || "Unable to reject employee",
      });
    }
  },

  async deleteEmployee(req, res, next) {
    try {
      const { id } = req.params;
      const actorId = req.userId;
      await hrService.deleteEmployee(id, actorId);

      res.json({
        success: true,
        message: "Employee removed successfully",
      });
    } catch (error) {
      if (error.message === "Employee not found") {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }
      console.error("Delete employee error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to delete employee",
      });
    }
  },

  async recordAttendance(req, res, next) {
    try {
      const { date, projectId, records, saveAction } = req.body;
      const actorId = req.userId;
      const userRole = req.userRole;

      const result = await hrService.recordDailyAttendance(date, projectId, records, actorId, userRole, saveAction);

      res.json({
        success: true,
        data: result,
        message: `Attendance saved for ${result.count} worker(s) (${result.approvalStatus})`,
      });
    } catch (error) {
      console.error("Record attendance error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Unable to record site attendance",
      });
    }
  },

  async getDailyAttendance(req, res, next) {
    try {
      const { date, projectId } = req.query;
      const targetDate = date || new Date().toISOString().split("T")[0];

      const result = await hrService.getDailyAttendance(targetDate, projectId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get daily attendance error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch attendance records",
      });
    }
  },

  async submitDailyAttendance(req, res, next) {
    try {
      const { date, projectId } = req.body;
      const actorId = req.userId;

      const result = await hrService.submitDailyAttendance(date, projectId, actorId);

      res.json({
        success: true,
        data: result,
        message: `Attendance sheet for ${date} submitted for review`,
      });
    } catch (error) {
      console.error("Submit attendance error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Unable to submit attendance sheet",
      });
    }
  },

  async reviewDailyAttendance(req, res, next) {
    try {
      const { date, projectId, status, reviewerNote } = req.body;
      const actorId = req.userId;

      const result = await hrService.reviewDailyAttendance(date, projectId, { status, reviewerNote }, actorId);

      res.json({
        success: true,
        data: result,
        message: `Attendance sheet for ${date} marked as ${status.toLowerCase()}`,
      });
    } catch (error) {
      console.error("Review attendance error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Unable to review attendance sheet",
      });
    }
  },

  async updateSingleAttendance(req, res, next) {
    try {
      const { id } = req.params;
      const actorId = req.userId;
      const userRole = req.userRole;

      const updated = await hrService.updateSingleAttendance(id, req.body, actorId, userRole);

      res.json({
        success: true,
        data: updated,
        message: "Attendance entry updated successfully",
      });
    } catch (error) {
      if (error.message === "Attendance record not found") {
        return res.status(404).json({ success: false, message: error.message });
      }
      if (error.message.includes("Only HR Managers")) {
        return res.status(403).json({ success: false, message: error.message });
      }
      console.error("Update single attendance error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Unable to update attendance record",
      });
    }
  },

  async getAttendanceDashboard(req, res, next) {
    try {
      const { date, projectId } = req.query;
      const data = await hrService.getAttendanceDashboard({ date, projectId });

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("Get attendance dashboard error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to load attendance dashboard data",
      });
    }
  },

  async getAttendanceHistory(req, res, next) {
    try {
      const result = await hrService.getAttendanceHistory(req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get attendance history error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch attendance history",
      });
    }
  },

  async getWorkerAttendance(req, res, next) {
    try {
      const { workerId } = req.params;
      const result = await hrService.getWorkerAttendance(workerId, req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      if (error.message === "Worker not found") {
        return res.status(404).json({ success: false, message: error.message });
      }
      console.error("Get worker attendance error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch worker attendance history",
      });
    }
  },

  async getAttendanceReports(req, res, next) {
    try {
      const result = await hrService.getAttendanceReports(req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get attendance reports error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to generate attendance reports",
      });
    }
  },

  async getLeaveRequests(req, res, next) {
    try {
      const { page, limit, status, employeeId } = req.query;
      const result = await hrService.getLeaveRequests({
        page,
        limit,
        status,
        employeeId,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get leave requests error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch leave requests",
      });
    }
  },

  async submitLeaveRequest(req, res, next) {
    try {
      const actorId = req.userId;
      const leave = await hrService.submitLeaveRequest(req.body, actorId);

      res.status(201).json({
        success: true,
        data: leave,
        message: "Leave application submitted successfully",
      });
    } catch (error) {
      if (error.message === "Employee not found") {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }
      console.error("Submit leave request error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to submit leave request",
      });
    }
  },

  async reviewLeaveRequest(req, res, next) {
    try {
      const { id } = req.params;
      const { status, reviewerNote } = req.body;
      const actorId = req.userId;

      const updated = await hrService.reviewLeaveRequest(id, status, reviewerNote, actorId);

      res.json({
        success: true,
        data: updated,
        message: `Leave request ${status.toLowerCase()} successfully`,
      });
    } catch (error) {
      if (error.message === "Leave request not found") {
        return res.status(404).json({
          success: false,
          message: "Leave request not found",
        });
      }
      console.error("Review leave request error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to process leave review",
      });
    }
  },

  async getPayrollSheet(req, res, next) {
    try {
      const { month, year, projectId } = req.query;
      const sheet = await hrService.getPayrollSheet({ month, year, projectId });

      res.json({
        success: true,
        data: sheet,
      });
    } catch (error) {
      console.error("Get payroll sheet error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to compute payroll sheet",
      });
    }
  },

  async getProjects(req, res, next) {
    try {
      const VALID_SYSTEM_ROLES = [
        "PROJECT_MANAGER",
        "SITE_ENGINEER",
        "SUPERVISOR",
        "ACCOUNTANT",
        "PROCUREMENT_OFFICER",
      ];
      const rawRole = req.query?.role ? String(req.query.role).trim().toUpperCase() : undefined;
      const role = rawRole === "SUPERVISER" ? "SUPERVISOR" : rawRole;
      if (role && !VALID_SYSTEM_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid system role "${rawRole}". Allowed roles: ${VALID_SYSTEM_ROLES.join(", ")}`,
        });
      }
      const projects = await hrService.getProjects({ role });
      res.json({
        success: true,
        data: { projects },
      });
    } catch (error) {
      console.error("Get HR projects error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch projects",
      });
    }
  },

  async getAvailableWorkers(req, res, next) {
    try {
      const workers = await hrService.getAvailableWorkers();
      res.json({
        success: true,
        data: { workers },
      });
    } catch (error) {
      next(error);
    }
  },

  async assignWorker(req, res, next) {
    try {
      const result = await hrService.assignWorkerToProject(req.body, req.userId);
      const count = result?.count ?? 1;
      res.status(201).json({
        success: true,
        message:
          count > 1
            ? `${count} workers successfully assigned to project`
            : "Worker successfully assigned to project",
        data: result,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message || "Failed to assign worker(s)",
      });
    }
  },

  async transferWorker(req, res, next) {
    try {
      const assignment = await hrService.transferWorker(req.body, req.userId);
      res.json({
        success: true,
        message: "Worker successfully transferred to project",
        data: assignment,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message || "Failed to transfer worker",
      });
    }
  },

  async getWorkerAssignments(req, res, next) {
    try {
      const { id } = req.params;
      const assignments = await hrService.getWorkerAssignments(id);
      res.json({
        success: true,
        data: { assignments },
      });
    } catch (error) {
      next(error);
    }
  },

  async getOverview(req, res, next) {
    try {
      const overview = await hrService.getComprehensiveHROverview(req.query.date);
      res.json({
        success: true,
        data: overview,
      });
    } catch (error) {
      console.error("Get HR overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to load HR overview dashboard",
      });
    }
  },

  async getTemporaryRequests(req, res, next) {
    try {
      const result = await hrService.getTemporaryWorkerRequests(req.query);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get temporary requests error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to load temporary worker requests",
      });
    }
  },

  async returnTemporaryRequest(req, res, next) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const actorId = req.userId;
      const returned = await hrService.returnTemporaryWorkerRequest(id, reason, actorId);
      res.json({
        success: true,
        data: returned,
        message: "Temporary worker request returned for more information",
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message || "Failed to return temporary request",
      });
    }
  },

  async getAssignments(req, res, next) {
    try {
      const result = await hrService.getProjectAssignmentsList(req.query);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get assignments error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to load project assignments",
      });
    }
  },

  async endAssignment(req, res, next) {
    try {
      const { id } = req.params;
      const { actualEndDate, reason } = req.body;
      const actorId = req.userId;
      const completed = await hrService.endProjectAssignment(id, { actualEndDate, reason }, actorId);
      res.json({
        success: true,
        data: completed,
        message: "Assignment completed successfully",
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message || "Failed to end assignment",
      });
    }
  },

  async getAvailability(req, res, next) {
    try {
      const result = await hrService.getWorkforceAvailability(req.query);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get workforce availability error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to load workforce availability",
      });
    }
  },

  async reportAttendanceIssue(req, res, next) {
    try {
      const result = await hrService.reportAttendanceIssue(req.body, req.userId);
      res.json({
        success: true,
        data: result,
        message: "Attendance issue reported to site supervisor for review",
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message || "Failed to report attendance issue",
      });
    }
  },
};
