const AppError = require("../errors");

const checkAdminRole = (req, res, next) => {
  if (req.user.role !== "admin") {
    throw new AppError(403, "Access denied. Admins only");
  }
  next();
};

module.exports = checkAdminRole;
