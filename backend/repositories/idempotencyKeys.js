// Claims the key. Returns undefined if it's new, or the stored row if this
// request was already answered. If the same key is being processed right now by
// another request, Postgres makes this INSERT wait until that one finishes.
exports.claim = async (db, userId, key, requestHash) => {
  const { rowCount } = await db.query(
    `INSERT INTO idempotency_keys (user_id, key, request_hash)
     VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
    [userId, key, requestHash],
  );
  if (rowCount === 1) return undefined;
  const { rows } = await db.query(
    "SELECT * FROM idempotency_keys WHERE user_id = $1 AND key = $2",
    [userId, key],
  );
  return rows[0];
};

exports.saveResponse = (db, userId, key, response) =>
  db.query(
    "UPDATE idempotency_keys SET response = $3 WHERE user_id = $1 AND key = $2",
    [userId, key, JSON.stringify(response)],
  );
