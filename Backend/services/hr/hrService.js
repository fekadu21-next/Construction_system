import { hrRepository } from "../../repositories/hr/hrRepository.js";
import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";
import emailService from "../emailService.js";
import { env } from "../../config/env.js";
import {
  hashPassword,
  hashToken,
  generateResetToken,
  normalizeEmail,
} from "../../utils/auth.js";
import {
  ATTENDANCE_STATUS,
  ATTENDANCE_APPROVAL_STATUS,
  ATTENDANCE_VALUE_RULES,
  WORKER_TRADE,
} from "../../constants/hrConstants.js";

function calculateWorkHours(checkIn, checkOut, status) {
  if (status === "ABSENT" || status === "ON_LEAVE" || status === "HOLIDAY" || status === "REST_DAY") {
    return 0.0;
  }
  if (status === "HALF_DAY") {
    return 4.0;
  }
  if (!checkIn || !checkOut) {
    return ATTENDANCE_VALUE_RULES[status]?.defaultHours ?? 8.0;
  }
  const [inH, inM] = checkIn.split(":").map(Number);
  const [outH, outM] = checkOut.split(":").map(Number);
  if (isNaN(inH) || isNaN(inM) || isNaN(outH) || isNaN(outM)) {
    return 8.0;
  }
  let durationMinutes = (outH * 60 + outM) - (inH * 60 + inM);
  if (durationMinutes < 0) {
    durationMinutes += 24 * 60;
  }
  // Deduct 1 hour lunch/break if 5+ hours
  if (durationMinutes >= 300) {
    durationMinutes -= 60;
  }
  const hours = Math.max(0, durationMinutes / 60);
  return Math.round(hours * 100) / 100;
}

export const hrService = {
  async generateNextEmployeeCode() {
    const [employees, users] = await Promise.all([
      prisma.employee.findMany({ select: { employeeCode: true } }),
      prisma.user.findMany({ select: { employeeId: true } }),
    ]);
    let maxNum = 0;
    employees.forEach((emp) => {
      const match = emp.employeeCode?.match(/^EMP-(\d+)$/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    users.forEach((u) => {
      const match = u.employeeId?.match(/^EMP-(\d+)$/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return `EMP-${String(maxNum + 1).padStart(4, "0")}`;
  },

  /**
   * Register a complete System User + linked Employee + Activation Invitation + Project Assignments
   */
  async registerSystemUser(data = {}, actorId) {
    const ALLOWED_ROLES = [
      "PROJECT_MANAGER",
      "SITE_ENGINEER",
      "SUPERVISOR",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
    ];

    const rawRole = String(data.role || "").trim().toUpperCase();
    const roleName = rawRole === "SUPERVISER" ? "SUPERVISOR" : rawRole;
    if (!ALLOWED_ROLES.includes(roleName)) {
      const err = new Error("Invalid system role selected.");
      err.statusCode = 400;
      throw err;
    }

    const firstName = String(data.firstName || "").trim();
    const middleName = String(data.middleName || "").trim();
    const lastName = String(data.lastName || "").trim();
    const fullName =
      String(data.fullName || "").trim() ||
      [firstName, middleName, lastName].filter(Boolean).join(" ").trim();
    if (!fullName) {
      const err = new Error("Full Name is required.");
      err.statusCode = 400;
      throw err;
    }

    const email = normalizeEmail(String(data.email || ""));
    if (!email || !/^[^\s@]+@gmail\.com$/i.test(email)) {
      const err = new Error("Email address must be a valid @gmail.com address.");
      err.statusCode = 400;
      throw err;
    }

    const phone = String(data.phone || "").replace(/[\s-]+/g, "").trim();
    if (!phone || !/^(\+251|0)[79]\d{8}$/.test(phone)) {
      const err = new Error(
        "Primary phone must be a valid Ethiopian number (e.g. +251931059567 or 0931059567)."
      );
      err.statusCode = 400;
      throw err;
    }

    const department = String(data.department || "").trim();
    const jobTitle = String(data.jobTitle || "").trim();
    const employmentType = String(data.employmentType || "PERMANENT").trim().toUpperCase();
    if (!department || !jobTitle) {
      const err = new Error("Department and Job Title are required.");
      err.statusCode = 400;
      throw err;
    }

    const username = String(data.username || email).trim().toLowerCase();

    const accountStatus = ["ACTIVE", "INACTIVE", "SUSPENDED"].includes(String(data.accountStatus || "").toUpperCase())
      ? String(data.accountStatus).toUpperCase()
      : "ACTIVE";
    const isActive = accountStatus === "ACTIVE";

    const requestedCode = String(data.employeeCode || "").trim().toUpperCase();
    const employeeCode = requestedCode || (await this.generateNextEmployeeCode());

    // Check duplicates in parallel
    const [existingEmailUser, existingEmpCodeUser, existingEmpCodeEmp, allUsersForUsername, roleRecord] =
      await Promise.all([
        prisma.user.findUnique({ where: { email } }),
        prisma.user.findFirst({ where: { employeeId: { equals: employeeCode, mode: "insensitive" } } }),
        prisma.employee.findFirst({ where: { employeeCode: { equals: employeeCode, mode: "insensitive" } } }),
        prisma.user.findMany({ select: { id: true, preferences: true } }),
        prisma.role.findUnique({ where: { name: roleName } }),
      ]);

    if (!roleRecord) {
      const err = new Error(`System role "${roleName}" does not exist in database.`);
      err.statusCode = 400;
      throw err;
    }
    if (existingEmailUser) {
      const err = new Error(`Email "${email}" is already registered.`);
      err.statusCode = 409;
      throw err;
    }
    if (existingEmpCodeUser || existingEmpCodeEmp) {
      const err = new Error(`Employee ID "${employeeCode}" already exists.`);
      err.statusCode = 409;
      throw err;
    }
    const usernameTaken = allUsersForUsername.some(
      (u) => String(u.preferences?.username || "").trim().toLowerCase() === username
    );
    if (usernameTaken) {
      const err = new Error(`Username "${username}" is already taken.`);
      err.statusCode = 409;
      throw err;
    }

    const suppliedPassword = String(data.password || "").trim();
    if (!suppliedPassword || suppliedPassword.length < 6) {
      const err = new Error("Password is required and must be at least 6 characters long.");
      err.statusCode = 400;
      throw err;
    }

    // Hash password using existing auth implementation
    const rawActivationToken = generateResetToken();
    const hashedActivationToken = hashToken(rawActivationToken);
    const passwordHash = await hashPassword(suppliedPassword);

    const rawProjectIds = Array.isArray(data.projectIds)
      ? data.projectIds.filter(Boolean)
      : data.projectId
      ? [data.projectId]
      : [];
    const projectIds = [...new Set(rawProjectIds)].slice(0, 1);
    const selectedProjectId = projectIds[0] || null;
    const hireDate = data.hireDate ? new Date(data.hireDate) : new Date();
    const nationalId = String(data.nationalId || "").trim() || null;
    if (nationalId && !/^\d{14}$/.test(nationalId)) {
      const err = new Error("National ID must be exactly 14 digits.");
      err.statusCode = 400;
      throw err;
    }
    const address = String(data.address || "").trim() || null;
    const emergencyContactName = String(data.emergencyContactName || "").trim() || null;
    const rawEmergencyPhone = String(data.emergencyContactPhone || data.emergencyContact || "")
      .replace(/[\s-]+/g, "")
      .trim();
    if (rawEmergencyPhone && !/^(\+251|0)[79]\d{8}$/.test(rawEmergencyPhone)) {
      const err = new Error(
        "Emergency contact phone must be a valid Ethiopian number (e.g. +251931059567 or 0931059567)."
      );
      err.statusCode = 400;
      throw err;
    }
    const emergencyContactPhone = rawEmergencyPhone || null;
    const profilePhotoUrl = String(data.profilePhotoUrl || "").trim() || null;
    const hrNotes = String(data.hrNotes || "").trim() || null;
    const empTypeDb = employmentType === "CONTRACT" ? "CONTRACT" : "FULL_TIME";
    const trade = WORKER_TRADE[roleName] ? roleName : "SITE_LABORER";

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          email,
          phone,
          employeeId: employeeCode,
          jobPosition: jobTitle,
          department,
          address,
          profilePhotoUrl,
          passwordHash,
          roleId: roleRecord.id,
          isActive,
          mustChangePassword: !suppliedPassword,
          emailVerifiedAt: new Date(),
          createdById: actorId || null,
          preferences: {
            username,
            accountStatus,
            hrNotes,
            employmentType,
            emergencyContactName,
            emergencyContactPhone,
          },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          employeeId: true,
          jobPosition: true,
          department: true,
          address: true,
          isActive: true,
          mustChangePassword: true,
          createdAt: true,
          role: { select: { name: true, description: true } },
        },
      });

      // Link existing Employee by email if present, else create without duplicating
      const existingEmp = await tx.employee.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      });

      if (existingEmp) {
        await tx.employee.update({
          where: { id: existingEmp.id },
          data: {
            fullName,
            phone,
            address: address ?? existingEmp.address,
            nationalId: nationalId ?? existingEmp.nationalId,
            emergencyContactName: emergencyContactName ?? existingEmp.emergencyContactName,
            emergencyContactPhone: emergencyContactPhone ?? existingEmp.emergencyContactPhone,
            trade,
            employmentType: empTypeDb,
            hireDate,
            status: isActive ? "ACTIVE" : "INACTIVE",
            assignedProjectId: projectIds[0] || existingEmp.assignedProjectId,
          },
        });
      } else {
        await tx.employee.create({
          data: {
            employeeCode,
            fullName,
            phone,
            email,
            address,
            nationalId,
            emergencyContactName,
            emergencyContactPhone,
            trade,
            employmentType: empTypeDb,
            status: isActive ? "ACTIVE" : "INACTIVE",
            hireDate,
            workTeam: ["SUPERVISOR", "SITE_ENGINEER"].includes(roleName)
              ? "Site Management"
              : department,
            assignedProjectId: projectIds[0] || null,
            currency: "ETB",
          },
        });
      }

      // Atomic project availability verification & assignment inside the same transaction
      if (selectedProjectId) {
        const project = await tx.project.findFirst({
          where: { id: selectedProjectId, archivedAt: null },
          select: {
            id: true,
            projectName: true,
            projectManagerId: true,
            siteEngineerId: true,
            supervisorId: true,
          },
        });
        if (!project) {
          const err = new Error("Selected project was not found or is archived.");
          err.statusCode = 404;
          throw err;
        }

        const roleMatchFilter =
          roleName === "SUPERVISOR"
            ? { in: ["SUPERVISOR", "SUPERVISER"] }
            : roleName;

        const existingActiveStaff = await tx.projectStaffAssignment.findFirst({
          where: {
            projectId: project.id,
            role: roleMatchFilter,
            status: "ACTIVE",
          },
        });

        if (roleName === "PROJECT_MANAGER") {
          if (project.projectManagerId || existingActiveStaff) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Project Manager assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
          const updated = await tx.project.updateMany({
            where: { id: project.id, projectManagerId: null },
            data: { projectManagerId: user.id },
          });
          if (updated.count === 0) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Project Manager assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
        } else if (roleName === "SITE_ENGINEER") {
          if (project.siteEngineerId || existingActiveStaff) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Site Engineer assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
          const updated = await tx.project.updateMany({
            where: { id: project.id, siteEngineerId: null },
            data: { siteEngineerId: user.id },
          });
          if (updated.count === 0) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Site Engineer assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
        } else if (roleName === "SUPERVISOR") {
          if (project.supervisorId || existingActiveStaff) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Supervisor assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
          const updated = await tx.project.updateMany({
            where: { id: project.id, supervisorId: null },
            data: { supervisorId: user.id },
          });
          if (updated.count === 0) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Supervisor assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
        } else if (roleName === "ACCOUNTANT") {
          if (existingActiveStaff) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Accountant assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
        } else if (roleName === "PROCUREMENT_OFFICER") {
          if (existingActiveStaff) {
            const err = new Error(
              `Project "${project.projectName}" already has an active Procurement Officer assigned.`
            );
            err.statusCode = 409;
            throw err;
          }
        }

        await tx.projectStaffAssignment.create({
          data: {
            userId: user.id,
            projectId: project.id,
            role: roleName,
            isPrimary: true,
            status: "ACTIVE",
            assignedAt: new Date(),
            assignedById: actorId || null,
            notes: hrNotes || "Assigned during HR system user registration",
          },
        });
      }

      // Create 72h activation token in PasswordResetToken
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashedActivationToken,
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        },
      });

      if (actorId) {
        await tx.auditLog.create({
          data: {
            actorUserId: actorId,
            action: "SYSTEM_USER_REGISTERED",
            entityType: "User",
            entityId: user.id,
            details: {
              fullName,
              email,
              username,
              employeeCode,
              role: roleName,
              department,
              jobTitle,
              accountStatus,
              projectIds,
            },
          },
        });
      }

      return user;
    }, { maxWait: 10000, timeout: 20000 });

    const activationLink = `${env.FRONTEND_URL || "http://localhost:5174"}/reset-password?token=${rawActivationToken}`;
    let emailSent = false;
    try {
      await emailService.sendPasswordResetEmail({
        to: email,
        token: rawActivationToken,
        resetUrl: activationLink,
        userName: fullName,
      });
      emailSent = true;
    } catch (mailErr) {
      console.warn("Activation email dispatch notice:", mailErr?.message);
    }

    return {
      ...createdUser,
      username,
      employeeCode,
      accountStatus,
      activationLink,
      emailSent,
    };
  },

  /**
   * Fetch all system users for import preview into the HR workforce roster
   * Excludes HR_MANAGER and GENERAL_MANAGER (only operational project-assignable roles)
   */
  async getSystemUsersForImport() {
    const HR_SYSTEM_ROLES = [
      "PROJECT_MANAGER",
      "SITE_ENGINEER",
      "SUPERVISOR",
      "SUPERVISER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
    ];

    const [users, employees] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: {
            name: { in: HR_SYSTEM_ROLES },
          },
        },
        include: {
          role: true,
          managedProjects: { where: { archivedAt: null }, select: { id: true, projectName: true, projectCode: true, location: true } },
          supervisedProjects: { where: { archivedAt: null }, select: { id: true, projectName: true, projectCode: true, location: true } },
          siteEngineerProjects: { where: { archivedAt: null }, select: { id: true, projectName: true, projectCode: true, location: true } },
          staffAssignments: {
            where: { status: "ACTIVE" },
            include: { project: { select: { id: true, projectName: true, projectCode: true, location: true, archivedAt: true } } },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.employee.findMany({
        select: {
          id: true,
          email: true,
          employeeCode: true,
          trade: true,
          status: true,
          assignedProjectId: true,
          assignedProject: { select: { id: true, projectName: true, projectCode: true, location: true } },
        },
      }),
    ]);

    const empByEmail = new Map();
    employees.forEach((emp) => {
      if (emp.email) {
        empByEmail.set(emp.email.toLowerCase().trim(), emp);
      }
    });

    return users.map((u) => {
      const matched = u.email ? empByEmail.get(u.email.toLowerCase().trim()) : null;

      // Deduplicate all active assigned projects across relations
      const projMap = new Map();
      if (u.managedProjects) {
        u.managedProjects.forEach((p) => {
          if (p?.id) projMap.set(p.id, p);
        });
      }
      if (u.supervisedProjects) {
        u.supervisedProjects.forEach((p) => {
          if (p?.id) projMap.set(p.id, p);
        });
      }
      if (u.siteEngineerProjects) {
        u.siteEngineerProjects.forEach((p) => {
          if (p?.id) projMap.set(p.id, p);
        });
      }
      if (u.staffAssignments) {
        u.staffAssignments.forEach((sa) => {
          if (sa.project?.id && !sa.project.archivedAt) {
            projMap.set(sa.project.id, sa.project);
          }
        });
      }
      if (matched?.assignedProject) {
        projMap.set(matched.assignedProject.id, matched.assignedProject);
      }

      const assignedProjects = Array.from(projMap.values());

      const rawRole = (u.role?.name || "UNKNOWN").toUpperCase();
      const role = rawRole === "SUPERVISER" ? "SUPERVISOR" : rawRole;

      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role,
        roleDescription: u.role?.description || "",
        jobPosition: u.jobPosition || null,
        department: u.department || null,
        address: u.address || null,
        isActive: u.isActive,
        status: u.isActive ? "ACTIVE" : "INACTIVE",
        mustChangePassword: Boolean(u.mustChangePassword),
        emailVerifiedAt: u.emailVerifiedAt || null,
        createdAt: u.createdAt || null,
        isImported: Boolean(matched),
        employeeCode: matched?.employeeCode || null,
        employeeId: matched?.id || null,
        assignedProjects,
      };
    });
  },

  /**
   * Assign / Reassign construction projects to a system user
   * Rule:
   * - Accountants can be assigned to two or more projects (while each project has 1 active Accountant).
   * - Site Engineers, Supervisors, Project Managers, Procurement Officers are assigned to ONE active project.
   */
  async assignProjectsToSystemUser(userId, { projectIds = [], notes = null }, actorId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });
    if (!user) throw new Error("User account not found");

    const userRole = (user.role?.name || "").toUpperCase();
    const rawProjectIds = Array.isArray(projectIds) ? projectIds.filter(Boolean) : (projectIds ? [projectIds] : []);
    const safeProjectIds = [...new Set(rawProjectIds)];

    // Only Accountants can manage 2+ projects; other operational roles are limited to 1 active project
    const targetProjectIds = userRole === "ACCOUNTANT" ? safeProjectIds : safeProjectIds.slice(0, 1);

    const now = new Date();
    const displacedAssignments = [];

    await prisma.$transaction(async (tx) => {
      // 1. Direct Project table relations for single-project roles
      if (["SUPERVISOR", "SUPERVISER"].includes(userRole)) {
        await tx.project.updateMany({
          where: { supervisorId: userId },
          data: { supervisorId: null },
        });
        if (targetProjectIds.length > 0) {
          await tx.project.update({
            where: { id: targetProjectIds[0] },
            data: { supervisorId: userId },
          });
        }
      } else if (userRole === "SITE_ENGINEER") {
        await tx.project.updateMany({
          where: { siteEngineerId: userId },
          data: { siteEngineerId: null },
        });
        if (targetProjectIds.length > 0) {
          await tx.project.update({
            where: { id: targetProjectIds[0] },
            data: { siteEngineerId: userId },
          });
        }
      } else if (userRole === "PROJECT_MANAGER") {
        await tx.project.updateMany({
          where: { projectManagerId: userId },
          data: { projectManagerId: null },
        });
        if (targetProjectIds.length > 0) {
          await tx.project.update({
            where: { id: targetProjectIds[0] },
            data: { projectManagerId: userId },
          });
        }
      }

      // 2. For ACCOUNTANT: enforce ONLY ONE active responsible Accountant per project
      if (userRole === "ACCOUNTANT" && targetProjectIds.length > 0) {
        const conflicting = await tx.projectStaffAssignment.findMany({
          where: {
            projectId: { in: targetProjectIds },
            role: "ACCOUNTANT",
            status: "ACTIVE",
            userId: { not: userId },
          },
          include: {
            project: { select: { id: true, projectName: true, projectCode: true } },
          },
        });

        if (conflicting.length > 0) {
          displacedAssignments.push(...conflicting);
          await tx.projectStaffAssignment.updateMany({
            where: {
              id: { in: conflicting.map((c) => c.id) },
            },
            data: {
              status: "INACTIVE",
              unassignedAt: now,
              unassignedById: actorId || null,
              notes: notes || `Reassigned to ${user.fullName}`,
            },
          });
        }
      }

      // 3. Deactivate active assignments for this user that are no longer in targetProjectIds
      await tx.projectStaffAssignment.updateMany({
        where: {
          userId,
          status: "ACTIVE",
          projectId: { notIn: targetProjectIds },
        },
        data: {
          status: "INACTIVE",
          unassignedAt: now,
          unassignedById: actorId || null,
          ...(notes ? { notes } : {}),
        },
      });

      // 4. Create new ACTIVE assignment records for newly assigned projects (preserving history)
      for (const pId of targetProjectIds) {
        const existingActive = await tx.projectStaffAssignment.findFirst({
          where: { userId, projectId: pId, role: userRole, status: "ACTIVE" },
        });
        if (!existingActive) {
          await tx.projectStaffAssignment.create({
            data: {
              userId,
              projectId: pId,
              role: userRole,
              isPrimary: true,
              status: "ACTIVE",
              assignedAt: now,
              assignedById: actorId || null,
              notes: notes || null,
            },
          });
        }
      }

      // 5. Audit log
      if (actorId) {
        await tx.auditLog.create({
          data: {
            actorUserId: actorId,
            action: userRole === "ACCOUNTANT" ? "ASSIGN_ACCOUNTANT_PROJECTS" : "ASSIGN_STAFF_PROJECTS",
            entityType: "ProjectStaffAssignment",
            entityId: userId,
            details: {
              userId,
              userRole,
              assignedProjectIds: targetProjectIds,
              displacedCount: displacedAssignments.length,
              notes: notes || null,
            },
          },
        });
      }
    });

    // 6. Keep employee mirror record in sync
    const primaryProjectId = targetProjectIds[0] || null;
    if (user.employeeId) {
      await prisma.employee.update({
        where: { id: user.employeeId },
        data: { assignedProjectId: primaryProjectId },
      }).catch(() => {});
    } else if (user.email) {
      await prisma.employee.updateMany({
        where: { email: user.email.toLowerCase().trim() },
        data: { assignedProjectId: primaryProjectId },
      }).catch(() => {});
    }

    // 7. Notify assigned & displaced Accountants
    try {
      if (userRole === "ACCOUNTANT" && targetProjectIds.length > 0) {
        await notificationService.createNotification({
          recipientRole: "ACCOUNTANT",
          recipientUserId: userId,
          projectId: targetProjectIds[0],
          title: "Project Assignment Updated",
          message: `HR assigned ${targetProjectIds.length} project(s) to your Accountant portfolio.`,
          type: "INFO",
          category: "ASSIGNMENT",
          link: "/accountant/dashboard",
        });
      }
      for (const disp of displacedAssignments) {
        await notificationService.createNotification({
          recipientRole: "ACCOUNTANT",
          recipientUserId: disp.userId,
          projectId: disp.projectId,
          title: "Project Reassigned",
          message: `Project "${disp.project?.projectName || disp.projectId}" has been reassigned to ${user.fullName}.`,
          type: "WARNING",
          category: "ASSIGNMENT",
          link: "/accountant/dashboard",
        });
      }
    } catch (e) {
      console.warn("Assignment notification warning:", e.message);
    }

    return {
      success: true,
      userId,
      userRole,
      assignedProjectIds: targetProjectIds,
      reassignedFromCount: displacedAssignments.length,
    };
  },

  /**
   * Dedicated HR Accountant Assignment Overview & History
   */
  async getAccountantAssignments() {
    const [accountantUsers, projects, history] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: { name: "ACCOUNTANT" },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          isActive: true,
          staffAssignments: {
            where: { role: "ACCOUNTANT", status: "ACTIVE" },
            include: {
              project: {
                select: {
                  id: true,
                  projectName: true,
                  projectCode: true,
                  location: true,
                  status: true,
                  archivedAt: true,
                },
              },
            },
            orderBy: { assignedAt: "desc" },
          },
        },
        orderBy: { fullName: "asc" },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          location: true,
          status: true,
          budget: true,
          staffAssignments: {
            where: { role: "ACCOUNTANT", status: "ACTIVE" },
            include: {
              user: { select: { id: true, fullName: true, email: true } },
              assignedBy: { select: { id: true, fullName: true } },
            },
            orderBy: { assignedAt: "desc" },
            take: 1,
          },
        },
        orderBy: { projectName: "asc" },
      }),
      prisma.projectStaffAssignment.findMany({
        where: { role: "ACCOUNTANT" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, location: true } },
          user: { select: { id: true, fullName: true, email: true } },
          assignedBy: { select: { id: true, fullName: true } },
          unassignedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ assignedAt: "desc" }, { createdAt: "desc" }],
        take: 150,
      }),
    ]);

    const accountants = accountantUsers.map((u) => {
      const activeAssignments = (u.staffAssignments || []).filter((sa) => sa.project && !sa.project.archivedAt);
      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        isActive: u.isActive,
        assignedProjects: activeAssignments.map((sa) => ({
          ...sa.project,
          assignmentId: sa.id,
          assignedAt: sa.assignedAt,
        })),
      };
    });

    const formattedProjects = projects.map((p) => {
      const activeAcc = p.staffAssignments?.[0] || null;
      return {
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        status: p.status,
        budget: Number(p.budget || 0),
        accountant: activeAcc?.user || null,
        assignmentId: activeAcc?.id || null,
        assignedAt: activeAcc?.assignedAt || null,
        assignedBy: activeAcc?.assignedBy || null,
      };
    });

    return {
      accountants,
      projects: formattedProjects,
      history,
    };
  },

  async assignAccountantProjects({ accountantId, projectIds = [], notes = null }, actorId) {
    if (!accountantId) {
      throw new Error("Accountant user ID is required");
    }
    const safeIds = Array.isArray(projectIds) ? [...new Set(projectIds.filter(Boolean))] : (projectIds ? [projectIds] : []);
    const user = await prisma.user.findUnique({
      where: { id: accountantId },
      include: { role: true },
    });
    if (!user || (user.role?.name || "").toUpperCase() !== "ACCOUNTANT") {
      throw new Error("Selected user is not an Accountant");
    }
    return this.assignProjectsToSystemUser(accountantId, { projectIds: safeIds, notes }, actorId);
  },

  async reassignProjectAccountant({ projectId, accountantId = null, notes = null }, actorId) {
    if (!projectId) {
      throw new Error("Project ID is required");
    }
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, projectName: true, archivedAt: true },
    });
    if (!project || project.archivedAt) {
      throw new Error("Project not found or archived");
    }

    let nextAccountant = null;
    if (accountantId) {
      nextAccountant = await prisma.user.findUnique({
        where: { id: accountantId },
        include: { role: true },
      });
      if (!nextAccountant || (nextAccountant.role?.name || "").toUpperCase() !== "ACCOUNTANT") {
        throw new Error("Selected user is not an Accountant");
      }
    }

    const now = new Date();
    const previousActive = await prisma.projectStaffAssignment.findMany({
      where: { projectId, role: "ACCOUNTANT", status: "ACTIVE" },
    });

    await prisma.$transaction(async (tx) => {
      const toDeactivate = previousActive.filter((a) => a.userId !== accountantId);
      if (toDeactivate.length > 0) {
        await tx.projectStaffAssignment.updateMany({
          where: { id: { in: toDeactivate.map((a) => a.id) } },
          data: {
            status: "INACTIVE",
            unassignedAt: now,
            unassignedById: actorId || null,
            notes: notes || (nextAccountant ? `Reassigned to ${nextAccountant.fullName}` : "Unassigned by HR"),
          },
        });
      }

      if (accountantId) {
        const alreadyActive = previousActive.some((a) => a.userId === accountantId);
        if (!alreadyActive) {
          await tx.projectStaffAssignment.create({
            data: {
              projectId,
              userId: accountantId,
              role: "ACCOUNTANT",
              isPrimary: true,
              status: "ACTIVE",
              assignedAt: now,
              assignedById: actorId || null,
              notes: notes || null,
            },
          });
        }
      }

      if (actorId) {
        await tx.auditLog.create({
          data: {
            actorUserId: actorId,
            action: accountantId ? "REASSIGN_PROJECT_ACCOUNTANT" : "UNASSIGN_PROJECT_ACCOUNTANT",
            entityType: "ProjectStaffAssignment",
            entityId: projectId,
            details: { projectId, accountantId, notes },
          },
        });
      }
    });

    try {
      for (const prev of previousActive) {
        if (prev.userId !== accountantId) {
          await notificationService.createNotification({
            recipientRole: "ACCOUNTANT",
            recipientUserId: prev.userId,
            projectId,
            title: "Project Unassigned",
            message: `You are no longer the assigned Accountant for "${project.projectName}".`,
            type: "WARNING",
            category: "ASSIGNMENT",
            link: "/accountant/dashboard",
          });
        }
      }
      if (nextAccountant) {
        await notificationService.createNotification({
          recipientRole: "ACCOUNTANT",
          recipientUserId: nextAccountant.id,
          projectId,
          title: "New Project Assigned",
          message: `HR assigned you as the responsible Accountant for "${project.projectName}".`,
          type: "INFO",
          category: "ASSIGNMENT",
          link: "/accountant/dashboard",
        });
      }
    } catch (e) {
      console.warn("Reassign notification warning:", e.message);
    }

    return {
      success: true,
      projectId,
      accountantId,
    };
  },

  /**
   * Import system users into workforce employees table
   */
  async importUsersToEmployees(actorId, userIds = null) {
    const where = {};
    if (Array.isArray(userIds) && userIds.length > 0) {
      where.id = { in: userIds };
    }
    const users = await prisma.user.findMany({
      where,
      include: { role: true },
      orderBy: { createdAt: "asc" },
    });

    if (!users || users.length === 0) {
      return {
        importedCount: 0,
        skippedCount: 0,
        totalUsers: 0,
        imported: [],
        skipped: [],
      };
    }

    const existingEmployees = await prisma.employee.findMany({
      select: { id: true, email: true, employeeCode: true, fullName: true },
    });

    const existingEmails = new Set(
      existingEmployees
        .filter((e) => e.email)
        .map((e) => e.email.toLowerCase().trim())
    );

    let maxNum = 0;
    existingEmployees.forEach((emp) => {
      const match = emp.employeeCode?.match(/^EMP-(\d+)$/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });

    const imported = [];
    const skipped = [];

    for (const user of users) {
      const normalizedEmail = user.email?.toLowerCase().trim();
      if (normalizedEmail && existingEmails.has(normalizedEmail)) {
        const existing = existingEmployees.find(
          (e) => e.email?.toLowerCase().trim() === normalizedEmail
        );
        skipped.push({
          userId: user.id,
          fullName: user.fullName,
          email: user.email,
          employeeCode: existing?.employeeCode,
          reason: "Already registered in workforce roster",
        });
        continue;
      }

      maxNum += 1;
      const employeeCode = `EMP-${String(maxNum).padStart(4, "0")}`;

      const userRole = user.role?.name || "SITE_LABORER";
      const trade = WORKER_TRADE[userRole] ? userRole : "SITE_LABORER";

      const newEmp = await prisma.employee.create({
        data: {
          employeeCode,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone?.trim() || "+251900000000",
          trade,
          employmentType: "FULL_TIME",
          status: user.isActive ? "ACTIVE" : "INACTIVE",
          hireDate: user.createdAt ? new Date(user.createdAt) : new Date(),
          workTeam: "Executive & Staff",
          currency: "ETB",
        },
      });

      if (normalizedEmail) {
        existingEmails.add(normalizedEmail);
      }

      imported.push({
        id: newEmp.id,
        userId: user.id,
        employeeCode: newEmp.employeeCode,
        fullName: newEmp.fullName,
        email: newEmp.email,
        trade: newEmp.trade,
      });
    }

    if (imported.length > 0) {
      try {
        let validActorId = null;
        if (actorId) {
          const actor = await prisma.user.findUnique({
            where: { id: actorId },
            select: { id: true },
          });
          if (actor) validActorId = actor.id;
        }

        await prisma.auditLog.create({
          data: {
            actorUserId: validActorId,
            action: "IMPORT_USERS_TO_EMPLOYEES",
            entityType: "Employee",
            details: {
              importedCount: imported.length,
              skippedCount: skipped.length,
              importedCodes: imported.map((i) => i.employeeCode),
            },
          },
        });
      } catch (auditErr) {
        console.warn("Audit log creation warning:", auditErr.message);
      }
    }

    return {
      importedCount: imported.length,
      skippedCount: skipped.length,
      totalUsers: users.length,
      imported,
      skipped,
    };
  },

  /**
   * Automatically merge and sync system users into the workforce employee roster
   */
  async autoSyncUsersToEmployees() {
    try {
      const [users, existingEmployees] = await Promise.all([
        prisma.user.findMany({
          include: { role: true },
          orderBy: { createdAt: "asc" },
        }),
        prisma.employee.findMany({
          select: { id: true, email: true, employeeCode: true, trade: true, status: true },
        }),
      ]);

      const existingMap = new Map();
      let maxNum = 0;
      existingEmployees.forEach((emp) => {
        if (emp.email) {
          existingMap.set(emp.email.toLowerCase().trim(), emp);
        }
        const match = emp.employeeCode?.match(/^EMP-(\d+)$/);
        if (match) {
          const n = parseInt(match[1], 10);
          if (n > maxNum) maxNum = n;
        }
      });

      for (const user of users) {
        if (!user.email) continue;
        const normalizedEmail = user.email.toLowerCase().trim();
        const existing = existingMap.get(normalizedEmail);

        const userRole = user.role?.name || "SITE_LABORER";
        const trade = WORKER_TRADE[userRole] ? userRole : "SITE_LABORER";
        const status = user.isActive ? "ACTIVE" : "INACTIVE";

        if (existing) {
          if (["SUPERVISOR", "SUPERVISER"].includes(userRole) && existing.trade !== "SUPERVISOR") {
            await prisma.employee.update({
              where: { id: existing.id },
              data: { trade: "SUPERVISOR" },
            });
          }
        } else {
          maxNum += 1;
          const employeeCode = userRole === "SUPERVISOR" ? `SUP-${String(maxNum).padStart(4, "0")}` : `EMP-${String(maxNum).padStart(4, "0")}`;

          await prisma.employee.create({
            data: {
              employeeCode,
              fullName: user.fullName,
              email: user.email,
              phone: user.phone?.trim() || "+251900000000",
              trade,
              employmentType: "FULL_TIME",
              status,
              hireDate: user.createdAt ? new Date(user.createdAt) : new Date(),
              workTeam: userRole === "SUPERVISOR" ? "Site Management" : "Executive & Staff",
              assignedProjectId: null,
              currency: "ETB",
            },
          });
        }
      }
    } catch (err) {
      console.warn("Auto-sync users into employee workforce warning:", err.message);
    }
  },

  async getEmployees({
    page = 1,
    limit = 10,
    search = "",
    trade = "",
    employmentType = "",
    status = "",
    assignedProjectId = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const where = {};

    // Strictly separate physical site workers from administrative system user accounts (7 system roles)
    const SYSTEM_USER_ROLES = [
      "GENERAL_MANAGER",
      "PROJECT_MANAGER",
      "HR_MANAGER",
      "SITE_ENGINEER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
      "SUPERVISOR",
      "SUPERVISER",
    ];

    if (trade && trade.trim()) {
      where.trade = trade.trim();
    } else {
      where.trade = { notIn: SYSTEM_USER_ROLES };
    }

    if (employmentType && employmentType.trim()) {
      where.employmentType = employmentType.trim();
    }

    if (status && status.trim()) {
      where.status = status.trim();
    }

    if (assignedProjectId === "unassigned") {
      where.assignedProjectId = null;
    } else if (assignedProjectId && assignedProjectId.trim()) {
      where.assignedProjectId = assignedProjectId.trim();
    }

    const allowedSortFields = ["fullName", "employeeCode", "trade", "createdAt", "status"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const sortDir = sortOrder?.toLowerCase() === "asc" ? "asc" : "desc";

    const [employees, total] = await Promise.all([
      hrRepository.findEmployees({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortDir },
      }),
      hrRepository.countEmployees({ where }),
    ]);

    return {
      employees,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  async getEmployeeById(id) {
    const employee = await hrRepository.findEmployeeById(id);
    if (!employee) {
      throw new Error("Employee not found");
    }
    return employee;
  },

  async createEmployee(data, actorId) {
    let code = data.employeeCode?.trim();
    if (!code) {
      code = await this.generateNextEmployeeCode();
    } else {
      const existing = await hrRepository.findEmployeeByCode(code);
      if (existing) {
        throw new Error("Employee code already exists");
      }
    }

    if (data.assignedProjectId) {
      const project = await prisma.project.findUnique({
        where: { id: data.assignedProjectId },
      });
      if (!project) {
        throw new Error("Assigned project not found");
      }
    }

    const sanitizeDecimal = (val, max = 99999999.99) => {
      if (val === undefined || val === null || val === "") return null;
      const num = Number(val);
      if (isNaN(num)) return null;
      if (num < 0) return 0;
      if (num > max) return max;
      return Math.round(num * 100) / 100;
    };

    const employee = await hrRepository.createEmployee({
      employeeCode: code,
      fullName: data.fullName.trim(),
      phone: data.phone.trim(),
      email: data.email ? data.email.trim().toLowerCase() : null,
      address: data.address ? data.address.trim() : null,
      trade: data.trade,
      employmentType: data.employmentType || "DAILY_LABORER",
      dailyRate: sanitizeDecimal(data.dailyRate),
      monthlySalary: sanitizeDecimal(data.monthlySalary),
      currency: data.currency || "ETB",
      status: data.status || "ACTIVE",
      nationalId: data.nationalId ? data.nationalId.trim() : null,
      emergencyContactName: data.emergencyContactName ? data.emergencyContactName.trim() : null,
      emergencyContactPhone: data.emergencyContactPhone ? data.emergencyContactPhone.trim() : null,
      hireDate: data.hireDate ? new Date(data.hireDate) : new Date(),
      workTeam: data.workTeam ? data.workTeam.trim() : null,
      assignedProjectId: data.assignedProjectId || null,
    });

    // If an initial project was assigned at registration, record a project assignment entry
    if (data.assignedProjectId) {
      try {
        await prisma.projectAssignment.create({
          data: {
            employeeId: employee.id,
            projectId: data.assignedProjectId,
            jobRole: data.trade,
            workTeam: data.workTeam || "Main Team",
            startDate: data.hireDate ? new Date(data.hireDate) : new Date(),
            status: "ACTIVE",
            notes: "Initial project assignment on registration",
            assignedById: actorId,
          },
        });
      } catch (e) {
        console.warn("Initial assignment creation warning:", e.message);
      }
    }

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "CREATE_EMPLOYEE",
          entityType: "Employee",
          entityId: employee.id,
          details: {
            employeeCode: employee.employeeCode,
            fullName: employee.fullName,
            trade: employee.trade,
          },
        },
      });
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    // Trigger real-time notification
    try {
      await notificationService.createNotification({
        title: "New Worker Registered",
        message: `${employee.fullName} (${employee.trade}) registered with ID ${employee.employeeCode}`,
        type: "SUCCESS",
        category: "WORKFORCE",
        link: "/hr/employees",
      });
    } catch (notifErr) {
      console.warn("Notification dispatch failed:", notifErr.message);
    }

    return employee;
  },

  async updateEmployee(id, data, actorId) {
    const existing = await hrRepository.findEmployeeById(id);
    if (!existing) {
      throw new Error("Employee not found");
    }

    if (data.assignedProjectId && data.assignedProjectId !== existing.assignedProjectId) {
      const project = await prisma.project.findUnique({
        where: { id: data.assignedProjectId },
      });
      if (!project) {
        throw new Error("Assigned project not found");
      }
    }

    const updateData = {};
    if (data.fullName !== undefined) updateData.fullName = String(data.fullName).trim();

    if (data.employeeCode !== undefined && data.employeeCode.trim() && data.employeeCode.trim() !== existing.employeeCode) {
      const codeTrimmed = data.employeeCode.trim();
      const codeCheck = await prisma.employee.findFirst({
        where: {
          employeeCode: codeTrimmed,
          id: { not: id },
        },
      });
      if (codeCheck) {
        throw new Error(`Employee code "${codeTrimmed}" is already registered to another employee (${codeCheck.fullName})`);
      }
      updateData.employeeCode = codeTrimmed;
    }

    if (data.phone !== undefined) updateData.phone = String(data.phone).trim();
    if (data.email !== undefined) updateData.email = data.email && String(data.email).trim() ? String(data.email).trim().toLowerCase() : null;
    if (data.address !== undefined) updateData.address = data.address && String(data.address).trim() ? String(data.address).trim() : null;
    if (data.trade !== undefined) updateData.trade = data.trade;
    if (data.employmentType !== undefined) updateData.employmentType = data.employmentType;

    if (data.dailyRate !== undefined) {
      if (data.dailyRate === "" || data.dailyRate === null) {
        updateData.dailyRate = null;
      } else {
        const num = Number(data.dailyRate);
        updateData.dailyRate = isNaN(num) ? null : Math.min(Math.max(0, num), 99999999.99);
      }
    }

    if (data.monthlySalary !== undefined) {
      if (data.monthlySalary === "" || data.monthlySalary === null) {
        updateData.monthlySalary = null;
      } else {
        const num = Number(data.monthlySalary);
        updateData.monthlySalary = isNaN(num) ? null : Math.min(Math.max(0, num), 99999999.99);
      }
    }

    if (data.currency !== undefined) updateData.currency = data.currency || "ETB";
    if (data.status !== undefined) updateData.status = data.status;
    if (data.nationalId !== undefined) updateData.nationalId = data.nationalId && String(data.nationalId).trim() ? String(data.nationalId).trim() : null;
    if (data.emergencyContactName !== undefined) updateData.emergencyContactName = data.emergencyContactName && String(data.emergencyContactName).trim() ? String(data.emergencyContactName).trim() : null;
    if (data.emergencyContactPhone !== undefined) updateData.emergencyContactPhone = data.emergencyContactPhone && String(data.emergencyContactPhone).trim() ? String(data.emergencyContactPhone).trim() : null;

    if (data.hireDate !== undefined) {
      if (!data.hireDate || data.hireDate === "") {
        updateData.hireDate = null;
      } else {
        const parsed = new Date(data.hireDate);
        updateData.hireDate = isNaN(parsed.getTime()) ? null : parsed;
      }
    }

    if (data.workTeam !== undefined) updateData.workTeam = data.workTeam && String(data.workTeam).trim() ? String(data.workTeam).trim() : null;
    if (data.assignedProjectId !== undefined) updateData.assignedProjectId = data.assignedProjectId || null;

    const updated = await hrRepository.updateEmployee(id, updateData);

    // If project assignment changed, keep project_assignments table in sync
    if (data.assignedProjectId !== undefined && data.assignedProjectId !== existing.assignedProjectId) {
      try {
        if (data.assignedProjectId) {
          await prisma.projectAssignment.updateMany({
            where: { employeeId: id, status: "ACTIVE" },
            data: { status: "TRANSFERRED", endDate: new Date() },
          });

          await prisma.projectAssignment.create({
            data: {
              employeeId: id,
              projectId: data.assignedProjectId,
              jobRole: data.trade || existing.trade,
              workTeam: data.workTeam || existing.workTeam || "Main Team",
              startDate: new Date(),
              status: "ACTIVE",
              notes: "Updated via worker profile editor",
              assignedById: actorId || null,
            },
          });
        } else {
          await prisma.projectAssignment.updateMany({
            where: { employeeId: id, status: "ACTIVE" },
            data: { status: "COMPLETED", endDate: new Date(), notes: "Unassigned to bench via worker editor" },
          });
        }
      } catch (assignSyncErr) {
        console.warn("Assignment sync warning on employee edit:", assignSyncErr.message);
      }
    }

    try {
      if (actorId) {
        const actor = await prisma.user.findUnique({ where: { id: actorId } });
        if (actor) {
          await prisma.auditLog.create({
            data: {
              actorUserId: actorId,
              action: "UPDATE_EMPLOYEE",
              entityType: "Employee",
              entityId: updated.id,
              details: { updatedFields: Object.keys(updateData) },
            },
          });
        }
      }
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    return updated;
  },

  /**
   * HR Approval for Daily Worker registered by Site Supervisor
   */
  async approveDailyWorker(id, actorId) {
    // Ensure the worker exists
    const existing = await hrRepository.findEmployeeById(id);
    if (!existing) {
      throw new Error("Employee not found");
    }

    const currentStatus = (existing.status || "").toUpperCase();

    // If already active, return gracefully
    if (currentStatus === "ACTIVE") {
      return existing;
    }

    if (!["PENDING_APPROVAL", "PENDING", "DRAFT"].includes(currentStatus)) {
      throw new Error(`Cannot approve worker with status "${existing.status}". Only workers pending HR approval can be approved.`);
    }

    // Set employee status to ACTIVE
    const updated = await hrRepository.updateEmployee(id, { status: "ACTIVE" });

    // Activate or create project assignment for this employee
    try {
      const assignmentCount = await prisma.projectAssignment.count({
        where: { employeeId: id },
      });

      if (assignmentCount === 0 && existing.assignedProjectId) {
        await prisma.projectAssignment.create({
          data: {
            employeeId: id,
            projectId: existing.assignedProjectId,
            jobRole: existing.trade || "SITE_LABORER",
            workTeam: existing.workTeam || "Site Daily Crew",
            startDate: new Date(),
            status: "ACTIVE",
            notes: "Approved by HR Manager",
            assignedById: actorId || null,
          },
        });
      } else {
        await prisma.projectAssignment.updateMany({
          where: {
            employeeId: id,
            status: { in: ["PENDING", "PENDING_APPROVAL"] },
          },
          data: { status: "ACTIVE" },
        });
      }
    } catch (e) {
      console.warn("Assignment update warning:", e.message);
    }

    // Audit Log
    try {
      if (actorId) {
        await prisma.auditLog.create({
          data: {
            actorUserId: actorId,
            action: "APPROVE_DAILY_WORKER",
            entityType: "Employee",
            entityId: id,
            details: {
              employeeCode: updated.employeeCode,
              fullName: updated.fullName,
              trade: updated.trade,
              status: "ACTIVE",
            },
          },
        });
      }
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    // Notify Site Supervisor
    try {
      await notificationService.createNotification({
        recipientRole: "SUPERVISOR",
        title: "Daily Worker Approved by HR",
        message: `HR Manager approved daily laborer ${updated.fullName} (${updated.employeeCode}). Worker is now officially active on site.`,
        type: "SUCCESS",
        category: "WORKFORCE",
        link: "/supervisor/attendance",
      });
    } catch (notifErr) {
      console.warn("Notification dispatch failed:", notifErr.message);
    }

    return updated;
  },

  /**
   * HR Rejection for Daily Worker registered by Site Supervisor
   */
  async rejectDailyWorker(id, reason, actorId) {
    const existing = await hrRepository.findEmployeeById(id);
    if (!existing) {
      throw new Error("Employee not found");
    }

    const updated = await hrRepository.updateEmployee(id, {
      status: "REJECTED",
    });

    // Cancel pending project assignment
    try {
      await prisma.projectAssignment.updateMany({
        where: { employeeId: id },
        data: { status: "CANCELLED" },
      });
    } catch (e) {
      console.warn("Assignment update warning:", e.message);
    }

    // Audit Log
    try {
      if (actorId) {
        await prisma.auditLog.create({
          data: {
            actorUserId: actorId,
            action: "REJECT_DAILY_WORKER",
            entityType: "Employee",
            entityId: id,
            details: {
              employeeCode: updated.employeeCode,
              fullName: updated.fullName,
              reason: reason || "Rejected by HR",
              status: "REJECTED",
            },
          },
        });
      }
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    // Notify Site Supervisor
    try {
      await notificationService.createNotification({
        recipientRole: "SUPERVISOR",
        title: "Daily Worker Registration Rejected",
        message: `HR Manager rejected daily laborer ${updated.fullName} (${updated.employeeCode}). Reason: ${reason || "Verification rejected"}.`,
        type: "ERROR",
        category: "WORKFORCE",
        link: "/supervisor/attendance",
      });
    } catch (notifErr) {
      console.warn("Notification dispatch failed:", notifErr.message);
    }

    return updated;
  },

  async deleteEmployee(id, actorId) {
    const existing = await hrRepository.findEmployeeById(id);
    if (!existing) {
      throw new Error("Employee not found");
    }

    const result = await hrRepository.deleteEmployee(id);

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "DELETE_EMPLOYEE",
          entityType: "Employee",
          entityId: id,
          details: {
            employeeCode: existing.employeeCode,
            fullName: existing.fullName,
          },
        },
      });
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    return result;
  },

  async recordDailyAttendance(date, projectId, records, actorId, userRole = "HR_MANAGER", saveAction = "SAVE") {
    const isManager = ["HR_MANAGER", "GENERAL_MANAGER"].includes(userRole);

    let targetApprovalStatus = "APPROVED";
    if (saveAction === "DRAFT") {
      targetApprovalStatus = "DRAFT";
    } else if (saveAction === "SUBMIT") {
      targetApprovalStatus = "SUBMITTED";
    } else if (!isManager) {
      targetApprovalStatus = "SUBMITTED";
    }

    const formattedRecords = records.map((r) => {
      const status = r.status || "PRESENT";
      const checkInTime = r.checkInTime || null;
      const checkOutTime = r.checkOutTime || null;
      const workHours = r.workHours !== undefined && r.workHours !== null && r.workHours !== ""
        ? Number(r.workHours)
        : calculateWorkHours(checkInTime, checkOutTime, status);
      const overtimeHours = r.overtimeHours ? Number(r.overtimeHours) : 0;

      return {
        employeeId: r.employeeId,
        projectId: projectId && projectId !== "all" ? projectId : (r.projectId || null),
        date,
        status,
        checkInTime,
        checkOutTime,
        workHours,
        overtimeHours,
        notes: r.notes || null,
        approvalStatus: r.approvalStatus || targetApprovalStatus,
        recordedById: actorId,
        correctionReason: r.correctionReason || null,
        submittedAt: targetApprovalStatus === "SUBMITTED" ? new Date() : (r.submittedAt ? new Date(r.submittedAt) : null),
        reviewedById: targetApprovalStatus === "APPROVED" ? actorId : null,
        reviewedAt: targetApprovalStatus === "APPROVED" ? new Date() : null,
      };
    });

    const result = await hrRepository.upsertAttendanceBatch(formattedRecords);

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: saveAction === "SUBMIT" ? "SUBMIT_ATTENDANCE" : isManager ? "APPROVE_ATTENDANCE" : "RECORD_ATTENDANCE",
          entityType: "Attendance",
          details: {
            date,
            projectId: projectId || "ALL",
            recordCount: records.length,
            approvalStatus: targetApprovalStatus,
          },
        },
      });
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    // Trigger real-time notifications
    try {
      if (targetApprovalStatus === "SUBMITTED") {
        await notificationService.createNotification({
          recipientRole: "HR_MANAGER",
          title: "Attendance Submitted for Approval",
          message: `Site attendance for ${records.length} workers on ${date} was submitted for review`,
          type: "INFO",
          category: "ATTENDANCE",
          link: "/hr/attendance",
        });
      } else if (targetApprovalStatus === "APPROVED") {
        await notificationService.createNotification({
          title: "Attendance Sheet Verified",
          message: `Daily attendance logged & verified for ${records.length} worker(s) on ${date}`,
          type: "SUCCESS",
          category: "ATTENDANCE",
          link: "/hr/attendance",
        });
      }

      const highOvertimeWorkers = formattedRecords.filter((r) => r.overtimeHours >= 4);
      if (highOvertimeWorkers.length > 0) {
        await notificationService.createNotification({
          title: "Overtime Threshold Alert",
          message: `${highOvertimeWorkers.length} worker(s) recorded 4+ overtime hours on ${date}`,
          type: "WARNING",
          category: "ATTENDANCE",
          link: "/hr/attendance",
        });
      }
    } catch (notifErr) {
      console.warn("Notification dispatch failed:", notifErr.message);
    }

    return {
      count: result.length,
      date,
      approvalStatus: targetApprovalStatus,
    };
  },

  /**
   * Retrieves comprehensive list of site supervisors across all sites and assignments
   */
  async getComprehensiveSupervisorsList() {
    try {
      const [supervisorUsers, allProjects, staffAssignments, attendanceRecorders, supervisorEmployees] = await Promise.all([
        // 1. All users with role SUPERVISOR or SUPERVISER
        prisma.user.findMany({
          where: {
            role: { name: { in: ["SUPERVISOR", "SUPERVISER"] } },
            isActive: true,
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            supervisedProjects: {
              where: { archivedAt: null },
              select: { id: true, projectName: true, projectCode: true },
            },
            staffAssignments: {
              select: {
                projectId: true,
                project: { select: { id: true, projectName: true, projectCode: true, archivedAt: true } },
              },
            },
          },
          orderBy: { fullName: "asc" },
        }),
        // 2. All active projects with direct supervisorId
        prisma.project.findMany({
          where: { archivedAt: null },
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            supervisorId: true,
            supervisor: {
              select: { id: true, fullName: true, email: true, phone: true },
            },
          },
          orderBy: { projectName: "asc" },
        }),
        // 3. Project staff assignments
        prisma.projectStaffAssignment.findMany({
          where: {
            role: { in: ["SUPERVISOR", "SUPERVISER"] },
          },
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
            project: { select: { id: true, projectName: true, projectCode: true } },
          },
        }),
        // 4. Any distinct recordedBy from attendance records
        prisma.attendance.findMany({
          where: { recordedById: { not: null } },
          select: {
            recordedById: true,
            recordedBy: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phone: true,
                role: { select: { name: true } },
              },
            },
            projectId: true,
            project: { select: { id: true, projectName: true, projectCode: true } },
          },
          distinct: ["recordedById", "projectId"],
        }),
        // 5. Synced employee profiles with trade SUPERVISOR
        prisma.employee.findMany({
          where: {
            trade: { in: ["SUPERVISOR", "SUPERVISER"] },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            assignedProjectId: true,
            assignedProject: { select: { id: true, projectName: true, projectCode: true } },
          },
        }).catch(() => []),
      ]);

      const projectsMap = new Map();
      allProjects.forEach((p) => projectsMap.set(p.id, p));

      const empByEmail = new Map();
      const empByName = new Map();
      (supervisorEmployees || []).forEach((emp) => {
        if (emp.email) empByEmail.set(emp.email.toLowerCase().trim(), emp);
        if (emp.fullName) empByName.set(emp.fullName.toLowerCase().trim(), emp);
      });

      const supervisorsList = [];
      const seenUserIds = new Set();

      // Process each registered supervisor user
      for (const u of supervisorUsers) {
        seenUserIds.add(u.id);
        const projectIdsSet = new Set();
        const projectNames = [];

        // Check direct supervisedProjects
        (u.supervisedProjects || []).forEach((p) => {
          if (p?.id) {
            projectIdsSet.add(p.id);
            if (p.projectName) projectNames.push(p.projectName);
          }
        });

        // Check projects where project.supervisorId === u.id
        allProjects.forEach((p) => {
          if (p.supervisorId === u.id) {
            projectIdsSet.add(p.id);
            if (p.projectName) projectNames.push(p.projectName);
          }
        });

        // Check staffAssignments
        (u.staffAssignments || []).forEach((sa) => {
          if (sa.project?.id && !sa.project.archivedAt) {
            projectIdsSet.add(sa.project.id);
            if (sa.project.projectName) projectNames.push(sa.project.projectName);
          }
        });

        // Check matching employee profile
        const matchedEmp = (u.email ? empByEmail.get(u.email.toLowerCase().trim()) : null) ||
                           (u.fullName ? empByName.get(u.fullName.toLowerCase().trim()) : null);
        if (matchedEmp?.assignedProjectId) {
          projectIdsSet.add(matchedEmp.assignedProjectId);
          if (matchedEmp.assignedProject?.projectName) {
            projectNames.push(matchedEmp.assignedProject.projectName);
          }
          // Synchronize project.supervisorId if null
          const targetProj = projectsMap.get(matchedEmp.assignedProjectId);
          if (targetProj && !targetProj.supervisorId) {
            prisma.project.update({
              where: { id: matchedEmp.assignedProjectId },
              data: { supervisorId: u.id },
            }).catch(() => {});
          }
        }

        // Check attendance records where this user recorded
        attendanceRecorders.forEach((ar) => {
          if (ar.recordedById === u.id && ar.projectId) {
            projectIdsSet.add(ar.projectId);
            if (ar.project?.projectName) projectNames.push(ar.project.projectName);
          }
        });

        const projectIds = Array.from(projectIdsSet).filter(Boolean);
        const primaryProjectId = projectIds[0] || null;
        const primaryProject = primaryProjectId ? projectsMap.get(primaryProjectId) : null;
        const projectName = primaryProject?.projectName || projectNames[0] || (projectIds.length > 0 ? "Assigned Site" : "General / Site");
        const projectCode = primaryProject?.projectCode || "";

        supervisorsList.push({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          projectIds,
          projectId: primaryProjectId,
          projectName,
          projectCode,
          label: `${projectName} — ${u.fullName}`,
        });
      }

      // Also ensure any supervisor linked in projects but not in supervisorUsers is included
      allProjects.forEach((p) => {
        if (p.supervisor && !seenUserIds.has(p.supervisor.id)) {
          seenUserIds.add(p.supervisor.id);
          supervisorsList.push({
            id: p.supervisor.id,
            fullName: p.supervisor.fullName,
            email: p.supervisor.email,
            phone: p.supervisor.phone,
            projectIds: [p.id],
            projectId: p.id,
            projectName: p.projectName || "Site",
            projectCode: p.projectCode || "",
            label: `${p.projectName || "Site"} — ${p.supervisor.fullName}`,
          });
        }
      });

      return supervisorsList;
    } catch (err) {
      console.warn("Error getting comprehensive supervisors list:", err.message);
      return [];
    }
  },

  async getDailyAttendance(date, projectId) {
    // Strictly site workers only (excluding the 7 administrative system user roles)
    const SYSTEM_USER_ROLES = [
      "GENERAL_MANAGER",
      "PROJECT_MANAGER",
      "HR_MANAGER",
      "SITE_ENGINEER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
      "SUPERVISOR",
      "SUPERVISER",
    ];

    const empWhere = {
      status: { in: ["ACTIVE", "ON_LEAVE", "PENDING_APPROVAL"] },
      trade: { notIn: SYSTEM_USER_ROLES },
      assignedProjectId: projectId && projectId !== "all" ? projectId : { not: null },
    };

    const targetDateStart = new Date(date);
    targetDateStart.setUTCHours(0, 0, 0, 0);
    const targetDateEnd = new Date(date);
    targetDateEnd.setUTCHours(23, 59, 59, 999);

    const [rawEmployees, sysUsers, activeLeaves, attendanceLogs, supervisorsList] = await Promise.all([
      prisma.employee.findMany({
        where: empWhere,
        orderBy: { fullName: "asc" },
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          email: true,
          trade: true,
          phone: true,
          dailyRate: true,
          monthlySalary: true,
          employmentType: true,
          status: true,
          workTeam: true,
          assignedProjectId: true,
          assignedProject: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
            },
          },
        },
      }),
      prisma.user.findMany({
        select: { email: true, employeeId: true },
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: "APPROVED",
          startDate: { lte: targetDateEnd },
          endDate: { gte: targetDateStart },
        },
        select: {
          employeeId: true,
          leaveType: true,
        },
      }),
      hrRepository.findAttendance({
        date,
        projectId: projectId && projectId !== "all" ? projectId : undefined,
      }),
      this.getComprehensiveSupervisorsList(),
    ]);

    const sysUserEmails = new Set(sysUsers.map((u) => (u.email || "").trim().toLowerCase()).filter(Boolean));
    const sysUserCodes = new Set(sysUsers.map((u) => (u.employeeId || "").trim().toUpperCase()).filter(Boolean));
    const employees = rawEmployees.filter((emp) => {
      const email = String(emp.email || "").trim().toLowerCase();
      const code = String(emp.employeeCode || "").trim().toUpperCase();
      if (email && sysUserEmails.has(email)) return false;
      if (code && sysUserCodes.has(code)) return false;
      return true;
    });

    const projectSupervisorMap = new Map();
    supervisorsList.forEach((s) => {
      (s.projectIds || (s.projectId ? [s.projectId] : [])).forEach((pid) => {
        if (pid && !projectSupervisorMap.has(pid)) {
          projectSupervisorMap.set(pid, { id: s.id, fullName: s.fullName, email: s.email });
        }
      });
    });

    const leaveMap = new Map();
    activeLeaves.forEach((l) => leaveMap.set(l.employeeId, l));

    const logsMap = new Map();
    attendanceLogs.forEach((log) => {
      logsMap.set(log.employeeId, log);
    });

    // 2. Include ONLY assigned workers whose attendance was submitted/approved by a supervisor
    const merged = employees
      .filter((emp) => {
        if (!emp.assignedProjectId) return false;
        const log = logsMap.get(emp.id);
        if (!log) return false;
        const appStatus = String(log.approvalStatus || "").toUpperCase();
        return appStatus === "SUBMITTED" || appStatus === "APPROVED";
      })
      .map((emp) => {
        const log = logsMap.get(emp.id);
        const leave = leaveMap.get(emp.id);

        const status = log.status;
        const checkInTime = log.checkInTime || null;
        const checkOutTime = log.checkOutTime || null;
        const workHours =
          log.workHours !== null && log.workHours !== undefined
            ? Number(log.workHours)
            : calculateWorkHours(checkInTime, checkOutTime, status);
        const overtimeHours = Number(log.overtimeHours || 0);
        const notes = log.notes || "";
        const approvalStatus = log.approvalStatus || "SUBMITTED";
        const supervisor =
          log.recordedBy ||
          (emp.assignedProjectId ? projectSupervisorMap.get(emp.assignedProjectId) : null) ||
          null;

        return {
          id: log.id,
          employeeId: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          trade: emp.trade,
          employmentType: emp.employmentType,
          employeeStatus: emp.status,
          projectId: log.projectId || emp.assignedProjectId,
          projectName: log.project?.projectName || emp.assignedProject?.projectName,
          projectCode: log.project?.projectCode || emp.assignedProject?.projectCode,
          workTeam: emp.workTeam || "Main Team",
          employee: emp,
          status,
          checkInTime,
          checkOutTime,
          workHours,
          overtimeHours,
          notes,
          approvalStatus,
          supervisorId: supervisor?.id || log.recordedById || null,
          recordedById: log.recordedById || supervisor?.id || null,
          recordedBy: log.recordedBy || supervisor || null,
          supervisorName: log.recordedBy?.fullName || supervisor?.fullName || "Site Supervisor",
          reviewedById: log.reviewedById || null,
          correctionReason: log.correctionReason || null,
          submittedAt: log.submittedAt || null,
          reviewedAt: log.reviewedAt || null,
          isLogged: true,
          isOnApprovedLeave: !!leave,
        };
      });

    const presentCount = merged.filter((r) => r.status === "PRESENT").length;
    const lateCount = merged.filter((r) => r.status === "LATE").length;
    const halfDayCount = merged.filter((r) => r.status === "HALF_DAY").length;
    const absentCount = merged.filter((r) => r.status === "ABSENT").length;
    const onLeaveCount = merged.filter((r) => r.status === "ON_LEAVE").length;
    const holidayCount = merged.filter((r) => r.status === "HOLIDAY").length;
    const restDayCount = merged.filter((r) => r.status === "REST_DAY").length;
    const totalOvertime = merged.reduce((sum, r) => sum + (Number(r.overtimeHours) || 0), 0);
    const totalWorkHours = merged.reduce((sum, r) => sum + (Number(r.workHours) || 0), 0);

    const workingWorkers = merged.filter((r) => !["HOLIDAY", "REST_DAY", "ON_LEAVE"].includes(r.status)).length;
    const effectivePresent = presentCount + lateCount + halfDayCount * 0.5;
    const attendancePercentage = workingWorkers > 0 ? Math.round((effectivePresent / workingWorkers) * 100) : 0;

    let sheetStatus = "DRAFT";
    if (attendanceLogs.length > 0) {
      if (attendanceLogs.every((l) => l.approvalStatus === "APPROVED")) sheetStatus = "APPROVED";
      else if (attendanceLogs.some((l) => l.approvalStatus === "REJECTED")) sheetStatus = "REJECTED";
      else if (attendanceLogs.some((l) => l.approvalStatus === "SUBMITTED")) sheetStatus = "SUBMITTED";
    }

    return {
      date,
      projectId: projectId || "all",
      supervisors: supervisorsList,
      totalWorkers: employees.length,
      loggedCount: attendanceLogs.length,
      approvalStatus: sheetStatus,
      summary: {
        totalWorkers: employees.length,
        workingWorkers,
        presentCount,
        lateCount,
        halfDayCount,
        absentCount,
        onLeaveCount,
        holidayCount,
        restDayCount,
        totalOvertime: Math.round(totalOvertime * 10) / 10,
        totalWorkHours: Math.round(totalWorkHours * 10) / 10,
        attendancePercentage,
      },
      roster: merged,
    };
  },

  async submitDailyAttendance(date, projectId, actorId) {
    const where = {
      date: new Date(date),
    };
    if (projectId && projectId !== "all") {
      where.projectId = projectId;
    }

    const updated = await prisma.attendance.updateMany({
      where,
      data: {
        approvalStatus: "SUBMITTED",
        submittedAt: new Date(),
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "SUBMIT_ATTENDANCE_SHEET",
          entityType: "Attendance",
          details: { date, projectId: projectId || "ALL", count: updated.count },
        },
      });

      await notificationService.createNotification({
        recipientRole: "HR_MANAGER",
        title: "Attendance Sheet Submitted",
        message: `Attendance sheet for ${date} has been submitted for review (${updated.count} records)`,
        type: "INFO",
        category: "ATTENDANCE",
        link: "/hr/attendance",
      });
    } catch (err) {
      console.warn("Submit notification/audit failed:", err.message);
    }

    return { count: updated.count, status: "SUBMITTED", date };
  },

  async reviewDailyAttendance(date, projectId, { status, reviewerNote }, actorId) {
    const updated = await hrRepository.updateBatchApprovalStatus({
      date,
      projectId,
      approvalStatus: status,
      reviewedById: actorId,
      reviewerNote,
    });

    // When HR approves the daily site attendance sheet, automatically activate any daily workers registered on that site
    if (status === "APPROVED") {
      try {
        const workerWhere = { status: "PENDING_APPROVAL" };
        if (projectId && projectId !== "all") {
          workerWhere.assignedProjectId = projectId;
        }
        const pendingWorkers = await prisma.employee.findMany({
          where: workerWhere,
          select: { id: true },
        });

        if (pendingWorkers.length > 0) {
          const workerIds = pendingWorkers.map((w) => w.id);
          await prisma.employee.updateMany({
            where: { id: { in: workerIds } },
            data: { status: "ACTIVE" },
          });
          await prisma.projectAssignment.updateMany({
            where: { employeeId: { in: workerIds }, status: "PENDING" },
            data: { status: "ACTIVE" },
          });
        }
      } catch (pwErr) {
        console.warn("Auto-approving pending workers warning:", pwErr.message);
      }
    }

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: status === "APPROVED" ? "APPROVE_ATTENDANCE" : "REJECT_ATTENDANCE",
          entityType: "Attendance",
          details: { date, projectId: projectId || "ALL", status, reviewerNote, count: updated.count },
        },
      });

      await notificationService.createNotification({
        title: `Attendance Sheet ${status === "APPROVED" ? "Approved" : "Returned for Correction"}`,
        message: `Daily attendance on ${date} was marked as ${status.toLowerCase()}${reviewerNote ? `: ${reviewerNote}` : ""}`,
        type: status === "APPROVED" ? "SUCCESS" : "WARNING",
        category: "ATTENDANCE",
        link: "/hr/attendance",
      });
    } catch (err) {
      console.warn("Review notification/audit failed:", err.message);
    }

    return { count: updated.count, status, date };
  },

  async updateSingleAttendance(id, data, actorId, userRole) {
    const existing = await hrRepository.findAttendanceById(id);
    if (!existing) {
      throw new Error("Attendance record not found");
    }

    const isManager = ["HR_MANAGER", "GENERAL_MANAGER"].includes(userRole);
    if (existing.approvalStatus === "APPROVED" && !isManager) {
      throw new Error("Only HR Managers can edit an approved attendance record");
    }

    const updateData = {};
    if (data.status !== undefined) updateData.status = data.status;
    if (data.checkInTime !== undefined) updateData.checkInTime = data.checkInTime;
    if (data.checkOutTime !== undefined) updateData.checkOutTime = data.checkOutTime;
    if (data.workHours !== undefined) updateData.workHours = Number(data.workHours);
    if (data.overtimeHours !== undefined) updateData.overtimeHours = Number(data.overtimeHours);
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.approvalStatus !== undefined) updateData.approvalStatus = data.approvalStatus;
    if (data.correctionReason !== undefined) updateData.correctionReason = data.correctionReason;

    const updated = await hrRepository.updateAttendance(id, updateData);

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "UPDATE_ATTENDANCE_RECORD",
          entityType: "Attendance",
          entityId: id,
          details: {
            employeeCode: existing.employee?.employeeCode,
            date: existing.date,
            changes: updateData,
            correctionReason: data.correctionReason || null,
          },
        },
      });
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    return updated;
  },

  async getAttendanceDashboard({ projectId, date }) {
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setUTCHours(0, 0, 0, 0);
    const targetDateStr = targetDate.toISOString().split("T")[0];

    const start14 = new Date(targetDate);
    start14.setUTCDate(start14.getUTCDate() - 13);
    start14.setUTCHours(0, 0, 0, 0);

    // Fetch daily stats, 14-day trend logs, active projects, worker counts, targetDate logs, and pending sheets in parallel
    const [dailyData, trendLogs, allProjects, workerCountGroups, targetDateLogs, pendingSheets] = await Promise.all([
      this.getDailyAttendance(targetDateStr, projectId),
      prisma.attendance.findMany({
        where: {
          date: { gte: start14, lte: targetDate },
          ...(projectId && projectId !== "all" ? { projectId } : {}),
        },
        select: { date: true, status: true },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        select: { id: true, projectName: true, projectCode: true, location: true },
      }),
      prisma.employee.groupBy({
        by: ["assignedProjectId"],
        where: {
          assignedProjectId: { not: null },
          status: { in: ["ACTIVE", "ON_LEAVE"] },
        },
        _count: { id: true },
      }),
      prisma.attendance.findMany({
        where: { date: targetDate, projectId: { not: null } },
        select: { projectId: true, status: true, approvalStatus: true },
      }),
      prisma.attendance.groupBy({
        by: ["date", "projectId"],
        where: { approvalStatus: "SUBMITTED" },
        _count: true,
        orderBy: { date: "desc" },
      }),
    ]);

    // Bucket 14-day trend logs by YYYY-MM-DD
    const trendByDay = new Map();
    for (const log of trendLogs) {
      const key = log.date.toISOString().split("T")[0];
      if (!trendByDay.has(key)) trendByDay.set(key, []);
      trendByDay.get(key).push(log);
    }

    const daysTrend = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(targetDate);
      d.setUTCDate(d.getUTCDate() - i);
      const dStr = d.toISOString().split("T")[0];
      const logs = trendByDay.get(dStr) || [];

      const pCount = logs.filter((l) => l.status === "PRESENT").length;
      const lCount = logs.filter((l) => l.status === "LATE").length;
      const hCount = logs.filter((l) => l.status === "HALF_DAY").length;
      const aCount = logs.filter((l) => l.status === "ABSENT").length;
      const leaveCount = logs.filter((l) => l.status === "ON_LEAVE").length;
      const totalWorkers = logs.length;
      const effectivePresent = pCount + lCount + hCount * 0.5;
      const rate = totalWorkers > 0 ? Math.round((effectivePresent / totalWorkers) * 100) : 0;

      daysTrend.push({
        date: dStr,
        dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
        present: pCount,
        late: lCount,
        halfDay: hCount,
        absent: aCount,
        onLeave: leaveCount,
        total: totalWorkers,
        rate,
      });
    }

    // Index worker counts and targetDate logs by projectId
    const workerCountByProject = new Map(
      workerCountGroups.map((g) => [g.assignedProjectId, g._count.id])
    );
    const logsByProject = new Map();
    for (const log of targetDateLogs) {
      if (!logsByProject.has(log.projectId)) logsByProject.set(log.projectId, []);
      logsByProject.get(log.projectId).push(log);
    }

    const projectSummaries = allProjects.map((p) => {
      const workersCount = workerCountByProject.get(p.id) || 0;
      const logs = logsByProject.get(p.id) || [];

      const pCount = logs.filter((l) => l.status === "PRESENT").length;
      const lCount = logs.filter((l) => l.status === "LATE").length;
      const hCount = logs.filter((l) => l.status === "HALF_DAY").length;
      const aCount = logs.filter((l) => l.status === "ABSENT").length;
      const effective = pCount + lCount + hCount * 0.5;
      const rate = workersCount > 0 ? Math.round((effective / workersCount) * 100) : (logs.length > 0 ? 100 : 0);

      let status = "NO_DATA";
      if (logs.length > 0) {
        if (logs.every((l) => l.approvalStatus === "APPROVED")) status = "APPROVED";
        else if (logs.some((l) => l.approvalStatus === "SUBMITTED")) status = "SUBMITTED";
        else status = "DRAFT";
      }

      return {
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        assignedWorkers: workersCount,
        present: pCount,
        absent: aCount,
        late: lCount,
        halfDay: hCount,
        attendanceRate: rate,
        status,
      };
    });

    const formattedPending = pendingSheets.map((ps) => {
      const proj = ps.projectId ? allProjects.find((p) => p.id === ps.projectId) : null;
      return {
        date: ps.date.toISOString().split("T")[0],
        projectId: ps.projectId,
        projectName: proj ? proj.projectName : "All Sites",
        count: ps._count,
      };
    });

    return {
      date: targetDateStr,
      projectId: projectId || "all",
      kpis: dailyData.summary,
      sheetStatus: dailyData.approvalStatus,
      trend: daysTrend,
      projectSummaries,
      pendingApprovals: formattedPending,
    };
  },

  async getAttendanceHistory({
    page = 1,
    limit = 20,
    search = "",
    projectId = "",
    supervisorId = "",
    startDate = "",
    endDate = "",
    status = "",
    employmentType = "",
    sortBy = "date",
    sortOrder = "desc",
  }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const SYSTEM_USER_ROLES = [
      "GENERAL_MANAGER",
      "PROJECT_MANAGER",
      "HR_MANAGER",
      "SITE_ENGINEER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
      "SUPERVISOR",
      "SUPERVISER",
    ];

    const where = {};
    where.employee = {
      trade: { notIn: SYSTEM_USER_ROLES },
    };

    const supervisorsList = await this.getComprehensiveSupervisorsList();

    if (projectId && projectId !== "all") {
      where.projectId = projectId;
    }
    if (status && status !== "all") {
      where.status = status;
    }
    if (supervisorId && supervisorId !== "all") {
      const targetSup = supervisorsList.find((s) => s.id === supervisorId);
      const supProjectIds = targetSup?.projectIds || (targetSup?.projectId ? [targetSup.projectId] : []);

      where.OR = [
        { recordedById: supervisorId },
        { project: { supervisorId: supervisorId } },
        { project: { staffAssignments: { some: { userId: supervisorId, role: { in: ["SUPERVISOR", "SUPERVISER"] } } } } },
        ...(supProjectIds.length > 0 ? [
          { projectId: { in: supProjectIds } },
          { employee: { assignedProjectId: { in: supProjectIds } } },
        ] : []),
      ];
    }
    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        const sd = new Date(startDate);
        sd.setUTCHours(0, 0, 0, 0);
        where.date.gte = sd;
      }
      if (endDate) {
        const ed = new Date(endDate);
        ed.setUTCHours(23, 59, 59, 999);
        where.date.lte = ed;
      }
    }
    if (employmentType && employmentType !== "all") {
      where.employee = { ...(where.employee || {}), employmentType };
    }
    if (search && search.trim()) {
      const q = search.trim();
      where.employee = {
        ...(where.employee || {}),
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { employeeCode: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
        ],
      };
    }

    const allowedSort = ["date", "status", "workHours", "overtimeHours", "createdAt"];
    const sortField = allowedSort.includes(sortBy) ? sortBy : "date";
    const sortDir = sortOrder?.toLowerCase() === "asc" ? "asc" : "desc";

    const [records, total] = await Promise.all([
      hrRepository.findAttendancePaginated({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortDir },
      }),
      hrRepository.countAttendance({ where }),
    ]);

    const projectSupervisorMap = new Map();
    supervisorsList.forEach((s) => {
      (s.projectIds || (s.projectId ? [s.projectId] : [])).forEach((pid) => {
        if (pid && !projectSupervisorMap.has(pid)) {
          projectSupervisorMap.set(pid, { id: s.id, fullName: s.fullName, email: s.email });
        }
      });
    });

    const enrichedRecords = records.map((r) => {
      const effectiveProjectId = r.projectId || r.employee?.assignedProjectId;
      const fallbackSup = effectiveProjectId ? projectSupervisorMap.get(effectiveProjectId) : null;
      const supObj = r.recordedBy || fallbackSup || null;
      return {
        ...r,
        projectId: effectiveProjectId || r.projectId,
        projectName: r.project?.projectName || r.employee?.assignedProject?.projectName || "Site",
        supervisorId: supObj?.id || null,
        supervisorName: supObj?.fullName || "Site Supervisor",
        recordedBy: supObj,
      };
    });

    return {
      records: enrichedRecords,
      supervisors: supervisorsList,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  async getWorkerAttendance(workerId, { startDate, endDate, month, year } = {}) {
    const employee = await hrRepository.findEmployeeById(workerId);
    if (!employee) {
      throw new Error("Worker not found");
    }

    let dateWhere = {};
    if (startDate || endDate) {
      if (startDate) dateWhere.gte = new Date(startDate);
      if (endDate) dateWhere.lte = new Date(endDate);
    } else if (month && year) {
      const m = parseInt(month, 10);
      const y = parseInt(year, 10);
      dateWhere.gte = new Date(Date.UTC(y, m - 1, 1));
      dateWhere.lte = new Date(Date.UTC(y, m, 0, 23, 59, 59));
    }

    const logs = await prisma.attendance.findMany({
      where: {
        employeeId: workerId,
        ...(Object.keys(dateWhere).length > 0 ? { date: dateWhere } : {}),
      },
      orderBy: { date: "desc" },
      include: {
        project: {
          select: { projectName: true, projectCode: true },
        },
      },
    });

    let presentDays = 0;
    let lateDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let leaveDays = 0;
    let totalWorkHours = 0;
    let totalOvertimeHours = 0;

    logs.forEach((l) => {
      if (l.status === "PRESENT") presentDays++;
      else if (l.status === "LATE") lateDays++;
      else if (l.status === "HALF_DAY") halfDays++;
      else if (l.status === "ABSENT") absentDays++;
      else if (l.status === "ON_LEAVE") leaveDays++;

      totalWorkHours += Number(l.workHours || 0);
      totalOvertimeHours += Number(l.overtimeHours || 0);
    });

    const effectivePresent = presentDays + lateDays + halfDays * 0.5;
    const workingDays = logs.length;
    const rate = workingDays > 0 ? Math.round((effectivePresent / workingDays) * 100) : 0;

    return {
      worker: {
        id: employee.id,
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        trade: employee.trade,
        phone: employee.phone,
        dailyRate: employee.dailyRate,
        monthlySalary: employee.monthlySalary,
        employmentType: employee.employmentType,
        assignedProject: employee.assignedProject,
      },
      summary: {
        totalLoggedDays: logs.length,
        presentDays,
        lateDays,
        halfDays,
        absentDays,
        leaveDays,
        effectivePresent,
        attendanceRate: rate,
        totalWorkHours: Math.round(totalWorkHours * 10) / 10,
        totalOvertimeHours: Math.round(totalOvertimeHours * 10) / 10,
      },
      logs,
    };
  },

  async getAttendanceReports({ startDate, endDate, projectId, month, year } = {}) {
    const currentYear = year ? parseInt(year, 10) : new Date().getFullYear();
    const currentMonth = month ? parseInt(month, 10) : new Date().getMonth() + 1;

    let dateGte, dateLte;
    if (startDate && endDate) {
      dateGte = new Date(startDate);
      dateLte = new Date(endDate);
    } else {
      dateGte = new Date(Date.UTC(currentYear, currentMonth - 1, 1));
      dateLte = new Date(Date.UTC(currentYear, currentMonth, 0, 23, 59, 59));
    }

    const empWhere = { status: { in: ["ACTIVE", "ON_LEAVE"] } };
    if (projectId && projectId !== "all") {
      empWhere.assignedProjectId = projectId;
    }

    const employees = await prisma.employee.findMany({
      where: empWhere,
      orderBy: { fullName: "asc" },
      include: {
        assignedProject: { select: { projectName: true, projectCode: true } },
        attendanceLogs: {
          where: {
            date: { gte: dateGte, lte: dateLte },
          },
        },
      },
    });

    const reportRows = employees.map((emp) => {
      let present = 0;
      let late = 0;
      let halfDay = 0;
      let absent = 0;
      let onLeave = 0;
      let totalWorkHours = 0;
      let totalOvertimeHours = 0;

      emp.attendanceLogs.forEach((l) => {
        if (l.status === "PRESENT") present++;
        else if (l.status === "LATE") late++;
        else if (l.status === "HALF_DAY") halfDay++;
        else if (l.status === "ABSENT") absent++;
        else if (l.status === "ON_LEAVE") onLeave++;

        totalWorkHours += Number(l.workHours || 0);
        totalOvertimeHours += Number(l.overtimeHours || 0);
      });

      const effectiveDays = present + late + halfDay * 0.5;
      const totalDays = emp.attendanceLogs.length;
      const rate = totalDays > 0 ? Math.round((effectiveDays / totalDays) * 100) : 0;

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        trade: emp.trade,
        employmentType: emp.employmentType,
        assignedProject: emp.assignedProject?.projectName || "Unassigned",
        presentDays: present,
        lateDays: late,
        halfDays: halfDay,
        absentDays: absent,
        leaveDays: onLeave,
        effectiveDays,
        totalWorkHours: Math.round(totalWorkHours * 10) / 10,
        totalOvertimeHours: Math.round(totalOvertimeHours * 10) / 10,
        attendanceRate: rate,
      };
    });

    const totalWorkHours = reportRows.reduce((sum, r) => sum + r.totalWorkHours, 0);
    const totalOT = reportRows.reduce((sum, r) => sum + r.totalOvertimeHours, 0);
    const avgRate = reportRows.length > 0
      ? Math.round(reportRows.reduce((sum, r) => sum + r.attendanceRate, 0) / reportRows.length)
      : 0;

    return {
      period: {
        startDate: dateGte.toISOString().split("T")[0],
        endDate: dateLte.toISOString().split("T")[0],
        month: currentMonth,
        year: currentYear,
      },
      projectId: projectId || "all",
      totalWorkers: reportRows.length,
      overallSummary: {
        totalWorkHours: Math.round(totalWorkHours * 10) / 10,
        totalOvertimeHours: Math.round(totalOT * 10) / 10,
        averageAttendanceRate: avgRate,
      },
      rows: reportRows,
    };
  },

  async getLeaveRequests({ page = 1, limit = 20, status = "", employeeId = "" }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (status && status.trim()) where.status = status.trim();
    if (employeeId && employeeId.trim()) where.employeeId = employeeId.trim();

    const [leaves, total] = await Promise.all([
      hrRepository.findLeaves({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: "desc" },
      }),
      hrRepository.countLeaves({ where }),
    ]);

    return {
      leaves,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  async submitLeaveRequest(data, actorId) {
    const employee = await hrRepository.findEmployeeById(data.employeeId);
    if (!employee) {
      throw new Error("Employee not found");
    }

    const leave = await hrRepository.createLeave({
      employeeId: data.employeeId,
      leaveType: data.leaveType,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      reason: data.reason ? data.reason.trim() : null,
      status: "PENDING",
    });

    // Trigger real-time notification
    try {
      await notificationService.createNotification({
        title: "New Leave Application",
        message: `${employee.fullName} submitted a ${data.leaveType} leave request`,
        type: "INFO",
        category: "LEAVE",
        link: "/hr/leaves",
      });
    } catch (notifErr) {
      console.warn("Notification dispatch failed:", notifErr.message);
    }

    return leave;
  },

  async reviewLeaveRequest(id, status, reviewerNote, actorId) {
    const leave = await prisma.leaveRequest.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!leave) {
      throw new Error("Leave request not found");
    }

    const updated = await hrRepository.updateLeave(id, {
      status,
      reviewerNote: reviewerNote || null,
      reviewedById: actorId,
    });

    // If approved, update employee status to ON_LEAVE
    if (status === "APPROVED") {
      await prisma.employee.update({
        where: { id: leave.employeeId },
        data: { status: "ON_LEAVE" },
      });
    } else if (status === "REJECTED" && leave.employee.status === "ON_LEAVE") {
      await prisma.employee.update({
        where: { id: leave.employeeId },
        data: { status: "ACTIVE" },
      });
    }

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "REVIEW_LEAVE",
          entityType: "LeaveRequest",
          entityId: id,
          details: { status, reviewerNote },
        },
      });
    } catch (auditErr) {
      console.warn("Audit log creation failed:", auditErr.message);
    }

    // Trigger real-time notification
    try {
      await notificationService.createNotification({
        title: `Leave Request ${status === "APPROVED" ? "Approved" : "Rejected"}`,
        message: `Leave request for ${leave.employee.fullName} was marked as ${status.toLowerCase()}`,
        type: status === "APPROVED" ? "SUCCESS" : "WARNING",
        category: "LEAVE",
        link: "/hr/leaves",
      });
    } catch (notifErr) {
      console.warn("Notification dispatch failed:", notifErr.message);
    }

    return updated;
  },

  async getPayrollSheet({ month, year, projectId }) {
    const currentYear = year ? parseInt(year, 10) : new Date().getFullYear();
    const currentMonth = month ? parseInt(month, 10) : new Date().getMonth() + 1;

    const startDate = new Date(Date.UTC(currentYear, currentMonth - 1, 1));
    const endDate = new Date(Date.UTC(currentYear, currentMonth, 0, 23, 59, 59));

    const empWhere = { status: { in: ["ACTIVE", "ON_LEAVE"] } };
    if (projectId && projectId !== "all") {
      empWhere.assignedProjectId = projectId;
    }

    const employees = await prisma.employee.findMany({
      where: empWhere,
      include: {
        assignedProject: {
          select: { projectName: true, projectCode: true },
        },
        attendanceLogs: {
          where: {
            date: {
              gte: startDate,
              lte: endDate,
            },
          },
        },
      },
    });

    const payroll = employees.map((emp) => {
      let daysPresent = 0;
      let daysHalfDay = 0;
      let totalOvertimeHours = 0;

      emp.attendanceLogs.forEach((log) => {
        if (log.status === "PRESENT" || log.status === "LATE") daysPresent += 1;
        if (log.status === "HALF_DAY") daysHalfDay += 0.5;
        if (log.overtimeHours) totalOvertimeHours += Number(log.overtimeHours);
      });

      const effectiveDays = daysPresent + daysHalfDay;
      const dailyRate = Number(emp.dailyRate || 0);
      const monthlySalary = Number(emp.monthlySalary || 0);

      // Hourly rate calculation for overtime (standard 8-hour workday)
      const hourlyRate = dailyRate > 0 ? dailyRate / 8 : monthlySalary > 0 ? monthlySalary / 160 : 0;
      const overtimePay = totalOvertimeHours * hourlyRate * 1.5; // 1.5x overtime multiplier

      let basePay = 0;
      if (emp.employmentType === "DAILY_LABORER" || dailyRate > 0) {
        basePay = effectiveDays * dailyRate;
      } else if (monthlySalary > 0) {
        basePay = monthlySalary;
      }

      const grossPay = basePay + overtimePay;

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        trade: emp.trade,
        employmentType: emp.employmentType,
        assignedProject: emp.assignedProject?.projectName || "Unassigned",
        dailyRate,
        monthlySalary,
        effectiveDays,
        totalOvertimeHours,
        basePay: Math.round(basePay * 100) / 100,
        overtimePay: Math.round(overtimePay * 100) / 100,
        grossPay: Math.round(grossPay * 100) / 100,
        currency: emp.currency || "ETB",
      };
    });

    const totalGross = payroll.reduce((sum, item) => sum + item.grossPay, 0);
    const totalOT = payroll.reduce((sum, item) => sum + item.overtimePay, 0);

    return {
      month: currentMonth,
      year: currentYear,
      totalWorkers: payroll.length,
      totalGrossPayout: Math.round(totalGross * 100) / 100,
      totalOvertimePayout: Math.round(totalOT * 100) / 100,
      currency: "ETB",
      items: payroll,
    };
  },

  async getHRMetrics(targetDate) {
    const [legacy, comprehensive] = await Promise.all([
      hrRepository.getMetrics(),
      this.getComprehensiveHROverview(targetDate),
    ]);
    return {
      ...legacy,
      ...comprehensive.cards,
      ...comprehensive,
    };
  },

  async getProjects(filters = {}) {
    return hrRepository.findProjects(filters);
  },

  async getAvailableWorkers() {
    const SYSTEM_USER_ROLES = [
      "GENERAL_MANAGER",
      "PROJECT_MANAGER",
      "HR_MANAGER",
      "SITE_ENGINEER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
      "SUPERVISOR",
      "SUPERVISER",
    ];

    const workers = await prisma.employee.findMany({
      where: {
        assignedProjectId: null,
        status: "ACTIVE",
        trade: { notIn: SYSTEM_USER_ROLES },
      },
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        trade: true,
        employmentType: true,
        phone: true,
        dailyRate: true,
        monthlySalary: true,
        status: true,
      },
      orderBy: { fullName: "asc" },
    });
    return workers;
  },

  async assignWorkerToProject(
    { employeeId, workerId, employeeIds, workerIds, projectId, jobRole, roleOnProject, workTeam, startDate, endDate, notes, requestNumber },
    actorId
  ) {
    const rawIds = Array.isArray(employeeIds)
      ? employeeIds
      : Array.isArray(workerIds)
      ? workerIds
      : [employeeId || workerId];
    const targetIds = [...new Set(rawIds.filter(Boolean))];
    const targetJobRole = (jobRole || roleOnProject || "").trim();

    if (targetIds.length === 0 || !projectId) {
      throw new Error("At least one Worker ID and a Destination Project ID are required");
    }

    const parsedStartDate = startDate ? new Date(startDate) : new Date();
    if (Number.isNaN(parsedStartDate.getTime())) {
      throw new Error("Valid Deployment Start Date is required");
    }
    const parsedEndDate = endDate ? new Date(endDate) : null;
    if (parsedEndDate && Number.isNaN(parsedEndDate.getTime())) {
      throw new Error("Invalid Expected End Date");
    }

    const [project, employees, existingActives] = await Promise.all([
      prisma.project.findUnique({ where: { id: projectId } }),
      prisma.employee.findMany({ where: { id: { in: targetIds } } }),
      prisma.projectAssignment.findMany({
        where: { employeeId: { in: targetIds }, status: "ACTIVE" },
        include: { project: { select: { id: true, projectName: true } } },
      }),
    ]);

    if (!project) throw new Error("Destination project not found");
    if (project.archivedAt) throw new Error("Cannot assign workers to an archived project");

    if (employees.length !== targetIds.length) {
      throw new Error("One or more selected workers could not be found");
    }

    const empById = new Map(employees.map((e) => [e.id, e]));

    const unavailable = employees.filter((e) => e.status !== "ACTIVE" || e.assignedProjectId !== null);
    if (unavailable.length > 0) {
      const names = unavailable.map((e) => `${e.fullName} (${e.employeeCode || e.status})`).join(", ");
      throw new Error(`Selected worker(s) are no longer available for assignment: ${names}`);
    }

    if (existingActives.length > 0) {
      const conflicts = existingActives
        .map((a) => `${empById.get(a.employeeId)?.fullName || a.employeeId} → "${a.project?.projectName || "another project"}"`)
        .join("; ");
      throw new Error(`Active assignment conflict detected: ${conflicts}. Use Transfer instead.`);
    }

    const assignments = await prisma.$transaction(
      async (tx) => {
        // Optimistic concurrency guard: claim all selected unassigned active workers first
        const claimed = await tx.employee.updateMany({
          where: {
            id: { in: targetIds },
            assignedProjectId: null,
            status: "ACTIVE",
          },
          data: {
            assignedProjectId: projectId,
            ...(workTeam ? { workTeam } : {}),
          },
        });

        if (claimed.count !== targetIds.length) {
          throw new Error("One or more selected workers are no longer available. Please refresh and try again.");
        }

        const assignmentRows = employees.map((emp) => ({
          employeeId: emp.id,
          projectId,
          jobRole: targetJobRole || emp.trade,
          workTeam: workTeam || emp.workTeam || "Main Team",
          startDate: parsedStartDate,
          endDate: parsedEndDate,
          status: "ACTIVE",
          notes: notes || null,
          assignedById: actorId,
        }));

        await tx.projectAssignment.createMany({
          data: assignmentRows,
        });

        const createdAssignments = await tx.projectAssignment.findMany({
          where: {
            employeeId: { in: targetIds },
            projectId,
            status: "ACTIVE",
          },
          include: { project: true, employee: true },
        });

        if (actorId && createdAssignments.length > 0) {
          await tx.auditLog.create({
            data: {
              actorUserId: actorId,
              action: targetIds.length > 1 ? "ASSIGN_WORKERS_BATCH" : "ASSIGN_WORKER_PROJECT",
              entityType: "ProjectAssignment",
              entityId: createdAssignments[0].id,
              details: {
                projectId,
                count: createdAssignments.length,
                employeeIds: targetIds,
                jobRole: targetJobRole || null,
              },
            },
          });
        }

        return createdAssignments;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const extractedRef =
      (requestNumber && String(requestNumber).trim()) ||
      (notes && String(notes).match(/RR-\d{4}-\d+/)?.[0]) ||
      null;

    let linkedWorkerRequest = null;
    if (extractedRef) {
      const wr = await prisma.workerRequest.findFirst({
        where: {
          projectId,
          OR: [
            { description: { contains: extractedRef } },
            { justification: { contains: extractedRef } },
          ],
        },
        include: { items: true },
      });
      if (wr) {
        const normalizedTarget = targetJobRole.toUpperCase().replace(/\s+/g, "_").replace(/S$/, "");
        const matchedItem =
          wr.items.find((it) => it.trade === normalizedTarget && it.assignedQuantity < it.approvedQuantity) ||
          wr.items.find((it) => it.assignedQuantity < it.approvedQuantity) ||
          wr.items[0];
        if (matchedItem) {
          const newAssigned = Math.min(matchedItem.approvedQuantity, matchedItem.assignedQuantity + employees.length);
          await prisma.workerRequestItem.update({
            where: { id: matchedItem.id },
            data: { assignedQuantity: newAssigned },
          });
          await prisma.projectAssignment.updateMany({
            where: { id: { in: assignments.map((a) => a.id) } },
            data: { workerRequestItemId: matchedItem.id },
          });
          const refreshedItems = await prisma.workerRequestItem.findMany({
            where: { workerRequestId: wr.id },
          });
          const totalApproved = refreshedItems.reduce((s, i) => s + i.approvedQuantity, 0);
          const totalAssigned = refreshedItems.reduce((s, i) => s + i.assignedQuantity, 0);
          const nextWrStatus =
            totalAssigned >= totalApproved && totalApproved > 0
              ? "FULFILLED"
              : totalAssigned > 0
              ? "PARTIALLY_FULFILLED"
              : wr.status;
          linkedWorkerRequest = await prisma.workerRequest.update({
            where: { id: wr.id },
            data: { status: nextWrStatus },
            select: { id: true, requestNumber: true, status: true, siteEngineerId: true },
          });
        }
      }
    }

    try {
      await notificationService.createNotification({
        title: employees.length > 1 ? "Workers Assigned to Project" : "Worker Assigned to Project",
        message:
          employees.length > 1
            ? `${employees.length} workers deployed to "${project.projectName}"`
            : `${employees[0].fullName} (${employees[0].trade}) assigned to "${project.projectName}"`,
        type: "INFO",
        category: "WORKFORCE",
        link: "/hr/employees",
      });

      if (extractedRef) {
        const isFulfilled = linkedWorkerRequest?.status === "FULFILLED";
        const notifyTargets = [
          project.projectManagerId,
          linkedWorkerRequest?.siteEngineerId,
        ].filter(Boolean);
        await Promise.all(
          [...new Set(notifyTargets)].map((uid) =>
            notificationService.createNotification({
              userId: uid,
              projectId,
              title: isFulfilled
                ? `Workforce Request Approved & Assigned (${extractedRef})`
                : `HR Assigned Workers (${extractedRef})`,
              message: `${employees.length} worker(s) assigned to "${project.projectName}" for ${extractedRef}. Status: ${isFulfilled ? "APPROVED" : "PARTIALLY ASSIGNED"}.`,
              type: isFulfilled ? "SUCCESS" : "INFO",
              category: "WORKFORCE",
              link: uid === project.projectManagerId ? "/project-manager/workforce" : "/site-engineer/workforce",
            }).catch(() => null)
          )
        );
      }
    } catch (e) {
      console.warn("Assignment notification warning:", e.message);
    }

    return targetIds.length === 1 && !Array.isArray(employeeIds) && !Array.isArray(workerIds)
      ? assignments[0]
      : { count: assignments.length, assignments };
  },

  async transferWorker({ employeeId, workerId, toProjectId, projectId, effectiveDate, jobRole, roleOnProject, newRole, workTeam, reason, notes }, actorId) {
    const targetEmployeeId = employeeId || workerId;
    const destinationProjectId = toProjectId || projectId;
    const targetJobRole = newRole || jobRole || roleOnProject;
    const targetReason = reason || notes;

    if (!targetEmployeeId || !destinationProjectId) {
      throw new Error("Worker ID and Target Project ID are required");
    }

    const [employee, toProject] = await Promise.all([
      prisma.employee.findUnique({ where: { id: targetEmployeeId } }),
      prisma.project.findUnique({ where: { id: destinationProjectId } }),
    ]);

    if (!employee) throw new Error("Worker not found");
    if (!toProject) throw new Error("Target project not found");

    const transferDate = effectiveDate ? new Date(effectiveDate) : new Date();

    // Close any currently active assignment
    await prisma.projectAssignment.updateMany({
      where: { employeeId: targetEmployeeId, status: "ACTIVE" },
      data: {
        status: "TRANSFERRED",
        endDate: transferDate,
      },
    });

    // Create new assignment
    const newAssignment = await prisma.projectAssignment.create({
      data: {
        employeeId: targetEmployeeId,
        projectId: destinationProjectId,
        jobRole: targetJobRole || employee.trade,
        workTeam: workTeam || employee.workTeam || "Main Team",
        startDate: transferDate,
        status: "ACTIVE",
        notes: targetReason ? `Transfer reason: ${targetReason}` : "Project transfer",
        assignedById: actorId,
      },
      include: { project: true, employee: true },
    });

    // Update employee current project
    await prisma.employee.update({
      where: { id: targetEmployeeId },
      data: {
        assignedProjectId: destinationProjectId,
        workTeam: workTeam || employee.workTeam,
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "TRANSFER_WORKER_PROJECT",
          entityType: "ProjectAssignment",
          entityId: newAssignment.id,
          details: { employeeId: targetEmployeeId, toProjectId: destinationProjectId, reason: targetReason },
        },
      });

      await notificationService.createNotification({
        title: "Worker Transferred to Site",
        message: `${employee.fullName} transferred to project "${toProject.projectName}"`,
        type: "INFO",
        category: "WORKFORCE",
        link: "/hr/employees",
      });
    } catch (e) {
      console.warn("Transfer notification warning:", e.message);
    }

    return newAssignment;
  },

  async getWorkerAssignments(employeeId) {
    const assignments = await prisma.projectAssignment.findMany({
      where: { employeeId },
      include: {
        project: { select: { projectName: true, projectCode: true, location: true, status: true } },
      },
      orderBy: { startDate: "desc" },
    });
    return assignments;
  },

  /**
   * Return a temporary daily worker request for more information / supervisor correction
   */
  async returnTemporaryWorkerRequest(id, reason, actorId) {
    const existing = await hrRepository.findEmployeeById(id);
    if (!existing) {
      throw new Error("Worker not found");
    }

    if (!reason || !reason.trim()) {
      throw new Error("A reason is required when returning a temporary worker request for more information");
    }

    const updated = await hrRepository.updateEmployee(id, {
      status: "RETURNED",
    });

    try {
      if (actorId) {
        await prisma.auditLog.create({
          data: {
            actorUserId: actorId,
            action: "RETURN_TEMPORARY_WORKER_REQUEST",
            entityType: "Employee",
            entityId: id,
            details: {
              employeeCode: updated.employeeCode,
              fullName: updated.fullName,
              reason: reason.trim(),
              status: "RETURNED",
            },
          },
        });
      }

      await notificationService.createNotification({
        recipientRole: "SUPERVISOR",
        title: "Temporary Worker Request Returned by HR",
        message: `HR returned daily worker application for ${updated.fullName} (${updated.employeeCode}). Reason: "${reason.trim()}". Please review and update details.`,
        type: "WARNING",
        category: "WORKFORCE",
        link: "/supervisor/workers",
      });
    } catch (e) {
      console.warn("Audit/Notification warning:", e.message);
    }

    return updated;
  },

  /**
   * Fetch all temporary worker requests / daily worker registrations for HR review
   */
  async getTemporaryWorkerRequests({ status = "ALL", projectId = "", search = "", page = 1, limit = 20 }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where = {};

    if (status && status !== "ALL") {
      where.status = status;
    } else {
      // By default include pending, returned, approved, and rejected temporary/daily workers
      where.OR = [
        { status: { in: ["PENDING_APPROVAL", "PENDING", "RETURNED"] } },
        { employmentType: { in: ["DAILY_LABORER", "CONTRACT", "TEMPORARY"] } },
      ];
    }

    if (projectId && projectId !== "ALL") {
      where.assignedProjectId = projectId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.AND = [
        {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { employeeCode: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
            { trade: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }

    const [requests, total, countsGroup] = await Promise.all([
      prisma.employee.findMany({
        where,
        skip,
        take: limitNum,
        include: {
          assignedProject: {
            select: { id: true, projectName: true, projectCode: true, location: true },
          },
          projectAssignments: {
            take: 1,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              assignedById: true,
              notes: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.employee.count({ where }),
      prisma.employee.groupBy({
        by: ["status"],
        where: {
          OR: [
            { status: { in: ["PENDING_APPROVAL", "PENDING", "RETURNED"] } },
            { employmentType: { in: ["DAILY_LABORER", "CONTRACT", "TEMPORARY"] } },
          ],
        },
        _count: true,
      }),
    ]);

    // Resolve creator / submitter information (Assigned user or Site Supervisor)
    const assignedByIds = [...new Set(requests.map((r) => r.projectAssignments?.[0]?.assignedById).filter(Boolean))];
    const projectIds = [...new Set(requests.map((r) => r.assignedProjectId).filter(Boolean))];

    const [submitterUsers, projectSupervisors] = await Promise.all([
      assignedByIds.length > 0
        ? prisma.user.findMany({
            where: { id: { in: assignedByIds } },
            select: { id: true, fullName: true, role: { select: { name: true } } },
          })
        : [],
      projectIds.length > 0
        ? prisma.projectStaffAssignment.findMany({
            where: {
              projectId: { in: projectIds },
              role: { in: ["SUPERVISOR", "SUPERVISER", "SITE_ENGINEER"] },
              status: "ACTIVE",
            },
            include: {
              user: { select: { id: true, fullName: true, role: { select: { name: true } } } },
            },
            orderBy: { isPrimary: "desc" },
          })
        : [],
    ]);

    const userMap = new Map(submitterUsers.map((u) => [u.id, u]));
    const projectSupMap = new Map();
    projectSupervisors.forEach((ps) => {
      if (ps.user && !projectSupMap.has(ps.projectId)) {
        projectSupMap.set(ps.projectId, ps.user);
      }
    });

    // Pinned sort: Pending requests ALWAYS at the top, then returned, then active, then rejected
    const statusPriority = {
      PENDING_APPROVAL: 1,
      PENDING: 1,
      RETURNED: 2,
      ACTIVE: 3,
      APPROVED: 3,
      REJECTED: 4,
    };
    const sortedRequests = [...requests].sort((a, b) => {
      const pA = statusPriority[a.status] || 99;
      const pB = statusPriority[b.status] || 99;
      if (pA !== pB) return pA - pB;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const counts = {
      pending: 0,
      approved: 0,
      rejected: 0,
      returned: 0,
      total,
    };

    countsGroup.forEach((g) => {
      const st = (g.status || "").toUpperCase();
      if (st === "PENDING_APPROVAL" || st === "PENDING") counts.pending += g._count;
      else if (st === "ACTIVE" || st === "APPROVED") counts.approved += g._count;
      else if (st === "REJECTED") counts.rejected += g._count;
      else if (st === "RETURNED") counts.returned += g._count;
    });

    return {
      requests: sortedRequests.map((r) => {
        const assignment = r.projectAssignments?.[0];
        const creatorUser = assignment?.assignedById ? userMap.get(assignment.assignedById) : null;
        const supUser = r.assignedProjectId ? projectSupMap.get(r.assignedProjectId) : null;

        const submitterName = creatorUser?.fullName || supUser?.fullName || "Site Supervisor";
        const submitterRole = creatorUser?.role?.name || supUser?.role?.name || "SUPERVISOR";
        const submissionNotes = assignment?.notes || "On-site daily worker registration";
        const submittedAt = assignment?.createdAt || r.createdAt;

        return {
          id: r.id,
          employeeCode: r.employeeCode,
          fullName: r.fullName,
          phone: r.phone,
          trade: r.trade,
          employmentType: r.employmentType,
          dailyRate: r.dailyRate ? Number(r.dailyRate) : 400,
          currency: r.currency || "ETB",
          workTeam: r.workTeam || "Site Crew",
          nationalId: r.nationalId,
          emergencyContactName: r.emergencyContactName,
          emergencyContactPhone: r.emergencyContactPhone,
          status: r.status,
          projectId: r.assignedProjectId,
          projectName: r.assignedProject?.projectName || "Unassigned Site",
          projectCode: r.assignedProject?.projectCode || "",
          projectLocation: r.assignedProject?.location || "Site Location",
          createdAt: r.createdAt,
          submittedBy: {
            name: submitterName,
            role: submitterRole,
            notes: submissionNotes,
            submittedAt,
          },
        };
      }),
      counts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  /**
   * Comprehensive HR Overview Dashboard with real database metrics
   */
  async getComprehensiveHROverview(targetDateStr) {
    const selectedDate = targetDateStr
      ? new Date(targetDateStr)
      : new Date();
    selectedDate.setUTCHours(0, 0, 0, 0);

    const now = new Date();
    const in14Days = new Date();
    in14Days.setDate(in14Days.getDate() + 14);

    const in30Days = new Date();
    in30Days.setDate(in30Days.getDate() + 30);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      totalWorkers,
      activeWorkers,
      permanentWorkers,
      temporaryWorkers,
      assignedWorkers,
      pendingTemporaryRequests,
      activeAssignments,
      unassignedWorkers,
      presentRecords,
      absentRecords,
      lateRecords,
      halfDayRecords,
      onLeaveRecords,
      approvedTemporaryRegistrations,
      returnedTemporaryRegistrations,
      contractsExpiringSoon,
      expiredContracts,
      newWorkersLast7Days,
      assignmentsLast7Days,
      temporarySubmittedLast7Days,
      discrepanciesLast7Days,
      recentRegistrations,
      recentAssignments,
      pendingRequests,
      assignmentsEndingSoon,
      allActiveProjects,
      todayAttendancesByProject,
      auditLogs,
    ] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: "ACTIVE" } }),
      prisma.employee.count({ where: { employmentType: { in: ["FULL_TIME", "PERMANENT"] } } }),
      prisma.employee.count({ where: { employmentType: { in: ["DAILY_LABORER", "TEMPORARY", "CONTRACT", "CONTRACT_WORKER"] } } }),
      prisma.employee.count({ where: { status: "ACTIVE", assignedProjectId: { not: null } } }),
      prisma.employee.count({ where: { status: { in: ["PENDING_APPROVAL", "PENDING"] } } }),
      prisma.projectAssignment.count({ where: { status: "ACTIVE" } }),
      prisma.employee.count({ where: { status: "ACTIVE", assignedProjectId: null } }),
      prisma.attendance.count({ where: { date: selectedDate, status: "PRESENT" } }),
      prisma.attendance.count({ where: { date: selectedDate, status: "ABSENT" } }),
      prisma.attendance.count({ where: { date: selectedDate, status: "LATE" } }),
      prisma.attendance.count({ where: { date: selectedDate, status: "HALF_DAY" } }),
      prisma.attendance.count({ where: { date: selectedDate, status: "ON_LEAVE" } }),
      prisma.employee.count({ where: { employmentType: { in: ["DAILY_LABORER", "TEMPORARY", "CONTRACT"] }, status: "ACTIVE" } }),
      prisma.employee.count({ where: { status: "RETURNED" } }),
      prisma.projectAssignment.count({ where: { status: "ACTIVE", endDate: { not: null, gte: now, lte: in30Days } } }),
      prisma.projectAssignment.count({ where: { endDate: { not: null, lt: now }, status: { in: ["ACTIVE", "EXPIRED"] } } }),
      prisma.employee.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      prisma.projectAssignment.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      prisma.employee.count({ where: { employmentType: { in: ["DAILY_LABORER", "TEMPORARY", "CONTRACT"] }, createdAt: { gte: sevenDaysAgo } } }),
      prisma.attendance.count({ where: { status: { in: ["ABSENT", "LATE"] }, date: { gte: sevenDaysAgo } } }),
      prisma.employee.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: { assignedProject: { select: { projectName: true, projectCode: true } } },
      }),
      prisma.projectAssignment.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          employee: { select: { fullName: true, employeeCode: true, trade: true } },
          project: { select: { projectName: true, projectCode: true, location: true } },
        },
      }),
      prisma.employee.findMany({
        where: { status: { in: ["PENDING_APPROVAL", "PENDING", "RETURNED"] } },
        take: 6,
        orderBy: { createdAt: "desc" },
        include: { assignedProject: { select: { projectName: true, projectCode: true } } },
      }),
      prisma.projectAssignment.findMany({
        where: {
          status: "ACTIVE",
          endDate: { not: null, gte: now, lte: in14Days },
        },
        take: 6,
        orderBy: { endDate: "asc" },
        include: {
          employee: { select: { fullName: true, employeeCode: true, trade: true, phone: true } },
          project: { select: { projectName: true, projectCode: true, location: true } },
        },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        include: {
          supervisor: { select: { id: true, fullName: true, phone: true } },
          _count: { select: { employees: true } },
        },
        orderBy: { projectName: "asc" },
      }),
      prisma.attendance.groupBy({
        by: ["projectId"],
        where: { date: selectedDate },
        _count: true,
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { fullName: true, role: true } } },
      }).catch(() => []),
    ]);

    // Check which projects with assigned workers have NO attendance submitted today
    const submittedProjectIds = new Set(todayAttendancesByProject.map((a) => a.projectId).filter(Boolean));
    const missingSubmissionsList = [];

    allActiveProjects.forEach((proj) => {
      const assignedCount = proj._count?.employees || 0;
      if (assignedCount > 0 && !submittedProjectIds.has(proj.id)) {
        missingSubmissionsList.push({
          projectId: proj.id,
          projectName: proj.projectName,
          projectCode: proj.projectCode,
          location: proj.location,
          assignedWorkers: assignedCount,
          supervisorName: proj.supervisor?.fullName || "Unassigned Supervisor",
          supervisorPhone: proj.supervisor?.phone || "N/A",
        });
      }
    });

    const presentToday = presentRecords + lateRecords + halfDayRecords;
    const absentToday = absentRecords;
    const missingAttendanceSubmissions = missingSubmissionsList.reduce((acc, p) => acc + p.assignedWorkers, 0);
    const recordsReceived = presentRecords + absentRecords + lateRecords + halfDayRecords + onLeaveRecords;
    const totalEligibleWorkers = assignedWorkers > 0 ? assignedWorkers : totalWorkers;

    // Workforce distribution list sorted by assigned workers desc
    const workforceDistribution = allActiveProjects
      .map((p) => ({
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location || "Site Location",
        assignedWorkers: p._count?.employees || 0,
        supervisorName: p.supervisor?.fullName || "Unassigned",
        hasSubmittedToday: submittedProjectIds.has(p.id),
      }))
      .sort((a, b) => b.assignedWorkers - a.assignedWorkers);

    // Dynamic recent activity summary bullets
    const summaryBullets = [
      `${newWorkersLast7Days} new worker${newWorkersLast7Days === 1 ? "" : "s"} registered.`,
      `${assignmentsLast7Days} worker${assignmentsLast7Days === 1 ? "" : "s"} assigned to a construction project.`,
      `${temporarySubmittedLast7Days} temporary worker registration${temporarySubmittedLast7Days === 1 ? "" : "s"} submitted by Supervisors.`,
      `${discrepanciesLast7Days} attendance discrepanc${discrepanciesLast7Days === 1 ? "y" : "ies"} reported.`,
    ];

    // Combine audit logs and recent records into a structured feed
    const activityFeed = [];
    if (auditLogs && auditLogs.length > 0) {
      auditLogs.forEach((log) => {
        activityFeed.push({
          id: log.id,
          title: log.action?.replace(/_/g, " ") || "Workforce Activity",
          description: log.entityType ? `${log.entityType} ${log.entityId ? "#" + log.entityId.slice(0, 6) : ""}` : "System event",
          actor: log.actor?.fullName || "System Admin",
          timestamp: log.createdAt,
          type: log.entityType || "AUDIT",
        });
      });
    }

    if (activityFeed.length === 0) {
      // Build feed from recent registrations & assignments
      recentRegistrations.forEach((emp) => {
        activityFeed.push({
          id: `reg-${emp.id}`,
          title: "Worker Registration",
          description: `${emp.fullName} (${emp.trade}) registered in workforce`,
          actor: "HR Department",
          timestamp: emp.createdAt,
          type: "REGISTRATION",
        });
      });
      recentAssignments.forEach((asn) => {
        activityFeed.push({
          id: `asn-${asn.id}`,
          title: "Project Assignment",
          description: `${asn.employee?.fullName || "Worker"} assigned to ${asn.project?.projectName || "Site"}`,
          actor: "Operations",
          timestamp: asn.createdAt,
          type: "ASSIGNMENT",
        });
      });
      activityFeed.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }

    return {
      workforceSummary: {
        totalRegisteredWorkers: totalWorkers,
        activeWorkers,
        permanentWorkers,
        temporaryWorkers,
      },
      workerAllocation: {
        assignedWorkers,
        availableWorkers: unassignedWorkers,
      },
      workforceDistribution,
      todayAttendance: {
        date: selectedDate.toISOString().split("T")[0],
        recordsReceived,
        totalEligible: totalEligibleWorkers,
        present: presentRecords,
        absent: absentRecords,
        late: lateRecords,
        halfDay: halfDayRecords,
        onLeave: onLeaveRecords,
        completionRate: totalEligibleWorkers > 0 ? Math.min(100, Math.round((recordsReceived / totalEligibleWorkers) * 100)) : 0,
      },
      temporaryRegistrationOverview: {
        pendingApproval: pendingTemporaryRequests,
        approvedRegistrations: approvedTemporaryRegistrations,
        returnedForCorrection: returnedTemporaryRegistrations,
      },
      contractOverview: {
        contractsExpiringSoon,
        expiredContracts,
      },
      recentWorkforceActivities: {
        summaryBullets,
        items: activityFeed.slice(0, 8),
      },
      // Legacy compatibility fields
      cards: {
        totalWorkers,
        activeWorkers,
        permanentWorkers,
        temporaryWorkers,
        assignedWorkers,
        availableWorkers: unassignedWorkers,
        pendingTemporaryRequests,
        pendingTemporaryWorkerApprovals: pendingTemporaryRequests,
        activeAssignments,
        unassignedWorkers,
        presentToday,
        absentToday,
        missingAttendanceSubmissions,
      },
      projectDistribution: workforceDistribution.map((p) => ({
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        workerCount: p.assignedWorkers,
        supervisorName: p.supervisorName,
        hasSubmittedToday: p.hasSubmittedToday,
      })),
      attendanceSummary: {
        date: selectedDate.toISOString().split("T")[0],
        present: presentRecords,
        late: lateRecords,
        halfDay: halfDayRecords,
        absent: absentRecords,
        onLeave: onLeaveRecords,
        totalLogged: recordsReceived,
      },
      recentRegistrations: recentRegistrations.map((emp) => ({
        id: emp.id,
        fullName: emp.fullName,
        employeeCode: emp.employeeCode,
        trade: emp.trade,
        employmentType: emp.employmentType,
        status: emp.status,
        projectName: emp.assignedProject?.projectName || "Unassigned",
        createdAt: emp.createdAt,
      })),
      recentAssignments: recentAssignments.map((a) => ({
        id: a.id,
        workerName: a.employee?.fullName || "Worker",
        workerCode: a.employee?.employeeCode || "",
        trade: a.jobRole || a.employee?.trade,
        projectName: a.project?.projectName || "Project Site",
        projectCode: a.project?.projectCode || "",
        location: a.project?.location || "",
        startDate: a.startDate,
        status: a.status,
      })),
      pendingRequests: pendingRequests.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        employeeCode: r.employeeCode,
        trade: r.trade,
        projectName: r.assignedProject?.projectName || "Site Project",
        projectCode: r.assignedProject?.projectCode || "",
        status: r.status,
        createdAt: r.createdAt,
      })),
      assignmentsEndingSoon: assignmentsEndingSoon.map((a) => {
        const diffMs = new Date(a.endDate) - now;
        const daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
        return {
          id: a.id,
          workerName: a.employee?.fullName || "Worker",
          workerCode: a.employee?.employeeCode || "",
          trade: a.jobRole || a.employee?.trade,
          phone: a.employee?.phone,
          projectName: a.project?.projectName || "Site",
          endDate: a.endDate,
          daysRemaining,
        };
      }),
      missingSubmissionsList,
    };
  },

  /**
   * Project & Site Assignments Listing with Filters & Pagination
   */
  async getProjectAssignmentsList({ status = "ALL", projectId = "", search = "", page = 1, limit = 15 }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 15));
    const skip = (pageNum - 1) * limitNum;

    const where = {};

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (projectId && projectId !== "ALL") {
      where.projectId = projectId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { employee: { fullName: { contains: q, mode: "insensitive" } } },
        { employee: { employeeCode: { contains: q, mode: "insensitive" } } },
        { project: { projectName: { contains: q, mode: "insensitive" } } },
        { project: { projectCode: { contains: q, mode: "insensitive" } } },
        { jobRole: { contains: q, mode: "insensitive" } },
      ];
    }

    const [assignments, total, totalAssignments, activeAssignments, unassignedWorkers] = await Promise.all([
      prisma.projectAssignment.findMany({
        where,
        skip,
        take: limitNum,
        include: {
          employee: {
            select: { id: true, fullName: true, employeeCode: true, trade: true, phone: true, status: true },
          },
          project: {
            select: { id: true, projectName: true, projectCode: true, location: true, status: true },
          },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      }),
      prisma.projectAssignment.count({ where }),
      prisma.projectAssignment.count(),
      prisma.projectAssignment.count({ where: { status: "ACTIVE" } }),
      prisma.employee.count({ where: { status: "ACTIVE", assignedProjectId: null } }),
    ]);

    return {
      assignments: assignments.map((a) => ({
        id: a.id,
        employeeId: a.employeeId,
        workerName: a.employee?.fullName || "Worker",
        workerCode: a.employee?.employeeCode || "",
        workerPhone: a.employee?.phone || "",
        workerTrade: a.employee?.trade || "LABORER",
        projectId: a.projectId,
        projectName: a.project?.projectName || "Project",
        projectCode: a.project?.projectCode || "",
        projectLocation: a.project?.location || "Site",
        jobRole: a.jobRole,
        workTeam: a.workTeam || "Main Team",
        startDate: a.startDate,
        endDate: a.endDate,
        status: a.status,
        notes: a.notes,
        createdAt: a.createdAt,
      })),
      metrics: {
        totalAssignments,
        activeAssignments,
        unassignedWorkers,
      },
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  },

  /**
   * End an assignment cleanly (record actual end date & reason, update worker availability)
   */
  async endProjectAssignment(assignmentId, { actualEndDate, reason }, actorId) {
    const existing = await prisma.projectAssignment.findUnique({
      where: { id: assignmentId },
      include: { employee: true, project: true },
    });

    if (!existing) {
      throw new Error("Assignment record not found");
    }

    if (existing.status !== "ACTIVE") {
      throw new Error(`Assignment is already ${existing.status.toLowerCase()}`);
    }

    const endDate = actualEndDate ? new Date(actualEndDate) : new Date();

    const updated = await prisma.projectAssignment.update({
      where: { id: assignmentId },
      data: {
        status: "COMPLETED",
        endDate,
        notes: reason ? `${existing.notes ? existing.notes + " • " : ""}Ended: ${reason}` : existing.notes,
      },
    });

    // Check if worker has other active assignments
    const otherActive = await prisma.projectAssignment.findFirst({
      where: {
        employeeId: existing.employeeId,
        id: { not: assignmentId },
        status: "ACTIVE",
      },
    });

    if (!otherActive) {
      await prisma.employee.update({
        where: { id: existing.employeeId },
        data: { assignedProjectId: null },
      });
    }

    try {
      if (actorId) {
        await prisma.auditLog.create({
          data: {
            actorUserId: actorId,
            action: "END_PROJECT_ASSIGNMENT",
            entityType: "ProjectAssignment",
            entityId: assignmentId,
            details: {
              employeeId: existing.employeeId,
              projectId: existing.projectId,
              actualEndDate: endDate,
              reason: reason || "Normal assignment completion",
            },
          },
        });
      }

      await notificationService.createNotification({
        title: "Site Assignment Completed",
        message: `${existing.employee?.fullName} has completed assignment on "${existing.project?.projectName}". Worker is now available for new assignments.`,
        type: "INFO",
        category: "WORKFORCE",
        link: "/hr/assignments",
      });
    } catch (e) {
      console.warn("Audit/Notification warning:", e.message);
    }

    return updated;
  },

  /**
   * Workforce Availability Overview (Available, Assigned, On Leave, Unavailable)
   */
  /**
   * Workforce & System Users Availability Overview (Workers & Operational Personnel)
   */
  async getWorkforceAvailability({ search = "", trade = "", category = "ALL", projectId = "", employmentType = "" } = {}) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const SYSTEM_USER_ROLES = [
      "GENERAL_MANAGER",
      "PROJECT_MANAGER",
      "HR_MANAGER",
      "SITE_ENGINEER",
      "ACCOUNTANT",
      "PROCUREMENT_OFFICER",
      "SUPERVISOR",
      "SUPERVISER",
    ];

    const empWhere = {
      trade: { notIn: SYSTEM_USER_ROLES },
    };

    if (search && search.trim()) {
      const q = search.trim();
      empWhere.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { employeeCode: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ];
    }
    if (trade && trade !== "ALL") {
      empWhere.trade = trade;
    }
    if (projectId && projectId !== "ALL") {
      if (projectId === "UNASSIGNED") {
        empWhere.assignedProjectId = null;
      } else {
        empWhere.assignedProjectId = projectId;
      }
    }
    if (employmentType && employmentType !== "ALL") {
      if (employmentType === "PERMANENT") {
        empWhere.employmentType = { in: ["PERMANENT", "FULL_TIME"] };
      } else if (employmentType === "CONTRACT") {
        empWhere.employmentType = "CONTRACT";
      } else if (employmentType === "DAILY") {
        empWhere.employmentType = { in: ["DAILY_LABORER", "DAILY", "CASUAL"] };
      } else {
        empWhere.employmentType = employmentType;
      }
    }

    const [allEmployees, activeLeaves, activeProjects, allUsers] = await Promise.all([
      prisma.employee.findMany({
        where: empWhere,
        include: {
          assignedProject: { select: { id: true, projectName: true, projectCode: true, location: true } },
          projectAssignments: {
            where: { status: "ACTIVE" },
            include: { project: { select: { id: true, projectName: true, projectCode: true, location: true } } },
            take: 1,
            orderBy: { startDate: "desc" },
          },
        },
        orderBy: { fullName: "asc" },
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: "APPROVED",
          startDate: { lte: today },
          endDate: { gte: today },
        },
        select: { employeeId: true, leaveType: true, startDate: true, endDate: true },
      }),
      prisma.project.findMany({
        where: { archivedAt: null },
        include: {
          _count: { select: { employees: true } },
          projectManager: { select: { id: true, fullName: true, email: true, phone: true } },
          supervisor: { select: { id: true, fullName: true, email: true, phone: true } },
          siteEngineer: { select: { id: true, fullName: true, email: true, phone: true } },
        },
        orderBy: { projectName: "asc" },
      }),
      prisma.user.findMany({
        include: {
          role: true,
          managedProjects: { where: { archivedAt: null }, select: { id: true, projectName: true, projectCode: true, location: true } },
          supervisedProjects: { where: { archivedAt: null }, select: { id: true, projectName: true, projectCode: true, location: true } },
          siteEngineerProjects: { where: { archivedAt: null }, select: { id: true, projectName: true, projectCode: true, location: true } },
          staffAssignments: {
            where: { status: "ACTIVE" },
            include: {
              project: { select: { id: true, projectName: true, projectCode: true, location: true, archivedAt: true } },
            },
          },
        },
        orderBy: { fullName: "asc" },
      }),
    ]);

    const leaveByEmployee = new Map();
    activeLeaves.forEach((l) => leaveByEmployee.set(l.employeeId, l));

    // 1. Process Physical Site Workers
    const categorized = {
      available: [],
      assigned: [],
      onLeave: [],
      unavailable: [],
      all: [],
    };

    let permanentCount = 0;
    let contractCount = 0;
    let dailyCount = 0;

    const projectWorkerMap = new Map();
    activeProjects.forEach((p) => {
      projectWorkerMap.set(p.id, {
        projectId: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        assignedCount: 0,
        permanentCount: 0,
        contractCount: 0,
        dailyCount: 0,
        permanentWorkers: [],
        contractWorkers: [],
        dailyWorkers: [],
        tradeMap: new Map(),
        workers: [],
        systemUsers: [],
        systemUsersByRoleMap: new Map(),
      });
    });

    const unassignedPool = {
      projectId: "UNASSIGNED",
      projectName: "Unassigned Talent Pool",
      projectCode: "POOL",
      location: "Available for Assignment",
      assignedCount: 0,
      permanentCount: 0,
      contractCount: 0,
      dailyCount: 0,
      permanentWorkers: [],
      contractWorkers: [],
      dailyWorkers: [],
      tradeMap: new Map(),
      workers: [],
    };

    let unassignedWorkerCount = 0;
    const tradeStatMap = new Map();

    allEmployees.forEach((emp) => {
      const activeAssignment = emp.projectAssignments?.[0];
      const activeLeave = leaveByEmployee.get(emp.id);
      const assignedProj = emp.assignedProject || activeAssignment?.project || null;

      // Normalize employment type
      const rawEt = (emp.employmentType || "").toUpperCase();
      let normEt = "DAILY";
      if (rawEt === "PERMANENT" || rawEt === "FULL_TIME") {
        normEt = "PERMANENT";
        permanentCount++;
      } else if (rawEt === "CONTRACT") {
        normEt = "CONTRACT";
        contractCount++;
      } else {
        dailyCount++;
      }

      const workerCard = {
        id: emp.id,
        fullName: emp.fullName,
        employeeCode: emp.employeeCode,
        trade: emp.trade || "GENERAL_LABORER",
        phone: emp.phone || "—",
        status: emp.status,
        employmentType: normEt,
        rawEmploymentType: emp.employmentType,
        dailyRate: emp.dailyRate ? Number(emp.dailyRate) : 400,
        monthlySalary: emp.monthlySalary ? Number(emp.monthlySalary) : null,
        workTeam: emp.workTeam || "Main Team",
        assignedProject: assignedProj,
        assignedProjectId: assignedProj?.id || null,
        assignmentStartDate: activeAssignment?.startDate || null,
        assignmentEndDate: activeAssignment?.endDate || null,
        activeLeave: activeLeave
          ? {
              leaveType: activeLeave.leaveType,
              startDate: activeLeave.startDate,
              endDate: activeLeave.endDate,
            }
          : null,
      };

      // Determine availability category
      let categoryType = "available";
      if (emp.status !== "ACTIVE") {
        categoryType = "unavailable";
        categorized.unavailable.push(workerCard);
      } else if (activeLeave) {
        categoryType = "onLeave";
        categorized.onLeave.push(workerCard);
      } else if (assignedProj) {
        categoryType = "assigned";
        categorized.assigned.push(workerCard);
      } else {
        categoryType = "available";
        categorized.available.push(workerCard);
      }
      workerCard.category = categoryType;
      categorized.all.push(workerCard);

      // Track project stats
      const trKey = (emp.trade || "GENERAL_LABORER").toUpperCase();
      const trLabel = trKey.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      if (assignedProj?.id && projectWorkerMap.has(assignedProj.id)) {
        const pObj = projectWorkerMap.get(assignedProj.id);
        pObj.assignedCount++;
        pObj.workers.push(workerCard);

        if (normEt === "PERMANENT") {
          pObj.permanentCount++;
          pObj.permanentWorkers.push(workerCard);
        } else if (normEt === "CONTRACT") {
          pObj.contractCount++;
          pObj.contractWorkers.push(workerCard);
        } else {
          pObj.dailyCount++;
          pObj.dailyWorkers.push(workerCard);
        }

        if (!pObj.tradeMap.has(trKey)) {
          pObj.tradeMap.set(trKey, { trade: trKey, tradeLabel: trLabel, count: 0, workers: [] });
        }
        const pTr = pObj.tradeMap.get(trKey);
        pTr.count++;
        pTr.workers.push(workerCard);
      } else {
        unassignedWorkerCount++;
        unassignedPool.assignedCount++;
        unassignedPool.workers.push(workerCard);

        if (normEt === "PERMANENT") {
          unassignedPool.permanentCount++;
          unassignedPool.permanentWorkers.push(workerCard);
        } else if (normEt === "CONTRACT") {
          unassignedPool.contractCount++;
          unassignedPool.contractWorkers.push(workerCard);
        } else {
          unassignedPool.dailyCount++;
          unassignedPool.dailyWorkers.push(workerCard);
        }

        if (!unassignedPool.tradeMap.has(trKey)) {
          unassignedPool.tradeMap.set(trKey, { trade: trKey, tradeLabel: trLabel, count: 0, workers: [] });
        }
        const uTr = unassignedPool.tradeMap.get(trKey);
        uTr.count++;
        uTr.workers.push(workerCard);
      }

      // Track company-wide trade stats
      if (!tradeStatMap.has(trKey)) {
        tradeStatMap.set(trKey, {
          trade: trKey,
          tradeLabel: trLabel,
          totalCount: 0,
          availableCount: 0,
          assignedCount: 0,
          onLeaveCount: 0,
          unavailableCount: 0,
          workers: [],
        });
      }
      const tStat = tradeStatMap.get(trKey);
      tStat.totalCount++;
      tStat.workers.push(workerCard);
      if (categoryType === "available") tStat.availableCount++;
      else if (categoryType === "assigned") tStat.assignedCount++;
      else if (categoryType === "onLeave") tStat.onLeaveCount++;
      else if (categoryType === "unavailable") tStat.unavailableCount++;
    });

    const byTrade = Array.from(tradeStatMap.values()).sort((a, b) => b.totalCount - a.totalCount);

    // 2. Process System Administrative Users & Staff
    const systemUserCards = [];
    const roleStatsMap = new Map();
    const projectStaffMap = new Map();

    activeProjects.forEach((p) => {
      projectStaffMap.set(p.id, {
        projectId: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        staffCount: 0,
        staff: [],
        byRoleMap: new Map(),
      });
    });

    allUsers.forEach((u) => {
      const assignedProjectsMap = new Map();

      // Check managedProjects (Project Manager)
      (u.managedProjects || []).forEach((p) => {
        if (p?.id) {
          assignedProjectsMap.set(p.id, {
            id: p.id,
            projectName: p.projectName,
            projectCode: p.projectCode,
            location: p.location,
            roleInProject: "Project Manager",
          });
        }
      });

      // Check supervisedProjects (Supervisor)
      (u.supervisedProjects || []).forEach((p) => {
        if (p?.id) {
          assignedProjectsMap.set(p.id, {
            id: p.id,
            projectName: p.projectName,
            projectCode: p.projectCode,
            location: p.location,
            roleInProject: "Site Supervisor",
          });
        }
      });

      // Check siteEngineerProjects (Site Engineer)
      (u.siteEngineerProjects || []).forEach((p) => {
        if (p?.id) {
          assignedProjectsMap.set(p.id, {
            id: p.id,
            projectName: p.projectName,
            projectCode: p.projectCode,
            location: p.location,
            roleInProject: "Site Engineer",
          });
        }
      });

      // Check staffAssignments
      (u.staffAssignments || []).forEach((sa) => {
        if (sa.project?.id && !sa.project.archivedAt && sa.status === "ACTIVE") {
          const roleLabel = sa.role
            ? sa.role.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
            : u.role?.name?.replace(/_/g, " ") || "Assigned Staff";
          assignedProjectsMap.set(sa.project.id, {
            id: sa.project.id,
            projectName: sa.project.projectName,
            projectCode: sa.project.projectCode,
            location: sa.project.location,
            roleInProject: roleLabel,
          });
        }
      });

      const assignedProjectsList = Array.from(assignedProjectsMap.values());
      const isAssigned = assignedProjectsList.length > 0;
      const availabilityStatus = !u.isActive
        ? "INACTIVE"
        : isAssigned
        ? "ASSIGNED"
        : "AVAILABLE";

      const roleKey = u.role?.name || "STAFF";
      const roleLabel = roleKey.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      const userCard = {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone || "—",
        roleName: roleKey,
        roleLabel,
        jobPosition: u.jobPosition || roleLabel,
        department: u.department || "Operations",
        profilePhotoUrl: u.profilePhotoUrl || null,
        isActive: u.isActive,
        isAssigned,
        availabilityStatus,
        assignedProjects: assignedProjectsList,
      };

      systemUserCards.push(userCard);

      // Track by role company-wide
      if (!roleStatsMap.has(roleKey)) {
        roleStatsMap.set(roleKey, {
          role: roleKey,
          roleLabel,
          totalCount: 0,
          assignedCount: 0,
          availableCount: 0,
          inactiveCount: 0,
          users: [],
          assignedUsers: [],
          availableUsers: [],
        });
      }
      const rStat = roleStatsMap.get(roleKey);
      rStat.totalCount++;
      rStat.users.push(userCard);
      if (!u.isActive) rStat.inactiveCount++;
      else if (isAssigned) {
        rStat.assignedCount++;
        rStat.assignedUsers.push(userCard);
      } else {
        rStat.availableCount++;
        rStat.availableUsers.push(userCard);
      }

      // Track by project
      assignedProjectsList.forEach((p) => {
        const staffObj = {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          roleName: roleKey,
          roleLabel,
          roleInProject: p.roleInProject,
          profilePhotoUrl: u.profilePhotoUrl,
        };

        if (projectStaffMap.has(p.id)) {
          const pStaff = projectStaffMap.get(p.id);
          pStaff.staffCount++;
          pStaff.staff.push(staffObj);

          if (!pStaff.byRoleMap.has(p.roleInProject)) {
            pStaff.byRoleMap.set(p.roleInProject, {
              roleInProject: p.roleInProject,
              count: 0,
              users: [],
            });
          }
          const prObj = pStaff.byRoleMap.get(p.roleInProject);
          prObj.count++;
          prObj.users.push(staffObj);
        }

        // Also add to projectWorkerMap's systemUsers
        if (projectWorkerMap.has(p.id)) {
          const pWork = projectWorkerMap.get(p.id);
          pWork.systemUsers.push(staffObj);

          if (!pWork.systemUsersByRoleMap.has(p.roleInProject)) {
            pWork.systemUsersByRoleMap.set(p.roleInProject, {
              roleInProject: p.roleInProject,
              count: 0,
              users: [],
            });
          }
          const prWork = pWork.systemUsersByRoleMap.get(p.roleInProject);
          prWork.count++;
          prWork.users.push(staffObj);
        }
      });
    });

    // Format byProject list with deep trade and contract arrays
    const byProject = Array.from(projectWorkerMap.values()).map((p) => ({
      ...p,
      byTrade: Array.from(p.tradeMap.values()).sort((a, b) => b.count - a.count),
      systemUsersByRole: Array.from(p.systemUsersByRoleMap.values()).sort((a, b) => b.count - a.count),
      percentage: categorized.assigned.length > 0
        ? Math.round((p.assignedCount / categorized.assigned.length) * 100)
        : 0,
    }));

    unassignedPool.byTrade = Array.from(unassignedPool.tradeMap.values()).sort((a, b) => b.count - a.count);

    const systemUserCounts = {
      total: systemUserCards.length,
      assigned: systemUserCards.filter((u) => u.availabilityStatus === "ASSIGNED").length,
      available: systemUserCards.filter((u) => u.availabilityStatus === "AVAILABLE").length,
      inactive: systemUserCards.filter((u) => u.availabilityStatus === "INACTIVE").length,
    };

    const systemUsersByRole = Array.from(roleStatsMap.values()).sort((a, b) => b.totalCount - a.totalCount);
    const systemUsersByProject = Array.from(projectStaffMap.values()).map((p) => ({
      ...p,
      byRole: Array.from(p.byRoleMap.values()).sort((a, b) => b.count - a.count),
    }));

    const unassignedStaffList = systemUserCards.filter((u) => u.availabilityStatus === "AVAILABLE");
    const unassignedStaffByRoleMap = new Map();
    unassignedStaffList.forEach((u) => {
      if (!unassignedStaffByRoleMap.has(u.roleName)) {
        unassignedStaffByRoleMap.set(u.roleName, {
          role: u.roleName,
          roleLabel: u.roleLabel,
          count: 0,
          users: [],
        });
      }
      const obj = unassignedStaffByRoleMap.get(u.roleName);
      obj.count++;
      obj.users.push(u);
    });
    const unassignedStaffByRole = Array.from(unassignedStaffByRoleMap.values()).sort((a, b) => b.count - a.count);

    // Recommendations for projects with low workforce
    const projectShortages = activeProjects
      .filter((p) => (p._count?.employees || 0) < 5)
      .map((p) => {
        const assigned = p._count?.employees || 0;
        const deficit = Math.max(1, 5 - assigned);
        return {
          projectId: p.id,
          projectName: p.projectName,
          assignedCount: assigned,
          deficitCount: deficit,
          neededRole: "Site Laborers / Tradesmen",
          neededTrade: "GENERAL_LABORER",
          recommendedWorkers: categorized.available.slice(0, 3),
        };
      });

    const counts = {
      total: allEmployees.length,
      available: categorized.available.length,
      assigned: categorized.assigned.length,
      onLeave: categorized.onLeave.length,
      unavailable: categorized.unavailable.length,
      permanent: permanentCount,
      contract: contractCount,
      daily: dailyCount,
    };

    return {
      metrics: counts,
      counts,
      workers: categorized,
      categories: categorized,
      byProject,
      unassignedPool,
      unassignedWorkerCount,
      byEmploymentType: {
        permanent: permanentCount,
        contract: contractCount,
        daily: dailyCount,
      },
      byTrade,
      systemUsers: {
        users: systemUserCards,
        counts: systemUserCounts,
        byRole: systemUsersByRole,
        byProject: systemUsersByProject,
        unassignedStaff: unassignedStaffList,
        unassignedByRole: unassignedStaffByRole,
      },
      projectShortages,
      shortages: projectShortages,
      projects: activeProjects.map((p) => ({
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        location: p.location,
        employeeCount: p._count?.employees || 0,
        projectManager: p.projectManager,
        supervisor: p.supervisor,
        siteEngineer: p.siteEngineer,
      })),
    };
  },

  /**
   * Report an attendance issue or request supervisor review (strictly read-only for HR)
   */
  async reportAttendanceIssue({ attendanceId, workerId, projectId, date, issueType, description }, actorId) {
    if (!description || !description.trim()) {
      throw new Error("A description of the attendance issue is required");
    }

    let project = null;
    let worker = null;

    if (projectId) {
      project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { supervisor: true },
      });
    }

    if (workerId) {
      worker = await prisma.employee.findUnique({
        where: { id: workerId },
      });
    }

    const issueDetails = {
      attendanceId: attendanceId || null,
      workerId: workerId || null,
      workerName: worker?.fullName || "Site Worker",
      workerCode: worker?.employeeCode || "",
      projectId: projectId || null,
      projectName: project?.projectName || "Construction Site",
      date: date || new Date().toISOString().split("T")[0],
      issueType: issueType || "RECORD_DISCREPANCY",
      description: description.trim(),
      reportedAt: new Date().toISOString(),
    };

    // Log to Audit Log without modifying the actual attendance record
    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "REPORT_ATTENDANCE_ISSUE",
        entityType: "Attendance",
        entityId: attendanceId || workerId || projectId,
        details: issueDetails,
      },
    });

    // Send actionable notification to the site supervisor
    await notificationService.createNotification({
      recipientRole: "SUPERVISOR",
      title: "Attendance Review Requested by HR",
      message: `HR Manager reported a potential attendance issue on "${project?.projectName || "Site"}": ${description.trim()}. Please verify shift records.`,
      type: "WARNING",
      category: "ATTENDANCE",
      link: `/supervisor/attendance?projectId=${projectId || ""}&date=${date || ""}`,
    });

    return {
      success: true,
      message: "Attendance issue successfully flagged and routed to the site supervisor for review.",
      details: issueDetails,
    };
  },
};
