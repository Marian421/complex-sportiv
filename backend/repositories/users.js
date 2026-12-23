const pool = require("../db");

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

exports.remove = async (id) => {
  const { rowCount } = await pool.query("DELETE FROM users WHERE id = $1", [
    id,
  ]);
  return rowCount === 1;
};
