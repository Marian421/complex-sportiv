const crypto = require("crypto");
const context = require("../observability/context");
const log = require("../observability/log");
const { httpDuration } = require("../observability/metrics");

const quiet = ["/healthz", "/readyz"];

// Gives every request an id, and writes one log line and one measurement when
// the answer is out.
const observe = (req, res, next) => {
  if (quiet.includes(req.path)) return next();
  // Nginx made an id already. Accept only that shape: it ends up in the logs.
  const given = req.get("X-Request-Id") ?? "";
  const requestId = /^[\w-]{8,64}$/.test(given) ? given : crypto.randomUUID();
  res.set("X-Request-Id", requestId);
  const started = process.hrtime.bigint();

  context.run({ requestId }, () => {
    res.on("close", () => {
      // The pattern (/reservations/:id), not the URL: one label per booking
      // would create endless time series in Prometheus.
      const route = req.route
        ? (req.mountedAt ?? "") + req.route.path
        : "unknown";
      if (route.endsWith("/events")) return; // stays open for minutes
      const seconds = Number(process.hrtime.bigint() - started) / 1e9;
      const labels = { method: req.method, route, status: res.statusCode };
      httpDuration.observe(labels, seconds);
      log[res.statusCode >= 500 ? "error" : "info"](
        {
          ...labels,
          requestId,
          ms: Math.round(seconds * 1000),
          userId: req.user?.userId,
          finished: res.writableFinished, // false: the visitor hung up
        },
        "request",
      );
    });
    next();
  });
};

module.exports = observe;
