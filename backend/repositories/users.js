const pool = require("../db");
const { active } = require("./reservations");

exports.findByEmail = async (email) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE email = $1", [
    email,
  ]);
  return rows[0];
};

exports.findProfile = async (id) => {
  const { rows } = await pool.query(
    "SELECT id, name, email, role FROM users WHERE id = $1",
    [id],
  );
  return rows[0];
};

exports.create = async (name, email, passwordHash) => {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password) VALUES ($1, $2, $3)
     RETURNING id, name, email, role, created_at`,
    [name, email, passwordHash],
  );
  return rows[0];
};

exports.setPassword = (id, passwordHash) =>
  pool.query("UPDATE users SET password = $2 WHERE id = $1", [
    id,
    passwordHash,
  ]);

exports.lock = async (db, id) => {
  const { rowCount } = await db.query(
    "SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE",
    [id],
  );
  return rowCount === 1;
};

// Refuses while there are bookings to come: money may have to go back first.
exports.remove = async (id) => {
  const { rowCount } = await pool.query(
    `DELETE FROM users u WHERE id = $1 AND NOT EXISTS (
       SELECT 1 FROM reservations r
       WHERE r.user_id = u.id AND upper(r.during) > now() AND ${active("r")})
       AND NOT EXISTS (
       SELECT 1 FROM payments p JOIN reservations r ON r.id = p.reservation_id
       WHERE r.user_id = u.id AND p.status = 'refund_due')`,
    [id],
  );
  return rowCount === 1;
};
