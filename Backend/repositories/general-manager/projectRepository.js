import prisma from "../../config/prisma.js";

const userSelectFields = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  employeeId: true,
  jobPosition: true,
  department: true,
  profilePhotoUrl: true,
};

const projectInclude = {
  projectManager: {
    select: userSelectFields,
  },
  supervisor: {
    select: userSelectFields,
  },
  siteEngineer: {
    select: userSelectFields,
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
  staffAssignments: {
    where: { status: "ACTIVE" },
    include: {
      user: {
        select: userSelectFields,
      },
    },
  },
};

const projectDetailedInclude = {
  projectManager: {
    select: userSelectFields,
  },
  supervisor: {
    select: userSelectFields,
  },
  siteEngineer: {
    select: userSelectFields,
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
  staffAssignments: {
    orderBy: { assignedAt: "desc" },
    include: {
      user: {
        select: userSelectFields,
      },
      assignedBy: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
      unassignedBy: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  },
};

export const projectRepository = {
  async findMany({ where = {}, skip = 0, take = 10, orderBy = { createdAt: "desc" } }) {
    return prisma.project.findMany({
      where,
      skip,
      take,
      orderBy,
      include: projectInclude,
    });
  },

  async count({ where = {} }) {
    return prisma.project.count({ where });
  },

  async findById(id) {
    return prisma.project.findUnique({
      where: { id },
      include: projectDetailedInclude,
    });
  },

  async findByCode(projectCode) {
    return prisma.project.findUnique({
      where: { projectCode },
    });
  },

  async create(data) {
    return prisma.project.create({
      data,
      include: {
        projectManager: {
          select: userSelectFields,
        },
        supervisor: {
          select: userSelectFields,
        },
        siteEngineer: {
          select: userSelectFields,
        },
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        staffAssignments: {
          include: {
            user: {
              select: userSelectFields,
            },
          },
        },
      },
    });
  },

  async update(id, data) {
    return prisma.project.update({
      where: { id },
      data,
      include: projectInclude,
    });
  },

  async archive(id) {
    return prisma.project.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  },

  async delete(id) {
    return prisma.project.delete({
      where: { id },
    });
  },

  async getMetrics() {
    const [grouped, unassigned] = await Promise.all([
      prisma.project.groupBy({
        by: ["status"],
        where: { archivedAt: null },
        _count: { id: true },
      }),
      prisma.project.count({ where: { projectManagerId: null, archivedAt: null } }),
    ]);

    const byStatus = {};
    let totalProjects = 0;
    for (const row of grouped) {
      byStatus[row.status] = row._count.id;
      totalProjects += row._count.id;
    }

    return {
      totalProjects,
      inProgress: byStatus.IN_PROGRESS || 0,
      completed: byStatus.COMPLETED || 0,
      unassigned,
      planned: byStatus.PLANNED || 0,
      onHold: byStatus.ON_HOLD || 0,
      cancelled: byStatus.CANCELLED || 0,
    };
  },
};

export default projectRepository;
