const pool = require("../db");

// Which bookings block the calendar at this moment. A hold that ran out stops
// counting right away, even before the worker has marked it as expired.
const active = (r) => `(${r}.status = 'confirmed'
  OR (${r}.status = 'held' AND ${r}.hold_expires_at > now()))`;
exports.active = active;

// The range includes its start and excludes its end: [18:00, 19:30).
// That's why a booking can start exactly when the previous one ends.
exports.create = async (db, r) => {
  const { rows } = await db.query(
    `INSERT INTO reservations
       (user_id, guest_name, guest_phone, created_by, field_id, price, during,
        status, hold_expires_at)
     VALUES ($1, $2, $3, $4, $5, $6,
             tstzrange($7, $7::timestamptz + $8 * INTERVAL '1 minute'),
             CASE WHEN $9::int IS NULL THEN 'confirmed' ELSE 'held' END,
             now() + $9::int * INTERVAL '1 second')
     RETURNING id, status, hold_expires_at`,
    [
      r.userId,
      r.guestName,
      r.guestPhone,
      r.createdBy,
      r.fieldId,
      r.price,
      r.startsAt,
      r.minutes,
      r.holdSeconds,
    ],
  );
  return rows[0];
};

exports.findByUser = async (userId) => {
  const { rows } = await pool.query(
    `SELECT r.id, r.price, r.created_at, r.status, r.hold_expires_at,
            lower(r.during) AS starts_at, upper(r.during) AS ends_at,
            f.name AS field_name, f.timezone, p.status AS payment_status
     FROM reservations r
     JOIN fields f ON r.field_id = f.id
     LEFT JOIN payments p ON p.reservation_id = r.id
     WHERE r.user_id = $1 AND (${active("r")} OR r.status = 'cancelled'
       OR p.status IN ('refund_due', 'refunded'))
     ORDER BY lower(r.during) DESC`,
    [userId],
  );
  return rows;
};

// What the emails need. No email address when it was a guest or the account is
// gone: then there is nobody to write to.
exports.findForEmail = async (id) => {
  const { rows } = await pool.query(
    `SELECT CASE WHEN u.deleted_at IS NULL THEN u.email END AS email,
            r.status, r.price, f.name AS field_name, f.timezone,
            lower(r.during) AS starts_at, upper(r.during) AS ends_at
     FROM reservations r
     JOIN fields f ON f.id = r.field_id
     LEFT JOIN users u ON u.id = r.user_id
     WHERE r.id = $1`,
    [id],
  );
  return rows[0];
};

// Owner, time limit and change in one statement: nothing can change in between.
exports.cancel = async (db, id, userId) => {
  const { rows } = await db.query(
    `UPDATE reservations r SET status = 'cancelled', hold_expires_at = NULL
     WHERE id = $1 AND user_id = $2
       AND (status = 'held' OR (status = 'confirmed'
            AND lower(during) > now() + INTERVAL '30 minutes'))
     RETURNING id, field_id`,
    [id, userId],
  );
  return rows[0];
};

// The money arrived. Call it with the field locked, so the answer to "did
// someone else take the time?" can't change under us.
exports.confirm = async (db, id) => {
  const { rowCount } = await db.query(
    `UPDATE reservations r SET status = 'confirmed', hold_expires_at = NULL
     WHERE id = $1 AND status IN ('held', 'expired') AND lower(during) > now()
       AND EXISTS (SELECT 1 FROM fields f
                   WHERE f.id = r.field_id AND f.deleted_at IS NULL)
       AND NOT EXISTS (
         SELECT 1 FROM reservations other
         WHERE other.id <> r.id AND other.field_id = r.field_id
           AND other.during && r.during AND other.status IN ('held', 'confirmed'))`,
    [id],
  );
  return rowCount === 1;
};

// Ends holds that ran out, for one field or (without fieldId) for all.
exports.expireHolds = async (db, fieldId = null) => {
  const { rows } = await db.query(
    `UPDATE reservations SET status = 'expired', hold_expires_at = NULL
     WHERE status = 'held' AND hold_expires_at <= now()
       AND ($1::int IS NULL OR field_id = $1)
     RETURNING field_id`,
    [fieldId],
  );
  return [...new Set(rows.map((row) => row.field_id))];
};

exports.countHolds = async (db, userId) => {
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM reservations
     WHERE user_id = $1 AND status = 'held' AND hold_expires_at > now()`,
    [userId],
  );
  return rows[0].n;
};

exports.isOwned = async (id, userId) => {
  const { rowCount } = await pool.query(
    "SELECT 1 FROM reservations WHERE id = $1 AND user_id = $2",
    [id, userId],
  );
  return rowCount === 1;
};

exports.hasUpcoming = async (db, fieldId) => {
  const { rowCount } = await db.query(
    `SELECT 1 FROM reservations r
     WHERE field_id = $1 AND upper(during) > now() AND ${active("r")} LIMIT 1`,
    [fieldId],
  );
  return rowCount === 1;
};

exports.daySchedule = async (fieldId, date) => {
  const { rows } = await pool.query(
    `SELECT r.id, lower(r.during) AS starts_at, upper(r.during) AS ends_at,
            r.price, u.name AS user_name, u.email AS user_email,
            r.guest_name, r.guest_phone, r.status
     FROM reservations r
     JOIN fields f ON f.id = r.field_id
     LEFT JOIN users u ON r.user_id = u.id
     WHERE r.field_id = $1 AND ${active("r")}
       AND r.during && tstzrange($2::date::timestamp AT TIME ZONE f.timezone,
                                 ($2::date + 1)::timestamp AT TIME ZONE f.timezone)
     ORDER BY lower(r.during)`,
    [fieldId, date],
  );
  return rows;
};
