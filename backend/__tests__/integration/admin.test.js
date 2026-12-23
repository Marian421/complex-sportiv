const {
  app,
  pool,
  request,
  resetData,
  loginAs,
  createField,
  inDays,
} = require("../helpers/testApp");

beforeEach(resetData);
afterAll(() => pool.end());

test("admin routes refuse a normal user", async () => {
  const ana = await loginAs("ana");
  const field = await createField();
  const res = await ana
    .delete("/admin/delete-field")
    .send({ field_id: field.id });
  expect(res.status).toBe(403);
});

test("an admin adds a field with a picture that can be downloaded", async () => {
  const admin = await loginAs("admin", "admin");
  const png = Buffer.from("iVBORw0KGgo=", "base64");
  const res = await admin
    .post("/admin/add-field")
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

test("an admin books for a guest and sees it on that day", async () => {
  const admin = await loginAs("admin", "admin");
  const field = await createField();
  const date = inDays(2);
  const made = await admin.post("/admin/make-reservation").send({
    guest_name: "Ion Pop",
    guest_phone: "0712345678",
    fieldId: field.id,
    date,
    slotId: 2,
  });
  expect(made.status).toBe(201);
  const day = await admin.get(
    `/admin/see-reservations?fieldId=${field.id}&date=${date}`,
  );
  expect(day.body.find((s) => s.slot_id === 2).guest_name).toBe("Ion Pop");
});

test("an admin deletes a field", async () => {
  const admin = await loginAs("admin", "admin");
  const field = await createField();
  expect(
    (await admin.delete("/admin/delete-field").send({ field_id: field.id }))
      .status,
  ).toBe(200);
  expect((await request(app).get("/fields")).body).toEqual([]);
});
