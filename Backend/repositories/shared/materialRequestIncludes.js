const project = { id: true, projectName: true, projectCode: true };
const user = { id: true, fullName: true };
const userWithEmail = { id: true, fullName: true, email: true };

export const materialRequestInclude = {
  pmList: {
    project: { select: project },
    requestedBy: { select: { ...userWithEmail, phone: true } },
    reviewedBy: { select: userWithEmail },
    items: true,
  },
  pmDetail: {
    project: { select: { ...project, projectManagerId: true } },
    requestedBy: { select: { ...userWithEmail, phone: true } },
    reviewedBy: { select: userWithEmail },
    items: true,
  },
  seList: {
    project: { select: { ...project, projectManager: { select: user } } },
    reviewedBy: { select: user },
    items: true,
  },
  seDetail: {
    project: {
      select: { ...project, projectManagerId: true, projectManager: { select: userWithEmail } },
    },
    requestedBy: { select: userWithEmail },
    reviewedBy: { select: user },
    items: true,
  },
  // Returned after any write
  result: {
    project: { select: project },
    requestedBy: { select: userWithEmail },
    reviewedBy: { select: user },
    items: true,
  },
};