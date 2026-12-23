const { Pool } = require("pg");
const config = require("./config");

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
});

// Without this handler, an idle connection dropped by Postgres crashes Node.
pool.on("error", (err) => console.error("Idle database client:", err.message));

module.exports = pool;
