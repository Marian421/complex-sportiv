const AppError = require("../errors");

// Express 5 sends every error thrown in a route here, so controllers don't
// need their own try/catch. Must keep four arguments: that's how Express knows.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message });
  }
  // Errors from Express and multer (bad JSON, file too big) carry a 4xx status
  const status = err.name === "MulterError" ? 400 : err.status;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ message: "Invalid request" });
  }
  console.error(err);
  res.status(500).json({ message: "Server error" });
};

module.exports = errorHandler;
