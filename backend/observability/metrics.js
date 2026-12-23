const http = require("http");
const client = require("prom-client");
const config = require("../config");
const pool = require("../db");
const log = require("./log");

client.collectDefaultMetrics(); // memory, CPU, event loop delay

const counter = (name, help, labelNames) =>
  new client.Counter({ name, help, labelNames });

exports.httpDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "How long requests take, by route",
  labelNames: ["method", "route", "status"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});
exports.bookings = counter("bookings_total", "Booking attempts", ["result"]);
exports.cache = counter("cache_requests_total", "Cache lookups", ["result"]);
exports.jobs = counter("jobs_total", "Finished job attempts", [
  "type",
  "result",
]);

new client.Gauge({
  name: "database_connections",
  help: "Connections of this process. waiting > 0 means the pool is too small",
  labelNames: ["state"],
  collect() {
    this.set({ state: "busy" }, pool.totalCount - pool.idleCount);
    this.set({ state: "idle" }, pool.idleCount);
    this.set({ state: "waiting" }, pool.waitingCount);
  },
});

// Only the worker reports these: they describe the whole system, not one copy.
exports.reportOutbox = () =>
  new client.Gauge({
    name: "outbox_jobs",
    help: "Jobs in the outbox, and the age of the oldest one still waiting",
    labelNames: ["state"],
    async collect() {
      const { rows } = await pool.query(
        `SELECT count(*) FILTER (WHERE failed_at IS NULL)::int AS waiting,
                count(failed_at)::int AS failed,
                coalesce(extract(epoch FROM now() - min(created_at)
                  FILTER (WHERE failed_at IS NULL)), 0)::float AS oldest
         FROM outbox WHERE done_at IS NULL`,
      );
      this.set({ state: "waiting" }, rows[0].waiting);
      this.set({ state: "failed" }, rows[0].failed);
      this.set({ state: "oldest_waiting_seconds" }, rows[0].oldest);
    },
  });

// A separate port that the public proxy never forwards to.
exports.serve = () =>
  http
    .createServer(async (req, res) => {
      if (req.url === "/healthz") return res.end("ok");
      try {
        const body = await client.register.metrics();
        res.setHeader("Content-Type", client.register.contentType).end(body);
      } catch {
        res.writeHead(500).end(); // for example: Postgres is down
      }
    })
    // For example: API and worker both started by hand on one machine.
    // Missing metrics are no reason to stop working.
    .on("error", (error) =>
      log.warn({ error: error.message }, "no metrics: set METRICS_PORT"),
    )
    .listen(config.metricsPort)
    .unref();
