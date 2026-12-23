const pool = require("../db");

const usable = "code = $1 AND used = false AND expires_at > NOW()";

// At most one link a minute per person (a retry of the same job may pass). Earlier links keep working, so a
// stranger who keeps asking for links can't stop the owner from using one.
exports.askedRecently = async (userId, jobId) => {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM reset_password
     WHERE user_id = $1 AND created_at > now() - INTERVAL '1 minute'
       AND job_id IS DISTINCT FROM $2`,
    [userId, jobId],
  );
  return rowCount > 0;
};

exports.create = (userId, codeHash, jobId) =>
  pool.query(
    `INSERT INTO reset_password (user_id, code, expires_at, job_id)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes', $3)`,
    [userId, codeHash, jobId],
  );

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

exports.removeAllOf = (userId) =>
  pool.query("DELETE FROM reset_password WHERE user_id = $1", [userId]);
