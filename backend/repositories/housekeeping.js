const pool = require("../db");

// Rows nobody needs any more. Safe to run from several workers at once.
exports.removeOldRows = async () => {
  await pool.query(
    "DELETE FROM outbox WHERE done_at < now() - INTERVAL '7 days'",
  );
  await pool.query(
    "DELETE FROM idempotency_keys WHERE created_at < now() - INTERVAL '1 day'",
  );
  await pool.query(
    "DELETE FROM webhook_events WHERE received_at < now() - INTERVAL '30 days'",
  );
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query(
    "DELETE FROM reset_password WHERE expires_at < now() - INTERVAL '1 day'",
  );
};
