const { context: otel, propagation } = require("@opentelemetry/api");
const context = require("../observability/context");
const pool = require("../db");

// Who is asking: the request id, and the trace in its standard text form.
const currentContext = () => {
  const carrier = {};
  propagation.inject(otel.active(), carrier);
  return { requestId: context.getStore()?.requestId, ...carrier };
};

const waiting = "done_at IS NULL AND failed_at IS NULL";

exports.add = (db, type, payload) =>
  db.query("INSERT INTO outbox (type, payload, context) VALUES ($1, $2, $3)", [
    type,
    JSON.stringify(payload),
    JSON.stringify(currentContext()),
  ]);

// Rows that still need to go to the queue. SKIP LOCKED: if a second worker is
// already handling some rows, take the next ones instead of waiting.
// A row that was queued long ago but never finished is taken again. That's how
// we recover when Redis loses its data.
exports.takeBatch = async (db) => {
  const { rows } = await db.query(
    `SELECT id FROM outbox
     WHERE ${waiting}
       AND (enqueued_at IS NULL OR enqueued_at < now() - INTERVAL '5 minutes')
     ORDER BY id LIMIT 100
     FOR UPDATE SKIP LOCKED`,
  );
  return rows.map((row) => row.id);
};

exports.markEnqueued = (db, ids) =>
  db.query("UPDATE outbox SET enqueued_at = now() WHERE id = ANY($1)", [ids]);

exports.findWaiting = async (id) => {
  const { rows } = await pool.query(
    `SELECT id, type, payload, context FROM outbox WHERE id = $1 AND ${waiting}`,
    [id],
  );
  return rows[0];
};

exports.allWaiting = async () =>
  (await pool.query(`SELECT id FROM outbox WHERE ${waiting} ORDER BY id`)).rows;

exports.markDone = (id) =>
  pool.query("UPDATE outbox SET done_at = now() WHERE id = $1", [id]);

exports.markFailed = (id, error) =>
  pool.query(
    "UPDATE outbox SET failed_at = now(), last_error = $2 WHERE id = $1",
    [id, error],
  );

// After the cause is fixed: put every failed job back in line.
exports.retryFailed = async () => {
  const { rowCount } = await pool.query(
    `UPDATE outbox SET failed_at = NULL, enqueued_at = NULL
     WHERE failed_at IS NOT NULL`,
  );
  return rowCount;
};
