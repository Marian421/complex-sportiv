const bcrypt = require("bcrypt");
const request = require("supertest");
const app = require("../../app");
const pool = require("../../db");
const { outbox } = require("../../emails/sendEmail");

const resetData = async () => {
  await pool.query(
    "TRUNCATE users, fields, reservations, reset_password RESTART IDENTITY CASCADE",
  );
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
    delete: as("delete"),
  };
};

const createField = async (name = "Teren 1") => {
  const { rows } = await pool.query(
    "INSERT INTO fields (name, location, price_per_hour) VALUES ($1, 'Bacau', 100) RETURNING *",
    [name],
  );
  return rows[0];
};

const inDays = (days) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

module.exports = {
  app,
  pool,
  outbox,
  request,
  resetData,
  createUser,
  loginAs,
  createField,
  inDays,
};
