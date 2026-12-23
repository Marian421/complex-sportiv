const config = require("../config");
const AppError = require("../errors");

const readOnly = ["GET", "HEAD", "OPTIONS"];

// CSRF protection. The browser attaches our cookie even when another website
// sends the request, but it also says which website that was.
const checkOrigin = (req, res, next) => {
  const { origin } = req.headers;
  if (origin && !readOnly.includes(req.method)) {
    if (!config.corsOrigins.includes(origin)) {
      throw new AppError(403, "Request from an unknown website");
    }
  }
  next();
};

module.exports = checkOrigin;
