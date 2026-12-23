const config = require("../config");
const AppError = require("../errors");
const { tryRedis } = require("../redis");
const sha256 = require("../utils/sha256");

// Redis runs a script as one step, so the count and its expiry can't get
// separated. Without that, a crash between them would block someone forever.
const COUNT = `
  local n = redis.call("INCR", KEYS[1])
  if n == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
  return {n, redis.call("TTL", KEYS[1])}`;

// At most `limit` requests per `seconds` for each value of by(req).
// The count lives in Redis because every copy of the API must share it.
const rateLimit =
  (name, limit, seconds, by = (req) => req.ip) =>
  async (req, res, next) => {
    const key = `limit:${name}:${sha256(String(by(req)))}`;
    // Plan B when Redis is down: let people in. Being open for a while is
    // better than nobody being able to book.
    const [count, wait] = await tryRedis(
      (r) => r.eval(COUNT, 1, key, seconds),
      [0, 0],
    );
    if (count > limit * config.rateLimitFactor) {
      res.set("Retry-After", String(wait));
      throw new AppError(429, `Too many attempts. Try again in ${wait} s`);
    }
    next();
  };

module.exports = rateLimit;
