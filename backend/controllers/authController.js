const config = require("../config");
const sessionService = require("../services/sessionService");
const authService = require("../services/authService");

exports.register = async (req, res) => {
  res.status(201).json(await authService.register(req.valid));
};

exports.login = async (req, res) => {
  const token = await authService.login(req.valid);
  res.cookie("token", token, {
    ...config.cookie,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ message: "logged in successfully" });
};

exports.reset = async (req, res) => {
  await authService.requestReset(req.valid.email);
  res.json({ message: "If the account exists, a reset link is on its way" });
};

exports.verifyResetCode = async (req, res) => {
  await authService.checkResetCode(req.valid.code);
  res.json({ message: "Code is valid, proceed with password reset." });
};

exports.resetPassword = async (req, res) => {
  await authService.resetPassword(req.valid);
  res.json({ message: "Password successfully updated!" });
};

exports.getMe = async (req, res) => {
  res.json(await authService.getProfile(req.user.userId));
};

exports.logout = async (req, res) => {
  if (req.cookies.token) await sessionService.end(req.cookies.token);
  res.clearCookie("token", config.cookie);
  res.json({ message: "Logged out successfully" });
};

exports.deleteAccount = async (req, res) => {
  await authService.deleteAccount(req.user.userId);
  res.clearCookie("token", config.cookie);
  res.json({ message: "Account deleted successfully" });
};
