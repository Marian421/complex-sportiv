const crypto = require("crypto");
const sessions = require("../repositories/sessions");
const { tryRedis } = require("../redis");
const sha256 = require("../utils/sha256");

// Also the longest a cancelled login could survive if Redis is unreachable at
// the moment we cancel it. Short, on purpose.
const CACHE_SECONDS = 60;
const cacheKey = (tokenHash) => `session:${tokenHash}`;

exports.start = async (userId) => {
  const token = crypto.randomBytes(32).toString("base64url");
  await sessions.create(sha256(token), userId);
  return token;
};

// Every logged-in request asks this, so the answer is kept in Redis.
exports.findUser = async (token) => {
  const hash = sha256(token);
  const hit = await tryRedis((r) => r.get(cacheKey(hash)));
  if (hit) return JSON.parse(hit);

  const user = await sessions.findUser(hash);
  if (user) {
    await tryRedis((r) =>
      r.set(cacheKey(hash), JSON.stringify(user), "EX", CACHE_SECONDS),
    );
  }
  return user;
};

exports.end = async (token) => {
  const hash = sha256(token);
  await sessions.remove(hash);
  await tryRedis((r) => r.del(cacheKey(hash)));
};

exports.endAllOf = async (userId) => {
  const hashes = await sessions.removeAllOf(userId);
  if (hashes.length) await tryRedis((r) => r.del(...hashes.map(cacheKey)));
};
