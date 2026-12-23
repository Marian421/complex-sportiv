const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const checkOrigin = require("./middleware/checkOrigin.js");
const errorHandler = require("./middleware/errorHandler.js");
const webhooks = require("./controllers/webhooksController.js");
const config = require("./config");
const auth = require("./routes/auth.js");
const fields = require("./routes/fields.js");
const reservations = require("./routes/reservations.js");
const admin = require("./routes/admin.js");

const app = express();
app.set("trust proxy", config.trustProxyHops); // so req.ip is the visitor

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

app.get("/healthz", (req, res) => res.json({ status: "ok" }));

app.use(checkOrigin);
app.use("/auth", auth);
app.use("/fields", fields);
app.use("/reservations", reservations);
app.use("/admin", admin);

app.use((req, res) => res.status(404).json({ message: "Not found" }));
app.use(errorHandler);

module.exports = app;
