const { redis, tryRedis } = require("../redis");
const config = require("../config");
const { invalidate } = require("./cache");

const CHANNEL = `calendar-changed:${config.redisPrefix}`;

// Call after every committed change to a field's calendar. First the cache,
// then the news: whoever hears it and asks again must not get the old answer.
exports.changed = async (fieldId) => {
  await invalidate(`field:${fieldId}`);
  await tryRedis((r) => r.publish(CHANNEL, String(fieldId)));
};

// People looking at a field right now, connected to THIS copy of the API.
const viewers = new Map(); // fieldId -> Set of open responses
let subscriber;

// Each copy listens to Redis with one connection, however many viewers it has.
const listen = () => {
  if (subscriber) return;
  subscriber = redis.duplicate({
    enableOfflineQueue: true,
    commandTimeout: undefined,
    maxRetriesPerRequest: null,
  });
  subscriber.on("error", () => {}); // the main connection already logs it
  subscriber.on("message", (_, fieldId) => tell(viewers.get(fieldId)));
  // News sent while we were disconnected is lost, and so were the cache
  // updates. So treat every field that someone is watching as changed.
  subscriber.on("ready", async () => {
    for (const fieldId of [...viewers.keys()]) {
      await invalidate(`field:${fieldId}`);
      tell(viewers.get(fieldId));
    }
  });
  subscriber.subscribe(CHANNEL).catch(() => {});
};

const tell = (responses = []) => {
  for (const res of responses) res.write("data: changed\n\n");
};

exports.addViewer = (fieldId, res) => {
  listen();
  res.write(": connected\n\n"); // some proxies wait for the first bytes
  const key = String(fieldId);
  if (!viewers.has(key)) viewers.set(key, new Set());
  viewers.get(key).add(res);
  // Proxies close silent connections, so say something now and then
  const heartbeat = setInterval(() => res.write(": still here\n\n"), 25000);
  res.on("close", () => {
    clearInterval(heartbeat);
    viewers.get(key)?.delete(res);
    if (viewers.get(key)?.size === 0) viewers.delete(key);
  });
};

exports.close = () => {
  for (const responses of viewers.values()) {
    for (const res of responses) res.end(); // browsers reconnect by themselves
  }
  subscriber?.disconnect();
  subscriber = undefined;
};
