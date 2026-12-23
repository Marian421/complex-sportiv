const {
  closeAll,
  pay,
  pool,
  outbox,
  redis,
  resetData,
  loginAs,
  createField,
  booking,
} = require("../helpers/testApp");
const jobs = require("../../services/jobs");
const startWorker = require("../../worker");

beforeEach(resetData);
afterAll(closeAll);

const until = async (check) => {
  const deadline = Date.now() + 5000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error("Waited too long");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};
const row = async () => (await pool.query("SELECT * FROM outbox")).rows[0];
const fast = { backoff: 5, pollEvery: 20 };

const bookOnce = async () => {
  const ana = await loginAs("ana");
  const res = await ana
    .post("/reservations")
    .send(await booking(await createField()));
  expect(res.status).toBe(201);
  await pay(res.body.id);
};

test("the worker sends the email through the queue", async () => {
  await bookOnce();
  const stop = startWorker(fast);
  await until(async () => (await row()).done_at);
  await stop();
  expect(outbox).toHaveLength(1);
});

test("two workers side by side still send one email per booking", async () => {
  await bookOnce();
  const stops = [startWorker(fast), startWorker(fast)];
  await until(async () => (await row()).done_at);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await Promise.all(stops.map((stop) => stop()));
  expect(outbox).toHaveLength(1);
});

test("a failing job is retried until it works", async () => {
  await bookOnce();
  const real = jobs.perform;
  let calls = 0;
  jobs.perform = async (id) => {
    if (++calls < 3) throw new Error("mail server down");
    return real(id);
  };
  const stop = startWorker(fast);
  await until(async () => (await row()).done_at);
  await stop();
  jobs.perform = real;
  expect(calls).toBe(3);
});

test("a job that never works is parked with its error, and can be retried", async () => {
  await pool.query(
    `INSERT INTO outbox (type, payload) VALUES ('nonsense', '{}')`,
  );
  const stop = startWorker(fast);
  await until(async () => (await row()).failed_at);
  await stop();
  expect((await row()).last_error).toBe("Unknown job type nonsense");
  expect(await require("../../repositories/outbox").retryFailed()).toBe(1);
});

test("jobs survive Redis losing everything", async () => {
  await bookOnce();
  await pool.query(
    "UPDATE outbox SET enqueued_at = now() - INTERVAL '6 minutes'",
  );
  await redis.flushdb(); // the queue is gone, the outbox row is not
  const stop = startWorker(fast);
  await until(async () => (await row()).done_at);
  await stop();
  expect(outbox).toHaveLength(1);
});

test("a reset link still arrives when the first attempt to send it fails", async () => {
  const { createUser } = require("../helpers/testApp");
  const sendEmail = require("../../emails/sendEmail");
  const { email } = await createUser("ana");
  await pool.query(
    "INSERT INTO outbox (type, payload) VALUES ('password-reset', $1)",
    [JSON.stringify({ email })],
  );
  const realPush = sendEmail.outbox.push;
  let first = true;
  sendEmail.outbox.push = function (...args) {
    if (first) {
      first = false;
      throw new Error("mail server down");
    }
    return realPush.apply(this, args);
  };
  const stop = startWorker(fast);
  await until(async () => (await row()).done_at);
  await stop();
  delete sendEmail.outbox.push;
  expect(outbox).toHaveLength(1);
});
