const AppError = require("../errors");
const sessionService = require("../services/sessionService");

const authenticateToken = async (req, res, next) => {
  const { token } = req.cookies;
  req.user = token && (await sessionService.findUser(token));
  if (!req.user) throw new AppError(401, "Please log in");
  next();
};

module.exports = authenticateToken;
