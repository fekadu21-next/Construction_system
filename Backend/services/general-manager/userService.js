import { hashPassword, normalizeEmail } from "../../utils/auth.js";
import prisma from "../../config/prisma.js";
import { clearAuthCache } from "../../middlewares/authMiddleware.js";
import { WORKER_TRADE } from "../../constants/hrConstants.js";

const USER_PROJECT_SELECT = {
  id: true,
  projectName: true,
  projectCode: true,
  status: true,
  location: true,
  startDate: true,
  endDate: true,
  budget: true,
};

async function enrichUsersWithProjectsAndSalary(users) {
  if (!users.length) return [];

  const emails = users.map((u) => u.email?.toLowerCase()).filter(Boolean);
  const empCodes = users.map((u) => u.employeeId).filter(Boolean);

  const orClauses = [];
  if (emails.length) orClauses.push({ email: { in: emails, mode: "insensitive" } });
  if (empCodes.length) orClauses.push({ employeeCode: { in: empCodes, mode: "insensitive" } });

  const employees = orClauses.length
    ? await prisma.employee.findMany({
        where: { OR: orClauses },
        select: {
          id: true,
          employeeCode: true,
          email: true,
          trade: true,
          employmentType: true,
          dailyRate: true,
          monthlySalary: true,
          currency: true,
          hireDate: true,
          status: true,
          assignedProject: { select: USER_PROJECT_SELECT },
          labor_payment_items: {
            select: { netAmount: true, createdAt: true },
            orderBy: { createdAt: "desc" },
            take: 12,
          },
        },
      })
    : [];

  const empByEmail = new Map();
  const empByCode = new Map();
  employees.forEach((emp) => {
    if (emp.email) empByEmail.set(emp.email.toLowerCase(), emp);
    if (emp.employeeCode) empByCode.set(emp.employeeCode.toUpperCase(), emp);
  });

  return users.map((u) => {
    const matchedEmp =
      (u.email && empByEmail.get(u.email.toLowerCase())) ||
      (u.employeeId && empByCode.get(u.employeeId.toUpperCase())) ||
      null;

    const projectMap = new Map();
    const addProject = (proj, assignmentRole) => {
      if (!proj?.id) return;
      if (!projectMap.has(proj.id)) {
        projectMap.set(proj.id, {
          id: proj.id,
          projectName: proj.projectName,
          projectCode: proj.projectCode,
          status: proj.status,
          location: proj.location || null,
          startDate: proj.startDate || null,
          endDate: proj.endDate || null,
          budget: proj.budget !== undefined && proj.budget !== null ? Number(proj.budget) : null,
          assignmentRole,
        });
      }
    };

    (u.managedProjects || []).forEach((p) => addProject(p, "Project Manager"));
    (u.supervisedProjects || []).forEach((p) => addProject(p, "Supervisor"));
    (u.siteEngineerProjects || []).forEach((p) => addProject(p, "Site Engineer"));
    (u.staffAssignments || []).forEach((sa) => addProject(sa.project, sa.role || "Assigned Staff"));
    if (matchedEmp?.assignedProject) addProject(matchedEmp.assignedProject, u.role?.name || "Assigned");

    const paymentItems = matchedEmp?.labor_payment_items || [];
    const totalPaidToDate = paymentItems.reduce((s, item) => s + Number(item.netAmount || 0), 0);

    return {
      ...u,
      assignedProjects: Array.from(projectMap.values()),
      salary: {
        monthlySalary: matchedEmp?.monthlySalary !== null && matchedEmp?.monthlySalary !== undefined ? Number(matchedEmp.monthlySalary) : null,
        dailyRate: matchedEmp?.dailyRate !== null && matchedEmp?.dailyRate !== undefined ? Number(matchedEmp.dailyRate) : null,
        currency: matchedEmp?.currency || "ETB",
        employmentType: matchedEmp?.employmentType || "PERMANENT",
        hireDate: matchedEmp?.hireDate || null,
        trade: matchedEmp?.trade || null,
        employeeCode: matchedEmp?.employeeCode || u.employeeId || null,
        totalPaidToDate: Math.round(totalPaidToDate * 100) / 100,
        lastPaidAt: paymentItems[0]?.createdAt || null,
      },
    };
  });
}

export const userService = {
  /**
   * List users with search, role/status/project filters, pagination, and sorting
   */
  async getUsers({
    page = 1,
    limit = 10,
    search = "",
    role = "",
    isActive = "",
    projectId = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 10));
    const skip = (pageNum - 1) * limitNum;
    const andConditions = [];

    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { employeeId: { contains: q, mode: "insensitive" } },
          { jobPosition: { contains: q, mode: "insensitive" } },
          { department: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    if (role && role.trim()) {
      andConditions.push({
        role: {
          OR: [{ name: role.trim() }, { id: role.trim() }],
        },
      });
    }

    if (projectId && projectId.trim()) {
      const pid = projectId.trim();
      andConditions.push({
        OR: [
          { managedProjects: { some: { id: pid } } },
          { supervisedProjects: { some: { id: pid } } },
          { siteEngineerProjects: { some: { id: pid } } },
          { staffAssignments: { some: { projectId: pid, status: "ACTIVE" } } },
        ],
      });
    }

    if (isActive !== "" && isActive !== undefined && isActive !== null) {
      if (isActive === "true" || isActive === true) {
        andConditions.push({ isActive: true });
      } else if (isActive === "false" || isActive === false) {
        andConditions.push({ isActive: false });
      }
    }

    const where = andConditions.length ? { AND: andConditions } : {};

    // Supported sort columns
    const allowedSortColumns = ["fullName", "email", "createdAt", "updatedAt", "isActive"];
    const sortField = allowedSortColumns.includes(sortBy) ? sortBy : "createdAt";
    const sortDirection = sortOrder?.toLowerCase() === "asc" ? "asc" : "desc";

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortDirection },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          employeeId: true,
          jobPosition: true,
          department: true,
          address: true,
          role: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          isActive: true,
          emailVerifiedAt: true,
          mustChangePassword: true,
          profilePhotoUrl: true,
          createdAt: true,
          updatedAt: true,
          createdBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          managedProjects: {
            where: { archivedAt: null },
            select: USER_PROJECT_SELECT,
          },
          supervisedProjects: {
            where: { archivedAt: null },
            select: USER_PROJECT_SELECT,
          },
          siteEngineerProjects: {
            where: { archivedAt: null },
            select: USER_PROJECT_SELECT,
          },
          staffAssignments: {
            where: { status: "ACTIVE" },
            select: {
              role: true,
              project: { select: USER_PROJECT_SELECT },
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const enrichedUsers = await enrichUsersWithProjectsAndSalary(users);

    return {
      users: enrichedUsers,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Return dynamic summary statistics for the User Management dashboard
   */
  async getUserSummary() {
    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({ where: { isActive: true } });
    const inactiveUsers = Math.max(0, totalUsers - activeUsers);

    const [roleBreakdown, roles, allUsers] = await Promise.all([
      prisma.user.groupBy({
        by: ["roleId"],
        _count: { id: true },
      }),
      prisma.role.findMany({
        select: { id: true, name: true, description: true },
        orderBy: { name: "asc" },
      }),
      prisma.user.findMany({
        select: {
          id: true,
          email: true,
          employeeId: true,
          managedProjects: { where: { archivedAt: null }, select: { id: true } },
          supervisedProjects: { where: { archivedAt: null }, select: { id: true } },
          siteEngineerProjects: { where: { archivedAt: null }, select: { id: true } },
          staffAssignments: { where: { status: "ACTIVE" }, select: { projectId: true } },
        },
      }),
    ]);

    const enriched = await enrichUsersWithProjectsAndSalary(allUsers);
    const totalMonthlyPayroll = Math.round(
      enriched.reduce((sum, u) => sum + Number(u.salary?.monthlySalary || 0), 0) * 100
    ) / 100;
    const assignedUsersCount = enriched.filter((u) => (u.assignedProjects || []).length > 0).length;

    const rolesCount = roles.length;

    const breakdown = roles.map((r) => {
      const found = roleBreakdown.find((b) => b.roleId === r.id);
      return {
        roleId: r.id,
        roleName: r.name,
        roleDescription: r.description,
        count: found ? found._count.id : 0,
      };
    });

    return {
      totalUsers,
      activeUsers,
      inactiveUsers,
      assignedUsersCount,
      totalMonthlyPayroll,
      rolesCount: rolesCount || 7,
      breakdown,
    };
  },

  /**
   * Return all system roles
   */
  async getRoles() {
    return prisma.role.findMany({
      select: {
        id: true,
        name: true,
        description: true,
      },
      orderBy: { name: "asc" },
    });
  },

  /**
   * Retrieve a user's details including project references
   */
  async getUserById(id) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        employeeId: true,
        jobPosition: true,
        department: true,
        address: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        isActive: true,
        emailVerifiedAt: true,
        mustChangePassword: true,
        profilePhotoUrl: true,
        createdAt: true,
        updatedAt: true,
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        managedProjects: {
          where: { archivedAt: null },
          select: USER_PROJECT_SELECT,
          orderBy: { createdAt: "desc" },
        },
        supervisedProjects: {
          where: { archivedAt: null },
          select: USER_PROJECT_SELECT,
          orderBy: { createdAt: "desc" },
        },
        siteEngineerProjects: {
          where: { archivedAt: null },
          select: USER_PROJECT_SELECT,
          orderBy: { createdAt: "desc" },
        },
        staffAssignments: {
          where: { status: "ACTIVE" },
          select: {
            role: true,
            project: { select: USER_PROJECT_SELECT },
          },
        },
        createdProjects: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            status: true,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const [enriched] = await enrichUsersWithProjectsAndSalary([user]);
    return enriched;
  },

  /**
   * Create a new user account with role assignment
   */
  async createUser(data, actorId) {
    const normalizedEmail = normalizeEmail(data.email);

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new Error("Email already exists");
    }

    // Resolve role by id or role name (with SUPERVISER alias support)
    let role = null;
    const resolvedRoleId = data.roleId === "SUPERVISER" ? "SUPERVISOR" : data.roleId;
    const resolvedRoleName = data.role === "SUPERVISER" ? "SUPERVISOR" : data.role;
    if (resolvedRoleId) {
      role = await prisma.role.findFirst({
        where: {
          OR: [{ id: resolvedRoleId }, { name: resolvedRoleId }],
        },
      });
    } else if (resolvedRoleName) {
      role = await prisma.role.findUnique({
        where: { name: resolvedRoleName },
      });
    }

    if (!role) {
      throw new Error("Invalid system role selected");
    }

    // Handle Employee ID (Custom or Auto-generated unique EMP-XXXX)
    let assignedEmployeeId = data.employeeId && data.employeeId.trim() ? data.employeeId.trim().toUpperCase() : null;
    if (assignedEmployeeId) {
      const existingWithEmpId = await prisma.user.findFirst({
        where: { employeeId: { equals: assignedEmployeeId, mode: "insensitive" } },
      });
      if (existingWithEmpId) {
        throw new Error(`Employee ID "${assignedEmployeeId}" already exists. Please assign a unique Employee ID.`);
      }
    } else {
      // Auto-generate next EMP-XXXX
      const allUsers = await prisma.user.findMany({ select: { employeeId: true } });
      const allEmployees = await prisma.employee.findMany({ select: { employeeCode: true } });
      let maxNum = 0;
      allUsers.forEach((u) => {
        const m = u.employeeId?.match(/^EMP-(\d+)$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      });
      allEmployees.forEach((e) => {
        const m = e.employeeCode?.match(/^EMP-(\d+)$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      });
      assignedEmployeeId = `EMP-${String(maxNum + 1).padStart(4, "0")}`;
    }

    // Role-based default position & department
    let defaultJobPosition = "Staff Specialist";
    let defaultDepartment = "General Operations";
    if (role.name === "PROJECT_MANAGER") {
      defaultJobPosition = "Senior Project Manager";
      defaultDepartment = "Project Management Office";
    } else if (role.name === "SITE_ENGINEER") {
      defaultJobPosition = "Site Operations Engineer";
      defaultDepartment = "Field Engineering & Supervision";
    } else if (role.name === "GENERAL_MANAGER") {
      defaultJobPosition = "General Manager";
      defaultDepartment = "Executive Management";
    }

    // Password handling (GM creates temp password; employee must update upon login)
    const initialPassword = data.password && data.password.trim() ? data.password.trim() : "Welcome@123456";
    const passwordHash = await hashPassword(initialPassword);
    const mustChangePassword = data.mustChangePassword !== undefined ? Boolean(data.mustChangePassword) : true;

    const user = await prisma.user.create({
      data: {
        fullName: data.fullName.trim(),
        email: normalizedEmail,
        phone: data.phone && data.phone.trim() ? data.phone.trim() : null,
        employeeId: assignedEmployeeId,
        jobPosition: data.jobPosition && data.jobPosition.trim() ? data.jobPosition.trim() : defaultJobPosition,
        department: data.department && data.department.trim() ? data.department.trim() : defaultDepartment,
        address: data.address && data.address.trim() ? data.address.trim() : null,
        passwordHash,
        roleId: role.id,
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
        mustChangePassword,
        emailVerifiedAt: new Date(), // Auto-verified on admin creation
        createdById: actorId,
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
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        isActive: true,
        mustChangePassword: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });

    // Record in Audit Log
    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "USER_CREATED",
        entityType: "User",
        entityId: user.id,
        details: {
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role.name,
          isActive: user.isActive,
        },
      },
    });

    // Auto-sync into employee table since all company users are employees
    try {
      const normalizedUserEmail = user.email.toLowerCase().trim();
      const existingEmployee = await prisma.employee.findFirst({
        where: { email: { equals: normalizedUserEmail, mode: "insensitive" } },
      });

      if (!existingEmployee) {
        const employees = await prisma.employee.findMany({ select: { employeeCode: true } });
        let maxNum = 0;
        employees.forEach((emp) => {
          const match = emp.employeeCode?.match(/^EMP-(\d+)$/);
          if (match) {
            const n = parseInt(match[1], 10);
            if (n > maxNum) maxNum = n;
          }
        });
        const employeeCode = `EMP-${String(maxNum + 1).padStart(4, "0")}`;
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
            hireDate: new Date(),
            workTeam: ["SUPERVISOR", "SUPERVISER", "SITE_ENGINEER"].includes(userRole) ? "Site Management" : "Executive & Staff",
            assignedProjectId: data.assignedProjectId || null,
            currency: "ETB",
          },
        });

        if (data.assignedProjectId) {
          try {
            await prisma.projectAssignment.create({
              data: {
                employeeId: newEmp.id,
                projectId: data.assignedProjectId,
                jobRole: trade,
                workTeam: ["SUPERVISOR", "SUPERVISER", "SITE_ENGINEER"].includes(userRole) ? "Site Management" : "Executive & Staff",
                startDate: new Date(),
                status: "ACTIVE",
                notes: "Assigned during user onboarding",
                assignedById: actorId,
              },
            });

            if (["SUPERVISOR", "SUPERVISER"].includes(userRole)) {
              await prisma.project.update({
                where: { id: data.assignedProjectId },
                data: { supervisorId: user.id },
              });
            } else if (userRole === "PROJECT_MANAGER") {
              await prisma.project.update({
                where: { id: data.assignedProjectId },
                data: { projectManagerId: user.id },
              });
            } else if (userRole === "SITE_ENGINEER") {
              await prisma.project.update({
                where: { id: data.assignedProjectId },
                data: { siteEngineerId: user.id },
              });
            }
          } catch (assignLogErr) {
            console.warn("Assignment creation warning:", assignLogErr.message);
          }
        }
      } else if (data.assignedProjectId && !existingEmployee.assignedProjectId) {
        await prisma.employee.update({
          where: { id: existingEmployee.id },
          data: { assignedProjectId: data.assignedProjectId },
        });
      }
      /*
          data: {
            employeeCode,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone?.trim() || "+251900000000",
            trade,
            employmentType: "FULL_TIME",
            status: user.isActive ? "ACTIVE" : "INACTIVE",
            hireDate: new Date(),
            workTeam: "Executive & Staff",
            currency: "ETB",
          },
        });
      }
      */
    } catch (empSyncErr) {
      console.warn("Auto-syncing new user to employee table warning:", empSyncErr.message);
    }

    return user;
  },

  /**
   * Update an existing user's details and role
   */
  async updateUser(id, data, actorId) {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const updateData = {};
    const auditChanges = {};

    if (data.fullName !== undefined && data.fullName.trim()) {
      updateData.fullName = data.fullName.trim();
      auditChanges.fullName = { from: user.fullName, to: updateData.fullName };
    }

    if (data.email !== undefined && data.email.trim()) {
      const normalizedEmail = normalizeEmail(data.email);
      if (normalizedEmail !== user.email) {
        const existingUser = await prisma.user.findUnique({
          where: { email: normalizedEmail },
        });
        if (existingUser && existingUser.id !== id) {
          throw new Error("Email already exists");
        }
        updateData.email = normalizedEmail;
        auditChanges.email = { from: user.email, to: normalizedEmail };
      }
    }

    if (data.phone !== undefined) {
      updateData.phone = data.phone && data.phone.trim() ? data.phone.trim() : null;
      auditChanges.phone = { from: user.phone, to: updateData.phone };
    }

    // Role update safeguard: Cannot demote the last active General Manager
    if (data.roleId || data.role) {
      const rawIdentifier = data.roleId || data.role;
      const targetRoleIdentifier = rawIdentifier === "SUPERVISER" ? "SUPERVISOR" : rawIdentifier;
      const targetRole = await prisma.role.findFirst({
        where: {
          OR: [{ id: targetRoleIdentifier }, { name: targetRoleIdentifier }],
        },
      });

      if (!targetRole) {
        throw new Error("Invalid system role selected");
      }

      if (user.role.name === "GENERAL_MANAGER" && targetRole.name !== "GENERAL_MANAGER") {
        const activeGeneralManagers = await prisma.user.count({
          where: {
            role: { name: "GENERAL_MANAGER" },
            isActive: true,
            id: { not: id },
          },
        });

        if (activeGeneralManagers === 0) {
          throw new Error("Cannot change role of the last active General Manager");
        }
      }

      if (targetRole.id !== user.roleId) {
        updateData.roleId = targetRole.id;
        auditChanges.role = { from: user.role.name, to: targetRole.name };

        // Revoke active sessions so subsequent requests require re-authenticating / refreshed tokens
        await prisma.refreshSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }

    // Active status change safeguard: Cannot deactivate last active General Manager
    if (data.isActive !== undefined) {
      const newStatus = Boolean(data.isActive);
      if (!newStatus && user.isActive && user.role.name === "GENERAL_MANAGER") {
        const activeGeneralManagers = await prisma.user.count({
          where: {
            role: { name: "GENERAL_MANAGER" },
            isActive: true,
            id: { not: id },
          },
        });

        if (activeGeneralManagers === 0) {
          throw new Error("Cannot deactivate the last active General Manager");
        }
      }

      if (newStatus !== user.isActive) {
        updateData.isActive = newStatus;
        auditChanges.isActive = { from: user.isActive, to: newStatus };

        if (!newStatus) {
          // Invalidate active refresh sessions
          await prisma.refreshSession.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          clearAuthCache(id);
        }
      }
    }

    if (data.password && data.password.trim()) {
      updateData.passwordHash = await hashPassword(data.password.trim());
      auditChanges.password = "Changed";
      // Revoke sessions on password reset
      await prisma.refreshSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        isActive: true,
        emailVerifiedAt: true,
        mustChangePassword: true,
        profilePhotoUrl: true,
        updatedAt: true,
      },
    });

    if (Object.keys(auditChanges).length > 0) {
      await prisma.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: id,
          details: {
            changes: auditChanges,
          },
        },
      });
    }

    // Sync updated info with employee record if user is registered in workforce
    try {
      if (user.email && (updateData.fullName || updateData.phone || updateData.isActive !== undefined)) {
        await prisma.employee.updateMany({
          where: { email: { equals: user.email, mode: "insensitive" } },
          data: {
            ...(updateData.fullName ? { fullName: updateData.fullName } : {}),
            ...(updateData.phone ? { phone: updateData.phone } : {}),
            ...(updateData.isActive !== undefined ? { status: updateData.isActive ? "ACTIVE" : "INACTIVE" } : {}),
          },
        });
      }
    } catch (syncErr) {
      console.warn("User update employee sync warning:", syncErr.message);
    }

    return updatedUser;
  },

  /**
   * Activate or deactivate a user account with session invalidation
   */
  async updateUserStatus(id, isActive, actorId) {
    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        role: true,
        managedProjects: {
          where: {
            status: { notIn: ["COMPLETED", "CANCELLED"] },
          },
          select: { id: true, projectName: true },
        },
      },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const boolStatus = Boolean(isActive);

    // Prevent deactivating the last active General Manager
    if (!boolStatus && user.role.name === "GENERAL_MANAGER") {
      const activeGeneralManagers = await prisma.user.count({
        where: {
          role: { name: "GENERAL_MANAGER" },
          isActive: true,
          id: { not: id },
        },
      });

      if (activeGeneralManagers === 0) {
        throw new Error("Cannot deactivate the last active General Manager");
      }
    }

    // Invalidate sessions if deactivating
    if (!boolStatus) {
      await prisma.refreshSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      clearAuthCache(id);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: { isActive: boolStatus },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: boolStatus ? "USER_ACTIVATED" : "USER_DEACTIVATED",
        entityType: "User",
        entityId: id,
        details: {
          fullName: user.fullName,
          email: user.email,
          previousStatus: user.isActive,
          newStatus: boolStatus,
        },
      },
    });

    // Provide warning if user is PM of active projects
    const activeProjectCount = user.managedProjects?.length || 0;
    const warning =
      !boolStatus && activeProjectCount > 0
        ? `This user is currently assigned as Project Manager to ${activeProjectCount} active project(s). Please reassign them in the Projects module.`
        : null;

    return {
      user: updatedUser,
      warning,
      activeProjectsAffected: activeProjectCount,
    };
  },

  /**
   * Permanently delete a user if retention rules permit
   */
  async deleteUser(id, actorId) {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!user) {
      throw new Error("User not found");
    }

    // Prevent deleting the last active General Manager
    if (user.role.name === "GENERAL_MANAGER" && user.isActive) {
      const activeGeneralManagers = await prisma.user.count({
        where: {
          role: { name: "GENERAL_MANAGER" },
          isActive: true,
          id: { not: id },
        },
      });

      if (activeGeneralManagers === 0) {
        throw new Error("Cannot delete the last active General Manager");
      }
    }

    // Check for foreign key references in projects
    const projectCount = await prisma.project.count({
      where: {
        OR: [{ projectManagerId: id }, { createdById: id }],
      },
    });

    if (projectCount > 0) {
      throw new Error("Cannot delete user with associated projects. Deactivate the account instead.");
    }

    // Check if created other users
    const createdUsersCount = await prisma.user.count({
      where: { createdById: id },
    });

    if (createdUsersCount > 0) {
      // Disconnect creator reference instead of breaking foreign keys
      await prisma.user.updateMany({
        where: { createdById: id },
        data: { createdById: actorId },
      });
    }

    // Log deletion before removing record
    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "USER_DELETED",
        entityType: "User",
        entityId: id,
        details: {
          fullName: user.fullName,
          email: user.email,
          role: user.role.name,
        },
      },
    });

    // Cleanup sessions & tokens
    await prisma.refreshSession.deleteMany({ where: { userId: id } });
    await prisma.passwordResetToken.deleteMany({ where: { userId: id } });

    await prisma.user.delete({
      where: { id },
    });

    return { success: true };
  },

  /**
   * Return active eligible Project Managers for project assignments
   */
  async getProjectManagers() {
    const projectManagers = await prisma.user.findMany({
      where: {
        role: { name: "PROJECT_MANAGER" },
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        employeeId: true,
        jobPosition: true,
        department: true,
        profilePhotoUrl: true,
        role: {
          select: {
            name: true,
            description: true,
          },
        },
        staffAssignments: {
          where: { status: "ACTIVE" },
          select: { id: true, projectId: true },
        },
      },
      orderBy: { fullName: "asc" },
    });

    return projectManagers.map((pm) => ({
      ...pm,
      assignedProjectsCount: pm.staffAssignments?.length || 0,
    }));
  },

  async getSupervisors() {
    return prisma.user.findMany({
      where: {
        role: { name: { in: ["SUPERVISOR", "SUPERVISER"] } },
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        employeeId: true,
        jobPosition: true,
        department: true,
        profilePhotoUrl: true,
        role: {
          select: {
            name: true,
            description: true,
          },
        },
      },
      orderBy: { fullName: "asc" },
    });
  },

  async getSiteEngineers() {
    const siteEngineers = await prisma.user.findMany({
      where: {
        role: { name: "SITE_ENGINEER" },
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        employeeId: true,
        jobPosition: true,
        department: true,
        profilePhotoUrl: true,
        role: {
          select: {
            name: true,
            description: true,
          },
        },
        staffAssignments: {
          where: { status: "ACTIVE" },
          select: { id: true, projectId: true },
        },
      },
      orderBy: { fullName: "asc" },
    });

    return siteEngineers.map((se) => ({
      ...se,
      assignedProjectsCount: se.staffAssignments?.length || 0,
    }));
  },
};

export default userService;
