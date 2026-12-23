const log = require("../observability/log");
const AppError = require("../errors");

const UNAVAILABLE =
  /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|57P0|53300|timeout exceeded when trying|Connection terminated/;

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
  // Postgres is unreachable, or all connections are busy
  if (UNAVAILABLE.test(`${err.code} ${err.message}`)) {
    log.error({ error: err.message }, "database unavailable");
    res.set("Retry-After", "5");
    return res.status(503).json({ message: "Too busy, try again in a moment" });
  }
  log.error({ err }, "unexpected error");
  res.status(500).json({ message: "Server error" });
};

module.exports = errorHandler;
