// npm run jobs            which jobs gave up, and why
// npm run jobs -- retry   put them back in line
const pool = require("../db");
const outbox = require("../repositories/outbox");

const run = async () => {
  if (process.argv[2] === "retry") {
    return console.log("Jobs to try again:", await outbox.retryFailed());
  }
  const { rows } = await pool.query(
    "SELECT id, type, payload, failed_at, last_error FROM outbox WHERE failed_at IS NOT NULL",
  );
  if (rows.length) console.table(rows);
  else console.log("No failed jobs");
};
run().finally(() => pool.end());
