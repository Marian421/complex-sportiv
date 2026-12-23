const { once } = require("events");
const {
  app,
  closeAll,
  runJobs,
  pool,
  redis,
  request,
  resetData,
  loginAs,
  createUser,
  createField,
  inDays,
  booking,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(closeAll);

const freeCount = async (field) => {
  const res = await request(app).get(
    `/fields/${field.id}/availability?date=${inDays(2)}&minutes=60`,
  );
  return res.body.filter((s) => s.available).length;
};

describe("availability cache", () => {
  test("a second look doesn't touch Postgres", async () => {
    const field = await createField();
    await freeCount(field);
    const spy = jest.spyOn(pool, "query");
    expect(await freeCount(field)).toBe(23);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test("50 people at once on a cold cache cause one query", async () => {
    const field = await createField();
    const spy = jest.spyOn(pool, "query");
    await Promise.all(Array.from({ length: 50 }, () => freeCount(field)));
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test("booking and cancelling show up immediately", async () => {
    const ana = await loginAs("ana");
    const field = await createField();
    expect(await freeCount(field)).toBe(23);
    const { id } = (
      await ana.post("/reservations").send(await booking(field, "18:00", 60))
    ).body;
    expect(await freeCount(field)).toBe(20);
    await ana.delete(`/reservations/${id}`);
    expect(await freeCount(field)).toBe(23);
  });

  test("a slow reader can't overwrite the cache with old data", async () => {
    const { cached, invalidate } = require("../../services/cache");
    let finish;
    const slow = cached("t", "x", 30, () => new Promise((r) => (finish = r)));
    while (!finish) await new Promise((r) => setTimeout(r, 5));
    await invalidate("t"); // the data changes while the reader is still busy
    finish("old");
    await slow;
    expect(await cached("t", "x", 30, async () => "new")).toBe("new");
  });
});

describe("logins", () => {
  test("a login that started before a password reset doesn't survive it", async () => {
    const bcrypt = require("bcrypt");
    const ana = await createUser("ana");
    const real = bcrypt.compare;
    bcrypt.compare = async (...args) => {
      const matches = await real(...args); // old password: correct
      await pool.query("UPDATE users SET password = 'changed' WHERE id = $1", [
        ana.id,
      ]);
      return matches;
    };
    const res = await request(app)
      .post("/auth/login")
      .send({ email: ana.email, password: "password1" });
    bcrypt.compare = real;
    expect(res.status).toBe(401);
  });

  test("a slow request can't bring a logged-out session back", async () => {
    const sessions = require("../../repositories/sessions");
    const ana = await loginAs("ana");
    const real = sessions.findUser;
    sessions.findUser = async (hash) => {
      const user = await real(hash);
      sessions.findUser = real;
      await ana.post("/auth/logout"); // while the first request is still busy
      return user;
    };
    await redis.flushdb();
    await me(ana.cookie);
    expect((await me(ana.cookie)).status).toBe(401);
  });

  const me = (cookie) => request(app).get("/auth/me").set("Cookie", cookie);

  test("after logout the cookie is worthless, even if someone copied it", async () => {
    const ana = await loginAs("ana");
    expect((await me(ana.cookie)).status).toBe(200);
    await ana.post("/auth/logout");
    expect((await me(ana.cookie)).status).toBe(401);
  });

  test("a password reset logs out every device", async () => {
    const { outbox } = require("../helpers/testApp");
    const ana = await loginAs("ana");
    await ana.get("/auth/me");
    await request(app).post("/auth/reset").send({ email: ana.email });
    await runJobs();
    const code = outbox[0].text.match(/code=([0-9a-f]{64})/)[1];
    await request(app)
      .post("/auth/reset-password")
      .send({ code, newPassword: "brand-new-1" });
    expect((await me(ana.cookie)).status).toBe(401);
  });

  test("the 11th wrong password is stopped, other people aren't", async () => {
    await createUser("ana");
    await createUser("bogdan");
    const attempt = (name, password) =>
      request(app)
        .post("/auth/login")
        .send({ email: `${name}@example.com`, password });
    for (let i = 0; i < 10; i++)
      expect((await attempt("ana", "wrong")).status).toBe(401);
    const stopped = await attempt("ana", "password1");
    expect(stopped.status).toBe(429);
    expect(Number(stopped.headers["retry-after"])).toBeGreaterThan(0);
    expect((await attempt("bogdan", "password1")).status).toBe(200);
  });
});

test("with Redis down you can still log in, look, book and log out", async () => {
  const field = await createField();
  redis.disconnect();
  try {
    const ana = await loginAs("ana");
    expect(await freeCount(field)).toBe(23);
    expect(
      (await ana.post("/reservations").send(await booking(field, "18:00", 60)))
        .status,
    ).toBe(201);
    expect(await freeCount(field)).toBe(20);
    await ana.post("/auth/logout");
    expect((await ana.get("/auth/me")).status).toBe(401);
  } finally {
    redis.connect();
    await once(redis, "ready");
  }
});
