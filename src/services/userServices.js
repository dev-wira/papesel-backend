const { appError } = require("../utils/responses");
const { prisma } = require("../configs/db");
const {
  mail,
  passwordLinkEmail,
  verificationEmail,
} = require("../utils/emailOptions");
const { password } = require("../utils/random");
const { redis } = require("../configs/upstashRedis");
const jwt = require("jsonwebtoken");
const { hash, compare, randomSha256, sha256 } = require("../utils/hash");

const sign_up = async (name, email, password) => {
  const exists = await prisma.user.findFirst({
    where: { email, OR: [{ verified: true }, { role: "client" }] },
  });
  if (exists) throw new appError(400, "User already exists");

  const hashedPassword = await hash(password);

  await prisma.user.upsert({
    where: { email },
    update: { password: hashedPassword, name },
    create: { name, email, password: hashedPassword },
  });

  const { token, hashedToken } = randomSha256(32);
  const link = `${process.env.FRONTEND_BASE_URL}/user/${token}`;

  await Promise.all([
    redis.set(`verification-link:${hashedToken}`, email, { ex: 300 }),
    mail(email, "Papesel account verification", verificationEmail(name, link)),
    redis.set(`cooldown:${email}`, "1", { ex: 60 }),
  ]);

  return {
    message: "A link has been sent to your email to verify if it is you .",
  };
};

const verify = async (token) => {
  const email = await redis.getdel(`verification-link:${sha256(token)}`);
  if (!email) throw new appError(400, "link is expired or invalid");

  const user = await prisma.user.findUnique({ where: { email, role: "dev" } });
  if (!user) throw new appError(400, "Unexpected error. Please sign up again");

  await Promise.all([
    prisma.user.update({ where: { email }, data: { verified: true } }),
  ]);

  const jwtToken = jwt.sign(
    { _id: user.id, role: user.role },
    process.env.MY_JWT_SECRET,
    { expiresIn: "7d" },
  );

  return { message: "User verified", role: user.role, token: jwtToken };
};

const resend_verification_link = async (email) => {
  const user = await prisma.user.findUnique({ where: { email, role: "dev" } });
  if (!user) throw new appError(400, "Email not found. Please register first");

  const cooldown = await redis.get(`cooldown:${email}`);
  if (cooldown) throw new appError(400, "Please wait before requesting again");

  const { token, hashedToken } = randomSha256(32);
  const name = user.name;
  const link = `${process.env.FRONTEND_BASE_URL}/user/${token}`;
  await Promise.all([
    redis.set(`verification-link:${hashedToken}`, email, { ex: 300 }),
    mail(
      email,
      "Resent : Papesel account verification",
      verificationEmail(name, link),
    ),
    redis.set(`cooldown:${email}`, "1", { ex: 60 }),
  ]);

  return { message: "link has been resent to your email" };
};

const log_in = async (email, password) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new appError(400, "Email not found. Please register first");
  if (!user.verified)
    throw new appError(400, "Account not verified. Sign up required");

  const matched = await compare(password, user.password);
  if (!matched) throw new appError(400, "Invalid email or password");

  const token = jwt.sign(
    { _id: user.id, role: user.role },
    process.env.MY_JWT_SECRET,
    { expiresIn: "7d" },
  );

  return { message: "User logged in", role: user.role, token };
};

const create_client = async (name, email, developer) => {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new appError(400, "User with that email already exists");

  const hashedPassword = await hash(password(8));
  const inviteToken = randomSha256(32);
  const link = `${process.env.FRONTEND_BASE_URL}/update-password/${inviteToken.token}`;

  await Promise.all([
    prisma.user.create({
      data: {
        name,
        email,
        role: "client",
        password: hashedPassword,
        ownerDeveloper: developer,
      },
    }),
    mail(
      email,
      "You've been invited to Papesel",
      passwordLinkEmail({
        name,
        link,
        title: "Welcome to Papesel!",
        description:
          "You've been invited to collaborate on a project. Click the button below to create your password and activate your account.",
        buttonText: "Set Password",
      }),
    ),
    redis.set(`reset-password:${inviteToken.hashedToken}`, email, { ex: 600 }),
  ]);

  return { message: "Client created" };
};

const forget_password = async (email) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new appError(
      400,
      "user with the email not found . kindly register yourself .",
    );
  }
  if (!user.verified) {
    throw new appError(400, "email does not identified : signup to papesel .");
  }
  const statusOk = await redis.get(`rpl-cooldown:${email}`);
  if (statusOk) {
    throw new appError(400, "attempt failed : wait before cooldown .");
  }
  const resetToken = randomSha256(32);
  const link = `${process.env.FRONTEND_BASE_URL}/update-password/${resetToken.token}`;
  const name = user.name;
  await Promise.all([
    mail(
      email,
      "Reset your Papesel password",
      passwordLinkEmail({
        name,
        link,
        title: "Reset your password",
        description:
          "We received a request to reset your password. Click the button below to choose a new password.",
        buttonText: "Reset Password",
      }),
    ),
    redis.set(`reset-password:${resetToken.hashedToken}`, email, { ex: 600 }),
    redis.set(`rpl-cooldown:${email}`, "1", { ex: 60 }),
  ]);

  return { message: "Password reset email sent" };
};

const reset_password = async (token, password) => {
  const hashedToken = sha256(token);
  const email = await redis.getdel(`reset-password:${hashedToken}`);
  if (!email) throw new appError(400, "Invalid request: token expired");

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new appError(400, "email not found");

  const hashedPassword = await hash(password);
  const updateData = { password: hashedPassword };
  if (!user.verified) updateData.verified = true;

  const updatedUser = await prisma.user.update({
    where: { email },
    data: updateData,
  });

  return { message: "Password changed successfully", user: updatedUser.id };
};

const delete_client = async (client, developer) => {
  const exists = await prisma.user.findUnique({
    where: {
      id: client,
      role: "client",
      ownerDeveloper: developer,
    },
  });
  if (!exists) throw new appError(400, "No client found to delete");

  await prisma.user.delete({ where: { id: exists.id } });
  return { message: "Client deleted", data: { CLIENT_NAME: exists.name } };
};

const get_my_clients = async (developer) => {
  const clients = await prisma.user.findMany({
    where: {
      role: "client",
      ownerDeveloper: developer,
    },
    select: {
      id: true,
      name: true,
      email: true,
      verified: true,
    },
  });
  return { message: "Clients fetched successfully", clients };
};

module.exports = {
  sign_up,
  verify,
  create_client,
  log_in,
  resend_verification_link,
  forget_password,
  reset_password,
  delete_client,
  get_my_clients,
};
