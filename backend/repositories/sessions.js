const pool = require("../db");

// Checking a password takes a while. If it was changed in the meantime, the
// login must fail: hence the comparison with the hash that was checked.
exports.create = async (tokenHash, { id, password }) => {
  const { rowCount } = await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     SELECT $1, id, now() + INTERVAL '7 days' FROM users
     WHERE id = $2 AND password = $3 FOR SHARE`,
    [tokenHash, id, password],
  );
  return rowCount === 1;
};

exports.hashesOf = async (userId) => {
  const { rows } = await pool.query(
    "SELECT token_hash FROM sessions WHERE user_id = $1",
    [userId],
  );
  return rows.map((row) => row.token_hash);
};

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
