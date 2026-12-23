const os = require("os");
const app = require("./app");
const config = require("./config");
const pool = require("./db");
const { redis } = require("./redis");
const calendar = require("./services/calendar");
const lifecycle = require("./lifecycle");

const server = app.listen(config.port, () => {
  console.log(`${os.hostname()} listening on port ${config.port}`);
});
// Longer than the proxy keeps idle connections. Otherwise the proxy may send a
// request on a connection we are closing at that very moment.
server.keepAliveTimeout = 75000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shutdown = async (signal) => {
  console.log(`${signal}: finishing up`);
  // Safety net: never hang longer than this
  setTimeout(() => process.exit(1), config.drainSeconds * 1000 + 10000).unref();

  lifecycle.stopping = true; // /readyz now says no: send new visitors elsewhere
  await sleep(config.drainSeconds * 1000); // time for the proxy to notice
  const closed = new Promise((resolve) => server.close(resolve));
  calendar.close();
  await closed; // requests that were already running are finished
  redis.disconnect();
  await pool.end();
  console.log("Bye");
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
