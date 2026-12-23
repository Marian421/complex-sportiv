const crypto = require("crypto");
const sessions = require("../repositories/sessions");
const { tryRedis } = require("../redis");
const sha256 = require("../utils/sha256");

// Also the longest a cancelled login could survive if Redis is unreachable at
// the moment we cancel it. Short, on purpose.
const CACHE_SECONDS = 60;
const REVOKED = "revoked";
const cacheKey = (tokenHash) => `session:${tokenHash}`;

exports.start = async (user) => {
  const token = crypto.randomBytes(32).toString("base64url");
  return (await sessions.create(sha256(token), user)) ? token : undefined;
};

// Every logged-in request asks this, so the answer is kept in Redis.
exports.findUser = async (token) => {
  const hash = sha256(token);
  const hit = await tryRedis((r) => r.get(cacheKey(hash)));
  if (hit === REVOKED) return undefined;
  if (hit) return JSON.parse(hit);

  const user = await sessions.findUser(hash);
  if (user) {
    // NX: only if nothing is there. A logout that happened since we asked
    // Postgres has left its mark, and we must not write over it.
    await tryRedis((r) =>
      r.set(cacheKey(hash), JSON.stringify(user), "EX", CACHE_SECONDS, "NX"),
    );
  }
  return user;
};

const revoke = async (hashes) => {
  for (const hash of hashes) {
    await tryRedis((r) =>
      r.set(cacheKey(hash), REVOKED, "EX", CACHE_SECONDS * 2),
    );
  }
};

exports.end = async (token) => {
  const hash = sha256(token);
  await sessions.remove(hash);
  await revoke([hash]);
};

exports.endAllOf = async (userId) => revoke(await sessions.removeAllOf(userId));

// Runs a delete that takes the sessions along with it.
exports.endAllWith = async (userId, remove) => {
  const hashes = await sessions.hashesOf(userId);
  const removed = await remove();
  if (removed) await revoke(hashes);
  return removed;
};
