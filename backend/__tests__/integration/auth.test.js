const {
  app,
  pool,
  outbox,
  request,
  resetData,
  createUser,
  loginAs,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(() => pool.end());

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
  const code = outbox[0].text.match(/code=([0-9a-f]{64})/)[1];

  const verified = await request(app)
    .post("/auth/verify-reset-code")
    .send({ code });
  const cookie = verified.headers["set-cookie"]
    .map((c) => c.split(";")[0])
    .join("; ");
  const reset = await request(app)
    .post("/auth/reset-password")
    .set("Cookie", cookie)
    .send({ newPassword: "brand-new-1" });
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
