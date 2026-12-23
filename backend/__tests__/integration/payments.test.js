const {
  closeAll,
  runJobs,
  sendWebhook,
  paidEvent,
  pay,
  pool,
  outbox,
  resetData,
  loginAs,
  createField,
  booking,
} = require("../helpers/testApp");
const paymentProvider = require("../../services/paymentProvider");
const reservationService = require("../../services/reservationService");

beforeEach(async () => {
  await resetData();
  jest.spyOn(paymentProvider, "refund").mockResolvedValue({});
});
afterEach(() => jest.restoreAllMocks());
afterAll(closeAll);

const hold = async (client, field, ...rest) =>
  client.post("/reservations").send(await booking(field, ...rest));
const letHoldRunOut = (id) =>
  pool.query(
    "UPDATE reservations SET hold_expires_at = now() - INTERVAL '1 second' WHERE id = $1",
    [id],
  );
const statusOf = async (id) => {
  const { rows } = await pool.query(
    `SELECT r.status, p.status AS payment FROM reservations r
     LEFT JOIN payments p ON p.reservation_id = r.id WHERE r.id = $1`,
    [id],
  );
  return [rows[0].status, rows[0].payment];
};

test("hold, pay, confirmed, one email", async () => {
  const ana = await loginAs("ana");
  const { body } = await hold(ana, await createField());
  await runJobs();
  expect(outbox).toHaveLength(0); // nothing is confirmed yet
  expect((await pay(body.id)).status).toBe(200);
  await runJobs();
  expect(await statusOf(body.id)).toEqual(["confirmed", "paid"]);
  expect(outbox).toHaveLength(1);
});

test("the same webhook 10 times at once counts once", async () => {
  const ana = await loginAs("ana");
  const { body } = await hold(ana, await createField());
  const event = await paidEvent(body.id);
  const all = await Promise.all(
    Array.from({ length: 10 }, () => sendWebhook(event)),
  );
  expect(all.every((r) => r.status === 200)).toBe(true);
  await runJobs();
  expect(outbox).toHaveLength(1);
});

test("forged, old or wrong webhooks change nothing", async () => {
  const ana = await loginAs("ana");
  const { body } = await hold(ana, await createField());
  const event = await paidEvent(body.id);
  expect((await sendWebhook(event, "guessed-secret")).status).toBe(401);
  expect((await sendWebhook(event, "test-secret", 600)).status).toBe(401);
  expect((await sendWebhook({ ...event, amount: "1.00" })).status).toBe(400);
  expect(await statusOf(body.id)).toEqual(["held", "pending"]);
});

test("a hold blocks others, and frees the time the second it runs out", async () => {
  const [ana, bogdan] = [await loginAs("ana"), await loginAs("bogdan")];
  const field = await createField();
  const { body } = await hold(ana, field);
  expect((await hold(bogdan, field)).status).toBe(409);
  await letHoldRunOut(body.id);
  expect((await hold(bogdan, field)).status).toBe(201);
  expect(await statusOf(body.id)).toEqual(["expired", "pending"]);
});

test("money that comes late still gets the time if nobody else took it", async () => {
  const ana = await loginAs("ana");
  const { body } = await hold(ana, await createField());
  await letHoldRunOut(body.id);
  await reservationService.expireHolds();
  await pay(body.id);
  expect(await statusOf(body.id)).toEqual(["confirmed", "paid"]);
});

test("money that comes too late is given back", async () => {
  const [ana, bogdan] = [await loginAs("ana"), await loginAs("bogdan")];
  const field = await createField();
  const { body } = await hold(ana, field);
  await letHoldRunOut(body.id);
  await hold(bogdan, field);
  await pay(body.id);
  expect(await statusOf(body.id)).toEqual(["expired", "refund_due"]);
  await runJobs();
  expect(await statusOf(body.id)).toEqual(["expired", "refunded"]);
  expect(paymentProvider.refund).toHaveBeenCalledTimes(1);
});

test("cancelling a paid booking refunds it, a hold just ends", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const paid = (await hold(ana, field, "12:00")).body;
  const held = (await hold(ana, field, "18:00")).body;
  await pay(paid.id);
  await ana.delete(`/reservations/${paid.id}`);
  await ana.delete(`/reservations/${held.id}`);
  await runJobs();
  expect(await statusOf(paid.id)).toEqual(["cancelled", "refunded"]);
  expect(await statusOf(held.id)).toEqual(["cancelled", "pending"]);
});

test("paying and cancelling at the same moment never loses the money", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  for (let round = 0; round < 10; round++) {
    const { body } = await hold(ana, field);
    const event = await paidEvent(body.id);
    await Promise.all([
      sendWebhook(event),
      ana.delete(`/reservations/${body.id}`),
    ]);
    await runJobs();
    expect(await statusOf(body.id)).toEqual(["cancelled", "refunded"]);
  }
});

test("nobody can hold the whole evening for free", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const all = await Promise.all(
    ["10:00", "12:00", "14:00", "16:00", "18:00"].map((time) =>
      hold(ana, field, time),
    ),
  );
  expect(all.map((r) => r.status).sort()).toEqual([201, 201, 201, 409, 409]);
});

test("the pay button: only the owner, and a broken provider keeps the hold", async () => {
  const [ana, bogdan] = [await loginAs("ana"), await loginAs("bogdan")];
  const { body } = await hold(ana, await createField());
  const checkout = jest
    .spyOn(paymentProvider, "createCheckout")
    .mockResolvedValue({ url: "http://pay" });
  expect((await bogdan.post(`/reservations/${body.id}/pay`)).status).toBe(404);
  expect((await ana.post(`/reservations/${body.id}/pay`)).body.url).toBe(
    "http://pay",
  );
  checkout.mockRejectedValue(new Error("down"));
  expect((await ana.post(`/reservations/${body.id}/pay`)).status).toBe(502);
  expect(await statusOf(body.id)).toEqual(["held", "pending"]);
});

test("an account with upcoming bookings can't be deleted", async () => {
  const ana = await loginAs("ana");
  const { body } = await hold(ana, await createField());
  expect((await ana.delete("/auth/delete-account")).status).toBe(409);
  await ana.delete(`/reservations/${body.id}`);
  expect((await ana.delete("/auth/delete-account")).status).toBe(200);
});
