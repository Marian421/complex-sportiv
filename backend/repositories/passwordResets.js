const pool = require("../db");

const usable = "code = $1 AND used = false AND expires_at > NOW()";

// A new link replaces any older one.
exports.create = async (userId, codeHash) => {
  await pool.query("UPDATE reset_password SET used = true WHERE user_id = $1", [
    userId,
  ]);
  await pool.query(
    `INSERT INTO reset_password (user_id, code, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
    [userId, codeHash],
  );
};

exports.isUsable = async (codeHash) => {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM reset_password WHERE ${usable}`,
    [codeHash],
  );
  return rowCount === 1;
};

// Check and mark as used in ONE statement, so a link works exactly once.
exports.consume = async (codeHash) => {
  const { rows } = await pool.query(
    `UPDATE reset_password SET used = true WHERE ${usable} RETURNING user_id`,
    [codeHash],
  );
  return rows[0]?.user_id;
};
