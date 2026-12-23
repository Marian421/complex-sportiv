const pool = require("../db");

exports.create = (tokenHash, userId) =>
  pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + INTERVAL '7 days')`,
    [tokenHash, userId],
  );

exports.findUser = async (tokenHash) => {
  const { rows } = await pool.query(
    `SELECT u.id AS "userId", u.email, u.role
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  return rows[0];
};

exports.remove = (tokenHash) =>
  pool.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);

exports.removeAllOf = async (userId) => {
  const { rows } = await pool.query(
    "DELETE FROM sessions WHERE user_id = $1 RETURNING token_hash",
    [userId],
  );
  return rows.map((row) => row.token_hash);
};
