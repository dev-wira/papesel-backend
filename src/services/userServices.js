const { appError } = require("../utils/responses");
const User = require("../models/user");
const { mail, otpEmail, passwordLinkEmail } = require("../utils/emailOptions");
const { generateOTP, verifyOTP, password } = require("../utils/random");
const { redis } = require("../configs/upstashRedis");
const jwt = require("jsonwebtoken");
const { hash, compare } = require("../utils/hash");

const sign_up = async (name, email, password) => {
  const exists = await User.exists({ email, verified: true });
  if (exists) throw new appError(400, "User already exists");

  const hashedPassword = await hash(password);
  const { otp, hashedOTP } = generateOTP();

  await User.findOneAndUpdate(
    { email },
    { email, password: hashedPassword, name },
    { upsert: true },
  );

  const cooldown = await redis.get(`cooldown:${email}`);
  if (cooldown) throw new appError(400, "Please wait before requesting again");

  await Promise.all([
    redis.set(`otp:${email}`, hashedOTP, { ex: 300 }),
    mail(email, "Your Papesel OTP", otpEmail(name, otp)),
    redis.set(`cooldown:${email}`, "1", { ex: 60 }),
  ]);

  return { message: "An OTP has been sent to your email." };
};

const verify_otp = async (email, otp) => {
  const [data, user] = await Promise.all([
    redis.get(`otp:${email}`),
    User.findOne({ email }),
  ]);

  if (!user) throw new appError(400, "Unexpected error. Please sign up again");
  if (!data) throw new appError(400, "OTP expired or invalid");

  const matched = verifyOTP(otp, data);
  if (!matched) throw new appError(400, "Invalid OTP");

  await Promise.all([
    redis.del(`otp:${email}`),
    User.findOneAndUpdate({ email }, { verified: true }),
  ]);

  const token = jwt.sign(
    { _id: user._id, role: user.role },
    process.env.MY_JWT_SECRET,
    { expiresIn: "7d" },
  );

  return { message: "User verified", role: user.role, token };
};

const resend_otp = async (email) => {
  const user = await User.findOne({ email });
  if (!user) throw new appError(400, "Email not found. Please register first");

  const cooldown = await redis.get(`cooldown:${email}`);
  if (cooldown) throw new appError(400, "Please wait before requesting again");

  const { otp, hashedOTP } = generateOTP();
  const name = user.name;
  await Promise.all([
    redis.set(`otp:${email}`, hashedOTP, { ex: 300 }),
    mail(email, "Your Papesel OTP", otpEmail(name, otp)),
    redis.set(`cooldown:${email}`, "1", { ex: 60 }),
  ]);

  return { message: "OTP has been resent to your email" };
};

const log_in = async (email, password) => {
  const user = await User.findOne({ email });
  if (!user) throw new appError(400, "Email not found. Please register first");
  if (!user.verified)
    throw new appError(400, "Account not verified. Sign up required");

  const matched = await compare(password, user.password);
  if (!matched) throw new appError(400, "Invalid email or password");

  const token = jwt.sign(
    { _id: user._id, role: user.role },
    process.env.MY_JWT_SECRET,
    { expiresIn: "7d" },
  );

  return { message: "User logged in", role: user.role, token };
};

const create_client = async (name, email, developer) => {
  const exists = await User.exists({ email });
  if (exists) throw new appError(400, "User with that email already exists");

  const hashedPassword = await hash(password(8));
  const inviteToken = jwt.sign({ email }, process.env.MY_JWT_SECRET, {
    expiresIn: "10m",
  });
  const link = `${process.env.FRONTEND_BASE_URL}update-password/${inviteToken}`;

  await Promise.all([
    User.create({
      name,
      email,
      role: "client",
      password: hashedPassword,
      ownerDeveloper: developer,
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
    redis.set(`tpt:${email}`, "1", { ex: 600 }),
  ]);

  return { message: "Client created" };
};

const forget_password = async (email) => {
  const user = await User.findOne({ email });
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
  const resetToken = jwt.sign({ email }, process.env.MY_JWT_SECRET, {
    expiresIn: "1h",
  });
  const link = `${process.env.FRONTEND_BASE_URL}update-password/${resetToken}`;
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
    redis.set(`tpt:${email}`, "1", { ex: 600 }),
    redis.set(`rpl-cooldown:${email}`, "1", { ex: 60 }),
  ]);

  return { message: "Password reset email sent" };
};

const reset_password = async (token, password) => {
  const data = jwt.verify(token, process.env.MY_JWT_SECRET);
  const statusOK = await redis.get(`tpt:${data.email}`);
  if (!statusOK) throw new appError(400, "Invalid request: token expired");

  const user = await User.findOne({ email: data.email });
  if (!user) throw new appError(400, "Invalid email credentials");

  const hashedPassword = await hash(password);
  const updateData = { password: hashedPassword };
  if (!user.verified) updateData.verified = true;

  const updatedUser = await User.findByIdAndUpdate(user._id, updateData, {
    new: true,
  });
  await redis.del(`tpt:${data.email}`);

  return { message: "Password changed successfully", user: updatedUser._id };
};

const delete_client = async (client, developer) => {
  const exists = await User.findOne({
    _id: client,
    role: "client",
    ownerDeveloper: developer,
  });
  if (!exists) throw new appError(400, "No client found to delete");

  await User.findByIdAndDelete(exists._id);
  return { message: "Client deleted", data: { CLIENT_NAME: exists.name } };
};

const get_my_clients = async (developer) => {
  const clients = await User.find(
    { role: "client", ownerDeveloper: developer },
    { name: 1, email: 1, verified: 1 },
  );
  return { message: "Clients fetched successfully", clients };
};

module.exports = {
  sign_up,
  verify_otp,
  create_client,
  log_in,
  resend_otp,
  forget_password,
  reset_password,
  delete_client,
  get_my_clients,
};
