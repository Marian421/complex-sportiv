const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const config = require("../config");
const { UNIQUE_VIOLATION } = require("../utils/pgErrors");
const AppError = require("../errors");
const users = require("../repositories/users");
const passwordResets = require("../repositories/passwordResets");
const generateResetCode = require("../utils/generateResetCode");
const sendResetEmail = require("../emails/sendResetEmail");

const HASH_ROUNDS = config.isTest ? 4 : 10;
// Compared against when the email is unknown, so both cases take equally long.
const DUMMY_HASH = bcrypt.hashSync("no such user", HASH_ROUNDS);

const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");

exports.register = async ({ name, email, password }) => {
  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
  try {
    return await users.create(name, email, passwordHash);
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) {
      throw new AppError(409, "user already registered");
    }
    throw err;
  }
};

exports.login = async ({ email, password }) => {
  const user = await users.findByEmail(email);
  const matches = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  // One message for both cases: otherwise anyone can test which emails exist.
  if (!user || !matches) throw new AppError(401, "Wrong email or password");

  return jwt.sign(
    { userId: user.id, role: user.role, email },
    config.jwtSecret,
    {
      expiresIn: "2h",
    },
  );
};

exports.requestReset = async (email) => {
  const user = await users.findByEmail(email);
  if (!user) return; // the caller answers the same either way

  const code = generateResetCode();
  // Only a hash is stored: a leaked database must not contain working links.
  await passwordResets.create(user.id, sha256(code));
  await sendResetEmail(
    email,
    `${config.clientUrl}/reset/new-password?code=${code}`,
  );
};

exports.checkResetCode = async (code) => {
  if (!(await passwordResets.isUsable(sha256(code)))) {
    throw new AppError(404, "Invalid or expired reset code.");
  }
};

exports.resetPassword = async ({ code, newPassword }) => {
  const userId = await passwordResets.consume(sha256(code));
  if (!userId) throw new AppError(404, "Invalid or expired reset code.");
  await users.setPassword(userId, await bcrypt.hash(newPassword, HASH_ROUNDS));
};

exports.getProfile = async (userId) => {
  const profile = await users.findProfile(userId);
  if (!profile) throw new AppError(404, "User not found");
  return profile;
};

exports.deleteAccount = async (userId) => {
  if (!(await users.remove(userId))) throw new AppError(404, "User not found");
};
