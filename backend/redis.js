const Redis = require("ioredis");
const log = require("./observability/log");
const config = require("./config");

// Redis makes things faster, but Postgres holds the truth. So a Redis problem
// must never fail a request: every use has a plan B, and gives up quickly.
const redis = new Redis(config.redisUrl, {
  enableOfflineQueue: false, // not connected? fail now instead of waiting
  commandTimeout: 250,
  maxRetriesPerRequest: 0,
  retryStrategy: (attempt) => Math.min(attempt * 200, 2000),
});

let up; // log changes only, not every failed reconnect
const changed = (now, detail = "") => {
  if (up === now) return;
  up = now;
  if (now) log.info("Redis is up");
  else log.warn({ error: detail }, "Redis is down, using plan B");
};
redis.on("ready", () => changed(true));
redis.on("error", (err) => changed(false, err.message));
redis.on("close", () => up && changed(false));

// Runs fn, or returns the fallback if Redis can't answer.
const tryRedis = async (fn, fallback) => {
  try {
    return await fn(redis);
  } catch {
    return fallback;
  }
};

module.exports = { redis, tryRedis };
