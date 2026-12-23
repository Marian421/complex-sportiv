const {
  app,
  pool,
  outbox,
  request,
  resetData,
  loginAs,
  createField,
  inDays,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(() => pool.end());

const date = inDays(1);
const times = (n, fn) =>
  Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
const statuses = (responses) => responses.map((r) => r.status).sort();
const countRows = async () =>
  Number((await pool.query("SELECT count(*) FROM reservations")).rows[0].count);

test("30 bookings at once for one slot: one winner, 29 clean refusals", async () => {
  const people = [await loginAs("ana"), await loginAs("bogdan")];
  const field = await createField();
  const all = await times(30, (i) =>
    people[i % 2].post(`/fields/book/${field.id}/1?date=${date}`),
  );
  expect(statuses(all)).toEqual([201, ...Array(29).fill(409)]);
  expect(await countRows()).toBe(1);
});

test("an admin and a customer can't both get the slot", async () => {
  const ana = await loginAs("ana");
  const admin = await loginAs("admin", "admin");
  const field = await createField();
  const guest = {
    guest_name: "Ion Pop",
    guest_phone: "0712345678",
    fieldId: field.id,
    date,
    slotId: 1,
  };
  const all = await Promise.all([
    ana.post(`/fields/book/${field.id}/1?date=${date}`),
    admin.post("/admin/make-reservation").send(guest),
  ]);
  expect(statuses(all)).toEqual([201, 409]);
});

test("the same request sent 5 times at once books once, answers 5 times", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const all = await times(5, () =>
    ana
      .post(`/fields/book/${field.id}/1?date=${date}`)
      .set("Idempotency-Key", "abc"),
  );
  expect(statuses(all)).toEqual([201, 201, 201, 201, 201]);
  expect(new Set(all.map((r) => r.body.id)).size).toBe(1);
  expect(await countRows()).toBe(1);
  expect(outbox).toHaveLength(1);
});

test("a key can't be reused for a different booking", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const book = (slot) =>
    ana
      .post(`/fields/book/${field.id}/${slot}?date=${date}`)
      .set("Idempotency-Key", "abc");
  await book(1);
  expect((await book(2)).status).toBe(422);
});

test("a refused booking doesn't burn the key", async () => {
  const ana = await loginAs("ana");
  const bogdan = await loginAs("bogdan");
  const field = await createField();
  const taken = await bogdan.post(`/fields/book/${field.id}/1?date=${date}`);
  const attempt = () =>
    ana
      .post(`/fields/book/${field.id}/1?date=${date}`)
      .set("Idempotency-Key", "abc");
  expect((await attempt()).status).toBe(409);
  await bogdan.delete(`/fields/cancel-reservation/${taken.body.id}`);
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
  expect((await ana.post(`/fields/book/999/1?date=${date}`)).status).toBe(404);
});
