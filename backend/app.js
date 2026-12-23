const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const config = require("./config");
const auth = require("./routes/auth.js");
const fields = require("./routes/fields.js");
const admin = require("./routes/admin.js");

const app = express();

app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use("/uploads", express.static(config.images.dir));

app.get("/healthz", (req, res) => res.json({ status: "ok" }));

app.use("/auth", auth);
app.use("/fields", fields);
app.use("/admin", admin);

module.exports = app;
