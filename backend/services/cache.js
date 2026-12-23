const { cache } = require("../observability/metrics");
const { tryRedis } = require("../redis");

// Values belong to a group (for example "field:3"). Each group has a version
// number, and the version is part of every key:
//
//   cache:field:3:v7:2026-12-29:90
//
// To throw away a whole group we only raise its version. Old keys are never
// read again and disappear by themselves when their time runs out.
const versionKey = (group) => `cache:${group}:version`;

const loading = new Map(); // key -> the load already running in this process

exports.cached = async (group, name, ttlSeconds, load) => {
  // Read the version BEFORE the database. If the data changes while we load,
  // our now outdated result is saved under the old version, where nobody looks.
  const version = await tryRedis((r) =>
    r.get(versionKey(group)).then((v) => v ?? "0"),
  );
  const key = `cache:${group}:v${version}:${name}`;

  if (version !== undefined) {
    const hit = await tryRedis((r) => r.get(key));
    if (hit) {
      cache.inc({ result: "hit" });
      return JSON.parse(hit);
    }
  }
  cache.inc({ result: version === undefined ? "no_redis" : "miss" });

  // 100 people asking for the same missing value cause one query, not 100.
  if (!loading.has(key)) {
    const work = load()
      .then(async (value) => {
        if (version !== undefined) {
          await tryRedis((r) =>
            r.set(key, JSON.stringify(value), "EX", ttlSeconds),
          );
        }
        return value;
      })
      .finally(() => loading.delete(key));
    loading.set(key, work);
  }
  return loading.get(key);
};

// Call it after the transaction has committed, never before.
exports.invalidate = (group) => tryRedis((r) => r.incr(versionKey(group)));
