const { Pool } = require("pg");
const config = require("./config");

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: config.databasePoolSize,
  connectionTimeoutMillis: 3000, // all connections busy: say so, don't queue
  statement_timeout: 5000, // one runaway query must not hold a connection
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
});

// Without this handler, an idle connection dropped by Postgres crashes Node.
pool.on("error", (err) =>
  require("./observability/log").warn(
    { error: err.message },
    "lost an idle database connection",
  ),
);

module.exports = pool;

// Runs fn inside one transaction: either everything in it is saved, or nothing.
module.exports.withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    client.release();
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
      client.release();
    } catch (broken) {
      client.release(broken); // dead connection: throw it away, don't reuse it
    }
    throw err;
  }
};
