const pool = require("../db");

const columns = `id, name, description, location, price_per_hour, image_path, timezone`;

exports.findAll = async () => {
  const { rows } = await pool.query(
    `SELECT ${columns} FROM fields WHERE deleted_at IS NULL ORDER BY id`,
  );
  return rows;
};

// Locks the field's row until the transaction ends. Everything that changes a
// field's calendar takes this lock first, so those changes happen one by one.
// Other fields are not affected.
exports.lock = async (db, id) => {
  const { rows } = await db.query(
    `SELECT ${columns} FROM fields
     WHERE id = $1 AND deleted_at IS NULL FOR NO KEY UPDATE`,
    [id],
  );
  return rows[0];
};

exports.create = async (db, field) => {
  const { rows } = await db.query(
    `INSERT INTO fields (name, description, location, price_per_hour, image_path)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${columns}`,
    [
      field.name,
      field.description,
      field.location,
      field.price_per_hour,
      field.image_path,
    ],
  );
  return rows[0];
};

// The row stays, so past bookings still know which field they were on.
exports.softDelete = (db, id) =>
  db.query("UPDATE fields SET deleted_at = now() WHERE id = $1", [id]);

exports.getHours = async (id) => {
  const { rows } = await pool.query(
    `SELECT weekday, to_char(opens, 'HH24:MI') AS opens,
            to_char(closes, 'HH24:MI') AS closes
     FROM opening_hours WHERE field_id = $1 ORDER BY weekday`,
    [id],
  );
  return rows;
};

exports.setHours = async (db, id, hours) => {
  await db.query("DELETE FROM opening_hours WHERE field_id = $1", [id]);
  for (const { weekday, opens, closes } of hours) {
    await db.query("INSERT INTO opening_hours VALUES ($1, $2, $3, $4)", [
      id,
      weekday,
      opens,
      closes,
    ]);
  }
};

// Is the field open for this whole period? Compared in the field's local time,
// because "opens at 10:00" is a local rule.
exports.isOpen = async (db, field, startsAt, minutes) => {
  const { rows } = await db.query(
    `SELECT EXISTS (
       SELECT 1
       FROM opening_hours h,
            (SELECT $2::timestamptz AT TIME ZONE $4 AS starts) l
       WHERE h.field_id = $1
         AND h.weekday = EXTRACT(ISODOW FROM l.starts)
         AND l.starts >= l.starts::date + h.opens
         AND l.starts + $3 * INTERVAL '1 minute' <= l.starts::date + h.closes
     ) AS open`,
    [field.id, startsAt, minutes, field.timezone],
  );
  return rows[0].open;
};

// Every possible start on that day, every 30 minutes, free or not.
exports.availability = async (id, date, minutes, maxDaysAhead) => {
  const { rows } = await pool.query(
    `SELECT s.starts_at, s.starts_at + s.length AS ends_at,
            s.starts_at > now()
            AND s.starts_at <= now() + $4 * INTERVAL '1 day'
            AND NOT EXISTS (
              SELECT 1 FROM reservations r
              WHERE r.field_id = $1
                AND r.during && tstzrange(s.starts_at, s.starts_at + s.length)
            ) AS available
     FROM (
       SELECT local AT TIME ZONE f.timezone AS starts_at,
              $3 * INTERVAL '1 minute' AS length
       FROM fields f
       JOIN opening_hours h ON h.field_id = f.id
        AND h.weekday = EXTRACT(ISODOW FROM $2::date)
       CROSS JOIN generate_series(
         $2::date + h.opens,
         $2::date + h.closes - $3 * INTERVAL '1 minute',
         INTERVAL '30 minutes') AS local
       WHERE f.id = $1 AND f.deleted_at IS NULL
     ) s
     ORDER BY s.starts_at`,
    [id, date, minutes, maxDaysAhead],
  );
  return rows;
};
