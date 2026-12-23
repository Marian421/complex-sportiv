const {
  app,
  closeAll,
  runJobs,
  pay,
  pool,
  outbox,
  request,
  resetData,
  loginAs,
  createField,
  inDays,
  at,
  booking,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(closeAll);

const book = async (client, ...args) =>
  client.post("/reservations").send(await booking(...args));
const freeStarts = async (field, minutes, date = inDays(2)) => {
  const res = await request(app).get(
    `/fields/${field.id}/availability?date=${date}&minutes=${minutes}`,
  );
  return res.body.filter((s) => s.available).map((s) => s.starts_at);
};

test("a booking lands in my history with its total price, and by email", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const { status, body } = await book(ana, field, "18:00", 90);
  expect([status, body.status]).toEqual([201, "held"]);
  await pay(body.id);
  const [mine] = (await ana.get("/reservations")).body;
  expect(mine).toMatchObject({
    field_name: "Teren 1",
    price: "150.00",
    status: "confirmed",
    payment_status: "paid",
    starts_at: await at(2, "18:00"),
    ends_at: await at(2, "19:30"),
  });
  await runJobs();
  expect(outbox[0].to).toBe(ana.email);
  expect(outbox[0].text).toContain("18:00-19:30"); // local time, not UTC
});

test("availability: starts that would touch the booking are gone, the rest stay", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const before = await freeStarts(field, 60);
  expect(before).toHaveLength(23); // 10:00 ... 21:00
  await book(ana, field, "18:00", 90);
  const after = await freeStarts(field, 60);
  const gone = before.filter((s) => !after.includes(s));
  expect(gone).toEqual(
    await Promise.all(
      ["17:30", "18:00", "18:30", "19:00"].map((t) => at(2, t)),
    ),
  );
});

test("overlap is refused, back to back is fine", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  await book(ana, field, "18:00", 90);
  expect((await book(ana, field, "19:00", 60)).status).toBe(409);
  expect((await book(ana, field, "17:00", 120)).status).toBe(409);
  expect((await book(ana, field, "19:30", 60)).status).toBe(201);
  expect((await book(ana, field, "17:00", 60)).status).toBe(201);
});

test.each([
  ["before opening", "09:30", 60],
  ["running past closing", "21:30", 60],
  ["not on the half hour", "18:10", 60],
])("%s is refused", async (_, time, minutes) => {
  const ana = await loginAs("ana");
  expect((await book(ana, await createField(), time, minutes)).status).toBe(
    400,
  );
});

test("a field that closes at midnight can be booked until midnight", async () => {
  const ana = await loginAs("ana");
  const field = await createField("Late", "10:00", "24:00");
  expect((await book(ana, field, "23:00", 60)).status).toBe(201);
  expect((await book(ana, field, "23:30", 60)).status).toBe(400);
});

test("the past and the far future are refused", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  expect((await book(ana, field, "18:00", 60, -1)).status).toBe(400);
  expect((await book(ana, field, "18:00", 60, 90)).status).toBe(400);
});

test("10:00 is 08:00 UTC in winter and 07:00 UTC in summer", async () => {
  const field = await createField();
  const first = async (date) =>
    (await request(app).get(`/fields/${field.id}/availability?date=${date}`))
      .body[0].starts_at;
  expect(await first("2030-01-15")).toBe("2030-01-15T08:00:00.000Z");
  expect(await first("2030-07-15")).toBe("2030-07-15T07:00:00.000Z");
});

test.each(["abc", "infinity", "2027-02-31"])(
  "date %s is a 400, not a crash",
  async (date) => {
    const field = await createField();
    expect(
      (await request(app).get(`/fields/${field.id}/availability?date=${date}`))
        .status,
    ).toBe(400);
  },
);

test("I can cancel my booking, but not someone else's", async () => {
  const ana = await loginAs("ana");
  const bogdan = await loginAs("bogdan");
  const { id } = (await book(ana, await createField())).body;
  expect((await bogdan.delete(`/reservations/${id}`)).status).toBe(404);
  expect((await ana.get("/reservations")).body).toHaveLength(1);
  expect((await ana.delete(`/reservations/${id}`)).status).toBe(200);
  const [mine] = (await ana.get("/reservations")).body;
  expect(mine.status).toBe("cancelled");
});

test("cancelling less than 30 minutes before the start is refused", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const { rows } = await pool.query(
    `INSERT INTO reservations (user_id, field_id, price, status, during)
     VALUES ($1, $2, 1, 'confirmed', tstzrange(now() + INTERVAL '20 minutes', now() + INTERVAL '80 minutes'))
     RETURNING id`,
    [ana.id, field.id],
  );
  expect((await ana.delete(`/reservations/${rows[0].id}`)).status).toBe(400);
});

test("the night the clocks change, every half hour is offered exactly once", async () => {
  const field = await createField("Night", "00:00", "06:00");
  const starts = async (date) => {
    const res = await request(app).get(
      `/fields/${field.id}/availability?date=${date}&minutes=60`,
    );
    return res.body.map((s) => s.starts_at);
  };
  const [spring, autumn] = [
    await starts("2027-03-28"),
    await starts("2026-10-25"),
  ];
  expect(new Set(spring).size).toBe(spring.length);
  expect(spring).toHaveLength(9); // that night has 5 hours
  expect(autumn).toHaveLength(13); // and this one 7
});
