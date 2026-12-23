const jwt = require("jsonwebtoken");
const config = require("../config");
const AppError = require("../errors");

const authenticateToken = (req, res, next) => {
  const { token } = req.cookies;
  if (!token) throw new AppError(401, "Please log in");

  try {
    req.user = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new AppError(401, "Please log in again");
  }
  next();
};

module.exports = authenticateToken;
