const {
  app,
  closeAll,
  pool,
  request,
  resetData,
  loginAs,
  createField,
  booking,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(closeAll);

const times = (n, fn) =>
  Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
const statuses = (responses) => responses.map((r) => r.status).sort();
const countRows = async () =>
  Number((await pool.query("SELECT count(*) FROM reservations")).rows[0].count);

test("30 bookings at once for one time: one winner, 29 clean refusals", async () => {
  const people = [await loginAs("ana"), await loginAs("bogdan")];
  const body = await booking(await createField());
  const all = await times(30, (i) =>
    people[i % 2].post("/reservations").send(body),
  );
  expect(statuses(all)).toEqual([201, ...Array(29).fill(409)]);
  expect(await countRows()).toBe(1);
});

test("40 different overlapping bookings at once: whatever wins never overlaps", async () => {
  const people = [await loginAs("ana"), await loginAs("bogdan")];
  const field = await createField();
  const starts = [
    "16:00",
    "16:30",
    "17:00",
    "17:30",
    "18:00",
    "18:30",
    "19:00",
    "19:30",
  ];
  const bodies = await times(40, (i) =>
    booking(field, starts[i % 8], [60, 90, 120][i % 3]),
  );
  const all = await Promise.all(
    bodies.map((b, i) => people[i % 2].post("/reservations").send(b)),
  );
  expect(all.every((r) => [201, 409].includes(r.status))).toBe(true); // no 500s
  const { rows } = await pool.query(
    `SELECT count(*) FROM reservations a JOIN reservations b
     ON a.id < b.id AND a.during && b.during`,
  );
  expect(rows[0].count).toBe("0");
  expect(await countRows()).toBeGreaterThan(1);
});

test("the database itself refuses an overlap, even if the code forgets", async () => {
  const field = await createField();
  const insert = (from, to) =>
    pool.query(
      `INSERT INTO reservations (field_id, price, status, during)
       VALUES ($1, 1, 'confirmed', tstzrange($2, $3))`,
      [field.id, from, to],
    );
  await insert("2030-01-01T10:00Z", "2030-01-01T12:00Z");
  await expect(
    insert("2030-01-01T11:00Z", "2030-01-01T13:00Z"),
  ).rejects.toMatchObject({ code: "23P01" });
});

test("removing a field and booking it at once never leaves a booking on a removed field", async () => {
  const ana = await loginAs("ana");
  const admin = await loginAs("admin", "admin");
  for (let round = 0; round < 10; round++) {
    await pool.query("UPDATE reservations SET status = 'confirmed'"); // holds are limited
    const field = await createField(`Teren ${round}`);
    const body = await booking(field);
    const [booked, removed] = await Promise.all([
      ana.post("/reservations").send(body),
      admin.delete(`/admin/fields/${field.id}`),
    ]);
    expect([
      [201, 409],
      [404, 200],
    ]).toContainEqual([booked.status, removed.status]);
  }
});

test("the same request sent 5 times at once books once, answers 5 times", async () => {
  const ana = await loginAs("ana");
  const body = await booking(await createField());
  const all = await times(5, () =>
    ana.post("/reservations").set("Idempotency-Key", "abc").send(body),
  );
  expect(statuses(all)).toEqual([201, 201, 201, 201, 201]);
  expect(new Set(all.map((r) => r.body.id)).size).toBe(1);
  expect(await countRows()).toBe(1);
});

test("a key can't be reused for a different booking", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const book = async (time) =>
    ana
      .post("/reservations")
      .set("Idempotency-Key", "abc")
      .send(await booking(field, time));
  await book("12:00");
  expect((await book("15:00")).status).toBe(422);
});

test("a refused booking doesn't burn the key", async () => {
  const ana = await loginAs("ana");
  const bogdan = await loginAs("bogdan");
  const body = await booking(await createField());
  const taken = await bogdan.post("/reservations").send(body);
  const attempt = () =>
    ana.post("/reservations").set("Idempotency-Key", "abc").send(body);
  expect((await attempt()).status).toBe(409);
  await bogdan.delete(`/reservations/${taken.body.id}`);
  expect((await attempt()).status).toBe(201);
});

test("two registrations at once with one email: one account", async () => {
  const ana = { name: "Ana", email: "ana@example.com", password: "password1" };
  const all = await times(5, () =>
    request(app).post("/auth/register").send(ana),
  );
  expect(statuses(all)).toEqual([201, 409, 409, 409, 409]);
});

test("booking a field that doesn't exist is a 404", async () => {
  const ana = await loginAs("ana");
  const res = await ana.post("/reservations").send(await booking({ id: 999 }));
  expect(res.status).toBe(404);
});
