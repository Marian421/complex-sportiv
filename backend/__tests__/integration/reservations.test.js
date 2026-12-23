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

const tomorrow = inDays(1);
const book = (client, field, slot = 1, date = tomorrow) =>
  client.post(`/fields/book/${field.id}/${slot}?date=${date}`);

test("a booked slot shows as taken and lands in my history", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  expect((await book(ana, field)).status).toBe(201);

  const slots = await request(app).get(
    `/fields/${field.id}/availability?date=${tomorrow}`,
  );
  expect(slots.body.filter((s) => s.isbooked).map((s) => s.slot_id)).toEqual([
    1,
  ]);

  const history = await ana.get("/fields/reservations-history");
  expect(history.body).toHaveLength(1);
  expect(history.body[0].field_name).toBe("Teren 1");
  expect(outbox[0].to).toBe(ana.email);
});

test("the same slot can't be booked twice, one after the other", async () => {
  const ana = await loginAs("ana");
  const bogdan = await loginAs("bogdan");
  const field = await createField();
  await book(ana, field);
  expect((await book(bogdan, field)).status).toBe(409);
});

test("I can cancel my booking", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  await book(ana, field);
  const [{ id }] = (await ana.get("/fields/reservations-history")).body;
  expect((await ana.delete(`/fields/cancel-reservation/${id}`)).status).toBe(
    200,
  );
  expect((await ana.get("/fields/reservations-history")).body).toEqual([]);
});

test("I can't cancel someone else's booking", async () => {
  const ana = await loginAs("ana");
  const bogdan = await loginAs("bogdan");
  const { id } = (await book(ana, await createField())).body;
  expect((await bogdan.delete(`/fields/cancel-reservation/${id}`)).status).toBe(
    404,
  );
  expect((await ana.get("/fields/reservations-history")).body).toHaveLength(1);
});
