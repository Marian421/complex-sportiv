const pool = require("../db");

// The range includes its start and excludes its end: [18:00, 19:30).
// That's why a booking can start exactly when the previous one ends.
exports.create = async (db, r) => {
  const { rows } = await db.query(
    `INSERT INTO reservations
       (user_id, guest_name, guest_phone, created_by, field_id, price, during)
     VALUES ($1, $2, $3, $4, $5, $6,
             tstzrange($7, $7::timestamptz + $8 * INTERVAL '1 minute'))
     RETURNING id, field_id, price, lower(during) AS starts_at,
               upper(during) AS ends_at`,
    [
      r.userId,
      r.guestName,
      r.guestPhone,
      r.createdBy,
      r.fieldId,
      r.price,
      r.startsAt,
      r.minutes,
    ],
  );
  return rows[0];
};

exports.findByUser = async (userId) => {
  const { rows } = await pool.query(
    `SELECT r.id, r.price, r.created_at, lower(r.during) AS starts_at,
            upper(r.during) AS ends_at, f.name AS field_name, f.timezone
     FROM reservations r
     JOIN fields f ON r.field_id = f.id
     WHERE r.user_id = $1
     ORDER BY lower(r.during) DESC`,
    [userId],
  );
  return rows;
};

exports.findForEmail = async (id) => {
  const { rows } = await pool.query(
    `SELECT u.email, f.name AS field_name, f.timezone,
            lower(r.during) AS starts_at, upper(r.during) AS ends_at
     FROM reservations r
     JOIN fields f ON f.id = r.field_id
     LEFT JOIN users u ON u.id = r.user_id
     WHERE r.id = $1`,
    [id],
  );
  return rows[0];
};

// Owner, time limit and delete in one statement: nothing can change in between.
exports.cancel = async (id, userId) => {
  const { rows } = await pool.query(
    `DELETE FROM reservations
     WHERE id = $1 AND user_id = $2
       AND lower(during) > now() + INTERVAL '30 minutes'
     RETURNING id, field_id, lower(during) AS starts_at`,
    [id, userId],
  );
  return rows[0];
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
    "SELECT 1 FROM reservations WHERE field_id = $1 AND upper(during) > now() LIMIT 1",
    [fieldId],
  );
  return rowCount === 1;
};

exports.daySchedule = async (fieldId, date) => {
  const { rows } = await pool.query(
    `SELECT r.id, lower(r.during) AS starts_at, upper(r.during) AS ends_at,
            r.price, u.name AS user_name, u.email AS user_email,
            r.guest_name, r.guest_phone
     FROM reservations r
     JOIN fields f ON f.id = r.field_id
     LEFT JOIN users u ON r.user_id = u.id
     WHERE r.field_id = $1
       AND r.during && tstzrange($2::date::timestamp AT TIME ZONE f.timezone,
                                 ($2::date + 1)::timestamp AT TIME ZONE f.timezone)
     ORDER BY lower(r.during)`,
    [fieldId, date],
  );
  return rows;
};
