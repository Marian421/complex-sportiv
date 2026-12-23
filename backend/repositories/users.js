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

// Everything that adds a booking or money for a person takes this lock first
// (person, then field). Returns false if the account was deleted.
exports.lock = async (db, id) => {
  const { rows } = await db.query(
    "SELECT deleted_at FROM users WHERE id = $1 FOR NO KEY UPDATE",
    [id],
  );
  return rows.length === 1 && rows[0].deleted_at === null;
};

exports.hasOpenBusiness = async (db, id) => {
  const { rowCount } = await db.query(
    `SELECT 1 FROM reservations r
     LEFT JOIN payments p ON p.reservation_id = r.id
     WHERE r.user_id = $1 AND (p.status = 'refund_due'
       OR (upper(r.during) > now() AND ${active("r")}))
     LIMIT 1`,
    [id],
  );
  return rowCount === 1;
};

// Erases the person and keeps the row, so payments still have an owner.
// The email is free again, and "!" is a password that no login can match.
exports.anonymise = (db, id) =>
  db.query(
    `UPDATE users SET name = 'Deleted user', password = '!',
            email = 'deleted-' || id || '@invalid', deleted_at = now()
     WHERE id = $1`,
    [id],
  );
