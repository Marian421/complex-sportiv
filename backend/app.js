const os = require("os");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const observe = require("./middleware/observe.js");
const checkOrigin = require("./middleware/checkOrigin.js");
const errorHandler = require("./middleware/errorHandler.js");
const webhooks = require("./controllers/webhooksController.js");
const lifecycle = require("./lifecycle.js");
const pool = require("./db.js");
const config = require("./config");
const auth = require("./routes/auth.js");
const fields = require("./routes/fields.js");
const reservations = require("./routes/reservations.js");
const admin = require("./routes/admin.js");

const app = express();
app.set("trust proxy", config.trustProxyHops); // so req.ip is the visitor

app.use(observe);
app.use((req, res, next) => {
  res.set("X-Served-By", os.hostname()); // which copy answered
  // While stopping, ask the proxy not to reuse this connection
  if (lifecycle.stopping) res.set("Connection", "close");
  next();
});
app.use(helmet());
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(cookieParser());
// Before express.json(): this one route needs the body as raw bytes
app.post(
  "/webhooks/payments",
  express.raw({ type: "application/json" }),
  webhooks.payment,
);
app.use(express.json());
app.use("/uploads", express.static(config.images.dir));

// Alive? A "no" means: restart me. So it must not depend on the database,
// or one slow database would restart every copy at the same time.
app.get("/healthz", (req, res) => res.json({ status: "ok" }));

// Ready? A "no" means: send visitors to another copy for now.
// Redis isn't checked, because we work without it.
app.get("/readyz", async (req, res) => {
  if (lifecycle.stopping) return res.status(503).json({ status: "stopping" });
  await pool.query("SELECT 1");
  res.json({ status: "ready" });
});

app.use(checkOrigin);
app.use("/auth", auth);
app.use("/fields", fields);
app.use("/reservations", reservations);
app.use("/admin", admin);

app.use((req, res) => res.status(404).json({ message: "Not found" }));
app.use(errorHandler);

module.exports = app;
