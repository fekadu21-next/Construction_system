import prisma from "../config/prisma.js";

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

export const projectRepository = {
  async findMany({ where = {}, skip = 0, take = 10, orderBy = { createdAt: "desc" } }) {
    return prisma.project.findMany({
      where,
      skip,
      take,
      orderBy,
      include: {
        projectManager: {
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
      },
    });
  },

  async count({ where = {} }) {
    return prisma.project.count({ where });
  },

  async findById(id) {
    return prisma.project.findUnique({
      where: { id },
      include: {
        projectManager: {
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
      },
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
      include: {
        projectManager: {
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
      },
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
    const [
      totalProjects,
      inProgress,
      completed,
      unassigned,
      planned,
      onHold,
      cancelled,
    ] = await Promise.all([
      prisma.project.count({ where: { archivedAt: null } }),
      prisma.project.count({ where: { status: "IN_PROGRESS", archivedAt: null } }),
      prisma.project.count({ where: { status: "COMPLETED", archivedAt: null } }),
      prisma.project.count({ where: { projectManagerId: null, archivedAt: null } }),
      prisma.project.count({ where: { status: "PLANNED", archivedAt: null } }),
      prisma.project.count({ where: { status: "ON_HOLD", archivedAt: null } }),
      prisma.project.count({ where: { status: "CANCELLED", archivedAt: null } }),
    ]);

    return {
      totalProjects,
      inProgress,
      completed,
      unassigned,
      planned,
      onHold,
      cancelled,
    };
  },
};
