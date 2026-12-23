const pool = require("../db");

exports.create = (db, reservationId, amount) =>
  db.query("INSERT INTO payments (reservation_id, amount) VALUES ($1, $2)", [
    reservationId,
    amount,
  ]);

// What the owner needs to pay for a booking that is still on hold.
exports.findPayable = async (reservationId, userId) => {
  const { rows } = await pool.query(
    `SELECT p.id, p.amount, r.id AS reservation_id, f.name AS field_name,
            f.timezone, r.hold_expires_at, lower(r.during) AS starts_at, upper(r.during) AS ends_at
     FROM payments p
     JOIN reservations r ON r.id = p.reservation_id
     JOIN fields f ON f.id = r.field_id
     WHERE r.id = $1 AND r.user_id = $2 AND p.status = 'pending'
       AND r.status = 'held' AND r.hold_expires_at > now()`,
    [reservationId, userId],
  );
  return rows[0];
};

exports.find = async (id) => {
  const { rows } = await pool.query(
    `SELECT p.*, r.field_id, r.user_id FROM payments p
     JOIN reservations r ON r.id = p.reservation_id WHERE p.id = $1`,
    [id],
  );
  return rows[0];
};

// Moves a payment from one status to the next. False if it wasn't in `from`:
// someone else got there first, and there's nothing left to do.
exports.move = async (db, reservationId, from, to) => {
  const { rows } = await db.query(
    `UPDATE payments SET status = $3
     WHERE reservation_id = $1 AND status = $2 RETURNING id`,
    [reservationId, from, to],
  );
  return rows[0];
};

// False when this event was handled before (or is being handled right now).
exports.rememberEvent = async (db, eventId) => {
  const { rowCount } = await db.query(
    "INSERT INTO webhook_events (id) VALUES ($1) ON CONFLICT DO NOTHING",
    [eventId],
  );
  return rowCount === 1;
};
