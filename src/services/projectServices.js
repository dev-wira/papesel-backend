const { prisma } = require("../configs/db");
const { appError } = require("../utils/responses");

const create_project = async (name, client, createdBy, description) => {
  const user = await prisma.user.findUnique({
    where: { id: client, role: "client" },
  });
  const exists = await prisma.project.findFirst({ where: { client } });
  if (!user) {
    throw new appError(400, "client  does not found  .");
  }
  if (!user.verified) {
    throw new appError(
      400,
      "you can only create project when the client accepts your invite . contact your client .",
    );
  }
  if (!user.ownerDeveloper || user.ownerDeveloper !== createdBy) {
    throw new appError(403, "the  client does not belong to you .");
  }
  if (exists) {
    throw new appError(
      400,
      "only one project creation is allowed during the beta version..",
    );
  }
  return await prisma.project.create({
    data: {
      name,
      client,
      description,
      createdBy,
    },
  });
};

const get_dev_projects = async (_id) => {
  return prisma.project.findMany({ where: { createdBy: _id } });
};
const get_client_projects = async (_id) => {
  return prisma.project.findMany({ where: { client: _id } });
};

const add_requirement = async (project, title, description, client) => {
  const exists = await prisma.project.findFirst({
    where: { id: project, client: client },
  });
  if (!exists) {
    throw new appError(
      400,
      "You do not have permission to access this project",
    );
  }
  return await prisma.requirement.create({
    data: {
      project,
      title,
      description,
    },
  });
};

const update_requirement = async (requirement, title, description, client) => {
  const requirement_info = await prisma.requirement.findUnique({
    where: { id: requirement },
  });
  if (!requirement_info) {
    throw new appError(404, `no requirement found with the specified id`);
  }

  const owns = await prisma.project.findFirst({
    where: {
      id: requirement_info.project,
      client: client,
    },
  });
  if (!owns) {
    throw new appError(
      403,
      "You do not have permission to update this requirement",
    );
  }

  if (requirement_info.status === "pending") {
    throw new appError(400, "requirement is pending for review, cannot update");
  }

  const latestVersion = await prisma.requirementVersion.findFirst({
    where: { requirement },
    orderBy: { version: "desc" },
  });
  await prisma.requirementVersion.create({
    data: {
      requirement,
      title: requirement_info.title,
      description: requirement_info.description,
      version: latestVersion ? latestVersion.version + 1 : 1,
      status: requirement_info.status,
      reviewNote: requirement_info.reviewNote,
    },
  });

  return await prisma.requirement.update({
    where: {
      id: requirement,
    },
    data: {
      title,
      description,
      status: "pending",
    },
  });
};
const get_requirements = async (project, userId) => {
  const project_info = await prisma.project.findUnique({
    where: { id: project },
  });
  if (!project_info) throw new appError(404, "project not found.");

  const isOwner =
    project_info.createdBy === userId || project_info.client === userId;
  if (!isOwner) {
    throw new appError(403, "the project  does not belong to you .");
  }

  return prisma.requirement.findMany({ where: { project } });
};

const get_requirement_versions = async (requirement, userId) => {
  const requirement_info = await prisma.requirement.findUnique({
    where: { id: requirement },
  });
  if (!requirement_info) throw new appError(404, "requirement not found .");

  const owns = await prisma.project.findFirst({
    where: {
      id: requirement_info.project,
      OR: [{ createdBy: userId }, { client: userId }],
    },
  });
  if (!owns) {
    throw new appError(403, " the project does not belongs to you .");
  }

  return prisma.requirementVersion.findMany({
    where: { requirement },
    orderBy: { version: "desc" },
  });
};

const review_requirement = async (requirement, status, dev, reviewNote) => {
  const requirement_info = await prisma.requirement.findUnique({
    where: { id: requirement },
  });
  if (!requirement_info) {
    throw new appError(404, "requirement not found");
  }

  const owns = await prisma.project.findFirst({
    where: {
      id: requirement_info.project,
      createdBy: dev,
    },
  });
  if (!owns) {
    throw new appError(403, "the project does not belongs to you .");
  }

  const reviewed_requirement = await prisma.requirement.update({
    where: {
      id: requirement,
    },
    data: {
      status,
      reviewNote,
    },
  });

  return {
    id: reviewed_requirement.id,
    title: reviewed_requirement.title,
  };
};

const get_pending_requirements = async (project, userId) => {
  if (project === "all") {
    return await prisma.requirement.findMany({
      where: { status: "pending", ofProject: { createdBy: userId } },
    });
  }

  const project_info = await prisma.project.findUnique({
    where: { id: project },
  });

  if (!project_info) {
    throw new appError(404, "no such project exists");
  }

  const isOwner =
    project_info.createdBy === userId || project_info.client === userId;

  if (!isOwner) {
    throw new appError(403, "you do not have access to this project");
  }

  return await prisma.requirement.findMany({
    where: {
      project,
      status: "pending",
    },
  });
};
const get_projects_by_client = async (client, ownerDeveloper) => {
  const user = await prisma.user.findFirst({
    where: { id: client, ownerDeveloper },
  });
  if (!user) {
    throw new appError(404, "No client found with this ID under your account.");
  }
  const projects = await prisma.project.findMany({
    where: { client: user.id },
  });
  return {
    message: "Projects fetched successfully.",
    status: 200,
    data: projects,
  };
};
module.exports = {
  create_project,
  add_requirement,
  update_requirement,
  get_requirements,
  get_requirement_versions,
  review_requirement,
  get_pending_requirements,
  get_dev_projects,
  get_client_projects,
  get_projects_by_client,
};
