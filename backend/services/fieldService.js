const { withTransaction } = require("../db");
const AppError = require("../errors");
const fields = require("../repositories/fields");
const reservations = require("../repositories/reservations");

const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
  weekday,
  opens: "10:00",
  closes: "22:00",
}));

exports.create = (field) =>
  withTransaction(async (db) => {
    const created = await fields.create(db, field);
    await fields.setHours(db, created.id, everyDay);
    return created;
  });

exports.remove = (id) =>
  withTransaction(async (db) => {
    if (!(await fields.lock(db, id)))
      throw new AppError(404, "Field not found");
    if (await reservations.hasUpcoming(db, id)) {
      throw new AppError(409, "This field still has upcoming bookings");
    }
    await fields.softDelete(db, id);
  });

// Existing bookings stay valid even if they fall outside the new hours.
exports.setHours = (id, hours) =>
  withTransaction(async (db) => {
    if (!(await fields.lock(db, id)))
      throw new AppError(404, "Field not found");
    await fields.setHours(db, id, hours);
  });
