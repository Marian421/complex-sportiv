const pool = require("../db");

exports.isTaken = async (fieldId, date, slotId) => {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM reservations
     WHERE field_id = $1 AND reservation_date = $2 AND time_slot_id = $3`,
    [fieldId, date, slotId],
  );
  return rowCount > 0;
};

exports.create = async (r) => {
  const { rows } = await pool.query(
    `WITH new_res AS (
       INSERT INTO reservations (user_id, guest_name, guest_phone, created_by,
                                 field_id, reservation_date, time_slot_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *
     )
     SELECT new_res.*, f.name AS field_name, t.slot_name
     FROM new_res
     JOIN fields f ON new_res.field_id = f.id
     JOIN time_slots t ON new_res.time_slot_id = t.id`,
    [
      r.userId,
      r.guestName,
      r.guestPhone,
      r.createdBy,
      r.fieldId,
      r.date,
      r.slotId,
    ],
  );
  return rows[0];
};

exports.findByUser = async (userId) => {
  const { rows } = await pool.query(
    `SELECT r.id, r.reservation_date, r.created_at, t.slot_name, t.start_time,
            f.name AS field_name, f.price_per_hour
     FROM reservations r
     JOIN fields f ON r.field_id = f.id
     JOIN time_slots t ON r.time_slot_id = t.id
     WHERE r.user_id = $1`,
    [userId],
  );
  return rows;
};

// The owner is part of the question: someone else's booking is "not found".
exports.findOwned = async (id, userId) => {
  const { rows } = await pool.query(
    `SELECT r.id, r.reservation_date, t.start_time
     FROM reservations r
     JOIN time_slots t ON r.time_slot_id = t.id
     WHERE r.id = $1 AND r.user_id = $2`,
    [id, userId],
  );
  return rows[0];
};

exports.removeOwned = (id, userId) =>
  pool.query("DELETE FROM reservations WHERE id = $1 AND user_id = $2", [
    id,
    userId,
  ]);

exports.availability = async (fieldId, date) => {
  const { rows } = await pool.query(
    `SELECT ts.id AS slot_id, ts.slot_name, r.id IS NOT NULL AS isbooked
     FROM time_slots ts
     LEFT JOIN reservations r ON r.time_slot_id = ts.id
       AND r.field_id = $1 AND r.reservation_date = $2
     ORDER BY ts.start_time`,
    [fieldId, date],
  );
  return rows;
};

exports.daySchedule = async (fieldId, date) => {
  const { rows } = await pool.query(
    `SELECT ts.id AS slot_id, ts.slot_name, u.name AS user_name,
            u.email AS user_email, r.id AS reservation_id, r.guest_name,
            r.guest_phone, r.id IS NOT NULL AS isbooked
     FROM time_slots ts
     LEFT JOIN reservations r ON r.time_slot_id = ts.id
       AND r.field_id = $1 AND r.reservation_date = $2
     LEFT JOIN users u ON r.user_id = u.id
     ORDER BY ts.start_time`,
    [fieldId, date],
  );
  return rows;
};
