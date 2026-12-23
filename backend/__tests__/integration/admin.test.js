const {
  app,
  pool,
  request,
  resetData,
  loginAs,
  createField,
  inDays,
  booking,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(() => pool.end());

test("admin routes refuse a normal user", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  expect((await ana.delete(`/admin/fields/${field.id}`)).status).toBe(403);
});

test("an admin adds a field with a picture that can be downloaded", async () => {
  const admin = await loginAs("admin", "admin");
  const png = Buffer.from("iVBORw0KGgo=", "base64");
  const res = await admin
    .post("/admin/fields")
    .field({
      name: "Teren 3",
      description: "",
      location: "Bacau",
      price_per_hour: "90",
    })
    .attach("image", png, { filename: "a.png", contentType: "image/png" });
  expect(res.status).toBe(201);
  const image = await request(app).get(res.body.image_path.replace("/api", ""));
  expect(image.status).toBe(200);
});

const guest = { guestName: "Ion Pop", guestPhone: "0712345678" };

test("an admin books for a guest and sees it on that day", async () => {
  const admin = await loginAs("admin", "admin");
  const field = await createField();
  const made = await admin
    .post("/admin/reservations")
    .send({ ...guest, ...(await booking(field)) });
  expect(made.status).toBe(201);
  const day = (n) =>
    admin.get(`/admin/reservations?fieldId=${field.id}&date=${inDays(n)}`);
  expect((await day(2)).body[0].guest_name).toBe("Ion Pop");
  expect((await day(3)).body).toEqual([]);
});

test("a field with upcoming bookings can't be removed, an empty one can", async () => {
  const admin = await loginAs("admin", "admin");
  const [busy, empty] = [await createField("Busy"), await createField("Empty")];
  await admin
    .post("/admin/reservations")
    .send({ ...guest, ...(await booking(busy)) });
  expect((await admin.delete(`/admin/fields/${busy.id}`)).status).toBe(409);
  expect((await admin.delete(`/admin/fields/${empty.id}`)).status).toBe(200);
  expect((await request(app).get("/fields")).body.map((f) => f.name)).toEqual([
    "Busy",
  ]);
});

test("new opening hours decide what can be booked", async () => {
  const admin = await loginAs("admin", "admin");
  const field = await createField();
  const saved = await admin
    .put(`/admin/fields/${field.id}/hours`)
    .send({ hours: [] });
  expect(saved.status).toBe(200);
  const res = await admin
    .post("/admin/reservations")
    .send({ ...guest, ...(await booking(field)) });
  expect(res.status).toBe(400);
});

test("an admin who booked for guests can still delete the account", async () => {
  const admin = await loginAs("admin", "admin");
  await admin
    .post("/admin/reservations")
    .send({ ...guest, ...(await booking(await createField())) });
  expect((await admin.delete("/auth/delete-account")).status).toBe(200);
});
