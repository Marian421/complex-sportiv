const {
  app,
  closeAll,
  runJobs,
  pool,
  outbox,
  request,
  resetData,
  createUser,
  loginAs,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(closeAll);

const ana = { name: "Ana", email: "ana@example.com", password: "password1" };

test("register, log in, read my profile, log out", async () => {
  const client = request.agent(app);
  const created = await client.post("/auth/register").send(ana);
  expect(created.body).toMatchObject({ name: "Ana", role: "user" });
  expect(created.body.password).toBeUndefined();

  const loggedIn = await client
    .post("/auth/login")
    .send({ email: ana.email, password: ana.password });
  expect(loggedIn.status).toBe(200);
  expect(loggedIn.headers["set-cookie"][0]).toMatch(/HttpOnly/);

  // supertest drops Secure cookies on plain http, so pass it by hand
  const cookie = loggedIn.headers["set-cookie"][0].split(";")[0];
  const me = await client.get("/auth/me").set("Cookie", cookie);
  expect(me.body.email).toBe(ana.email);
  const out = await client.post("/auth/logout").set("Cookie", cookie);
  expect(out.headers["set-cookie"][0]).toMatch(
    /^token=;.*Expires=Thu, 01 Jan 1970/,
  );
});

test("registering the same email twice is refused", async () => {
  await request(app).post("/auth/register").send(ana);
  const again = await request(app).post("/auth/register").send(ana);
  expect(again.status).toBe(409);
});

test("wrong password is refused", async () => {
  await createUser("ana");
  const res = await request(app)
    .post("/auth/login")
    .send({ email: ana.email, password: "nope" });
  expect(res.status).toBe(401);
});

test("private routes need a login", async () => {
  expect((await request(app).get("/auth/me")).status).toBe(401);
});

test("the profile is the logged-in user's", async () => {
  const client = await loginAs("ana");
  const me = await client.get("/auth/me");
  expect(me.body).toEqual({
    id: client.id,
    name: "ana",
    email: client.email,
    role: "user",
  });
});

test("a reset link arrives by email and changes the password", async () => {
  await createUser("ana");
  await request(app).post("/auth/reset").send({ email: ana.email });
  await runJobs();
  const code = outbox[0].text.match(/code=([0-9a-f]{64})/)[1];

  const verified = await request(app)
    .post("/auth/verify-reset-code")
    .send({ code });
  expect(verified.status).toBe(200);
  expect(verified.headers["set-cookie"]).toBeUndefined(); // a link is not a login

  const useLink = (newPassword) =>
    request(app).post("/auth/reset-password").send({ code, newPassword });
  const reset = await useLink("brand-new-1");
  expect((await useLink("another-one")).status).toBe(404); // works once
  expect(reset.status).toBe(200);

  const login = (password) =>
    request(app).post("/auth/login").send({ email: ana.email, password });
  expect((await login("password1")).status).toBe(401);
  expect((await login("brand-new-1")).status).toBe(200);
});

test("a deleted account can no longer log in", async () => {
  const client = await loginAs("ana");
  expect((await client.delete("/auth/delete-account")).status).toBe(200);
  const res = await request(app)
    .post("/auth/login")
    .send({ email: ana.email, password: "password1" });
  expect(res.status).toBe(401);
});

test("login gives no hint about which emails have an account", async () => {
  await createUser("ana");
  const attempt = (email) =>
    request(app).post("/auth/login").send({ email, password: "wrong-one" });
  const known = await attempt("ana@example.com");
  const unknown = await attempt("nobody@example.com");
  expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
});

test("a reset for an unknown email looks the same and sends nothing", async () => {
  await createUser("ana");
  const known = await request(app)
    .post("/auth/reset")
    .send({ email: ana.email });
  await runJobs();
  outbox.length = 0;
  const unknown = await request(app)
    .post("/auth/reset")
    .send({ email: "x@example.com" });
  await runJobs();
  expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
  expect(outbox).toEqual([]);
});

test("reset codes are not readable in the database", async () => {
  await createUser("ana");
  await request(app).post("/auth/reset").send({ email: ana.email });
  await runJobs();
  const { rows } = await pool.query("SELECT code FROM reset_password");
  expect(outbox[0].text).not.toContain(rows[0].code);
});

test("another website can't use my cookie", async () => {
  const client = await loginAs("ana");
  const res = await client
    .delete("/auth/delete-account")
    .set("Origin", "https://evil.example");
  expect(res.status).toBe(403);
  expect((await client.get("/auth/me")).status).toBe(200);
});
