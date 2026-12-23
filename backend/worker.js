require("./observability/tracing"); // first, before anything it measures
// The second process: same code and image as the API, but it answers no
// requests. It does the work that nobody should have to wait for.
const { Queue, Worker } = require("bullmq");
const config = require("./config");
const pool = require("./db");
const { withTransaction } = require("./db");
const { redis } = require("./redis");
const outbox = require("./repositories/outbox");
const housekeeping = require("./repositories/housekeeping");
const reservationService = require("./services/reservationService");
const log = require("./observability/log");
const metrics = require("./observability/metrics");
const jobs = require("./services/jobs");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref());

const ATTEMPTS = 8; // waits 2, 4, 8 ... seconds: gives up after ~4 minutes

const startWorker = ({ backoff = 2000, pollEvery = 500 } = {}) => {
  // Taking jobs waits patiently for Redis to come back. Adding jobs fails right
  // away: it runs inside a database transaction, which must not stay open.
  const connection = { url: config.redisUrl, maxRetriesPerRequest: null };
  const queue = new Queue("jobs", {
    connection: {
      ...connection,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    },
  });

  const worker = new Worker("jobs", (job) => jobs.perform(job.data.id), {
    connection,
    concurrency: 5,
  });
  worker.on("failed", async (job, err) => {
    log.warn(
      { jobId: job?.data.id, attempt: job?.attemptsMade, error: err.message },
      "job failed",
    );
    if (job?.attemptsMade >= ATTEMPTS) {
      await outbox.markFailed(job.data.id, err.message).catch(logOnce);
    }
  });
  let lastError;
  const logOnce = (err) => {
    if (err.message !== lastError)
      log.error({ error: err.message }, "worker problem");
    lastError = err.message;
  };
  worker.on("error", logOnce);
  queue.on("error", logOnce);

  // The relay: moves new rows from the outbox table to the queue. Queueing
  // happens before the commit. A crash in between queues the job again, and
  // the fixed jobId makes the queue ignore the second one.
  const relay = () =>
    withTransaction(async (db) => {
      const ids = await outbox.takeBatch(db);
      if (!ids.length) return;
      const added = queue.addBulk(
        ids.map((id) => ({
          name: "outbox",
          data: { id },
          opts: {
            jobId: `outbox-${id}`,
            attempts: ATTEMPTS,
            backoff: { type: "exponential", delay: backoff },
            removeOnComplete: true, // the outbox row is the record
            removeOnFail: true,
          },
        })),
      );
      // While Redis is down this would wait, with our transaction open
      await Promise.race([
        added,
        sleep(2000).then(() => Promise.reject(new Error("Redis is slow"))),
      ]);
      await outbox.markEnqueued(db, ids);
    });

  // Runs fn again and again, never twice at the same time.
  let stopping = false;
  const timers = new Set();
  const running = new Set();
  const every = (ms, fn) => {
    const tick = async () => {
      const run = fn().catch(logOnce);
      running.add(run);
      await run;
      running.delete(run);
      if (stopping) return;
      const timer = setTimeout(() => (timers.delete(timer), tick()), ms);
      timers.add(timer);
    };
    tick();
  };
  every(pollEvery, relay);
  every(5000, reservationService.expireHolds);
  every(60 * 60 * 1000, housekeeping.removeOldRows);

  return async () => {
    stopping = true;
    timers.forEach(clearTimeout);
    await worker.close(); // waits for the jobs it's busy with
    await Promise.all(running);
    await queue.close();
  };
};

module.exports = startWorker;

if (require.main === module) {
  const stop = startWorker();
  metrics.serve();
  metrics.reportOutbox();
  log.info("worker started");
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, async () => {
      // Unfinished jobs are safe: they are still in the outbox
      setTimeout(() => process.exit(1), 15000).unref();
      await stop();
      redis.disconnect();
      await pool.end();
    });
  }
}
