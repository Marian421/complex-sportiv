const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authenticateToken = require("../middleware/authenticateToken");
const rateLimit = require("../middleware/rateLimit");
const validate = require("../middleware/validate");
const {
  registerSchema,
  loginSchema,
  resetSchema,
  verifyCodeSchema,
  newPasswordSchema,
} = require("../validators/authValidator");

const MINUTE = 60;
const byEmail = (req) => req.valid.email.toLowerCase();
const byEmailAndIp = (req) => `${byEmail(req)} ${req.ip}`;

router.post(
  "/register",
  rateLimit("register", 20, 60 * MINUTE),
  validate(registerSchema),
  authController.register,
);
router.post(
  "/login",
  rateLimit("login-ip", 60, 5 * MINUTE),
  validate(loginSchema),
  rateLimit("login", 10, 5 * MINUTE, byEmailAndIp),
  authController.login,
);
router.post(
  "/reset",
  rateLimit("reset-ip", 20, 60 * MINUTE),
  validate(resetSchema),
  rateLimit("reset", 3, 60 * MINUTE, byEmailAndIp),
  authController.reset,
);
router.post(
  "/verify-reset-code",
  validate(verifyCodeSchema),
  authController.verifyResetCode,
);
router.post(
  "/reset-password",
  validate(newPasswordSchema),
  authController.resetPassword,
);
router.get("/me", authenticateToken, authController.getMe);
router.post("/logout", authController.logout);
router.delete(
  "/delete-account",
  authenticateToken,
  authController.deleteAccount,
);

module.exports = router;
