const crypto = require("crypto");
const { once } = require("events");
const bcrypt = require("bcrypt");
const request = require("supertest");
const app = require("../../app");
const pool = require("../../db");
const outboxTable = require("../../repositories/outbox");
const jobs = require("../../services/jobs");
const { redis } = require("../../redis");
const { outbox } = require("../../emails/sendEmail");

const resetData = async () => {
  await pool.query(
    "TRUNCATE users, fields, reservations, reset_password, webhook_events, outbox RESTART IDENTITY CASCADE",
  );
  if (redis.status !== "ready") await once(redis, "ready");
  await redis.flushdb();
  outbox.length = 0;
};

const createUser = async (name, role = "user") => {
  const email = `${name}@example.com`;
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id",
    [name, email, await bcrypt.hash("password1", 4), role],
  );
  return { id: rows[0].id, email };
};

// A client that logged in through the real endpoint and keeps its cookie.
const loginAs = async (name, role) => {
  const user = await createUser(name, role);
  const res = await request(app)
    .post("/auth/login")
    .send({ email: user.email, password: "password1" });
  const cookie = res.headers["set-cookie"]
    .map((c) => c.split(";")[0])
    .join("; ");
  const as = (method) => (url) =>
    request(app)[method](url).set("Cookie", cookie);
  return {
    ...user,
    cookie,
    get: as("get"),
    post: as("post"),
    put: as("put"),
    delete: as("delete"),
  };
};

const createField = async (
  name = "Teren 1",
  opens = "10:00",
  closes = "22:00",
) => {
  const { rows } = await pool.query(
    "INSERT INTO fields (name, location, price_per_hour) VALUES ($1, 'Bacau', 100) RETURNING *",
    [name],
  );
  await pool.query(
    "INSERT INTO opening_hours SELECT $1, d, $2, $3 FROM generate_series(1, 7) d",
    [rows[0].id, opens, closes],
  );
  return rows[0];
};

const inDays = (days) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

// The exact moment a clock in Bacau shows this time, that many days from now.
const at = async (days, time) => {
  const { rows } = await pool.query(
    "SELECT ($1::date + $2::time) AT TIME ZONE 'Europe/Bucharest' AS moment",
    [inDays(days), time],
  );
  return rows[0].moment.toISOString();
};

const booking = async (field, time = "18:00", minutes = 90, days = 2) => ({
  fieldId: field.id,
  startsAt: await at(days, time),
  minutes,
});

// What the payment company sends us when someone has paid.
const sendWebhook = (event, secret = "test-secret", age = 0) => {
  const body = JSON.stringify(event);
  const time = Math.floor(Date.now() / 1000) - age;
  const mac = crypto
    .createHmac("sha256", secret)
    .update(`${time}.${body}`)
    .digest("hex");
  return request(app)
    .post("/webhooks/payments")
    .set("Content-Type", "application/json")
    .set("Payment-Signature", `t=${time},v1=${mac}`)
    .send(body);
};

const paidEvent = async (reservationId) => {
  const { rows } = await pool.query(
    "SELECT id, amount FROM payments WHERE reservation_id = $1",
    [reservationId],
  );
  return {
    id: `evt_${crypto.randomUUID()}`,
    type: "payment.paid",
    paymentId: rows[0].id,
    amount: rows[0].amount,
  };
};

const pay = async (reservationId) =>
  sendWebhook(await paidEvent(reservationId));

// What the worker would do, without the queue in between.
const runJobs = async () => {
  for (const { id } of await outboxTable.allWaiting()) await jobs.perform(id);
};

const closeAll = async () => {
  redis.disconnect();
  await pool.end();
};

module.exports = {
  redis,
  closeAll,
  runJobs,
  sendWebhook,
  paidEvent,
  pay,
  app,
  pool,
  outbox,
  request,
  resetData,
  createUser,
  loginAs,
  createField,
  inDays,
  at,
  booking,
};
