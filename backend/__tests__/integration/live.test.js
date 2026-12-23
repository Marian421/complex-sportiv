const {
  app,
  closeAll,
  request,
  resetData,
  loginAs,
  createField,
  booking,
  redis,
} = require("../helpers/testApp");
const calendar = require("../../services/calendar");
const lifecycle = require("../../lifecycle");

let server, base;
beforeAll((done) => {
  server = app.listen(0, () => {
    base = `http://localhost:${server.address().port}`;
    done();
  });
});
beforeEach(resetData);
afterAll(async () => {
  calendar.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await closeAll();
});

// Opens the live connection and gives back a function that waits for news.
const watch = async (field) => {
  const stop = new AbortController();
  const res = await fetch(`${base}/fields/${field.id}/events`, {
    signal: stop.signal,
  });
  const reader = res.body.getReader();
  let pending; // a read that timed out still gets the next message: keep it
  const next = async (ms = 2000) => {
    pending ??= reader.read();
    const timer = new Promise((r) => setTimeout(r, ms, "timeout"));
    const result = await Promise.race([pending, timer]);
    if (result === "timeout") return undefined;
    pending = undefined;
    return new TextDecoder().decode(result.value);
  };
  return { next, stop: () => stop.abort() };
};
const subscribed = async () => {
  const count = async () =>
    (
      await redis.pubsub(
        "NUMSUB",
        `calendar-changed:${process.env.REDIS_PREFIX}`,
      )
    )[1];
  while (!Number(await count())) await new Promise((r) => setTimeout(r, 10));
};

test("someone looking at a field hears about a booking, others don't", async () => {
  const ana = await loginAs("ana");
  const [field, other] = [await createField(), await createField("Other")];
  const viewer = await watch(field);
  await subscribed();
  while (await viewer.next(100)); // the greeting, and "look again" if any
  const elsewhere = await watch(other);
  while (await elsewhere.next(100));
  await ana.post("/reservations").send(await booking(field));
  expect(await viewer.next()).toBe("data: changed\n\n");
  expect(await elsewhere.next(150)).toBeUndefined();
  viewer.stop();
  elsewhere.stop();
});

test("while stopping: alive but not ready", async () => {
  expect((await request(app).get("/readyz")).status).toBe(200);
  lifecycle.stopping = true;
  expect((await request(app).get("/readyz")).status).toBe(503);
  expect((await request(app).get("/healthz")).status).toBe(200);
  lifecycle.stopping = false;
});
