const { withTransaction } = require("../db");
const AppError = require("../errors");
const fields = require("../repositories/fields");
const reservations = require("../repositories/reservations");

const { cached, invalidate } = require("./cache");
const calendar = require("./calendar");

const { MAX_DAYS_AHEAD } = require("../utils/bookingRules");

const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
  weekday,
  opens: "10:00",
  closes: "22:00",
}));

exports.list = () => cached("fields", "all", 60, fields.findAll);

exports.availability = (id, date, minutes) =>
  cached(`field:${id}`, `${date}:${minutes}`, 30, () =>
    fields.availability(id, date, minutes, MAX_DAYS_AHEAD),
  );

exports.create = async (field) => {
  const result = await withTransaction(async (db) => {
    const created = await fields.create(db, field);
    await fields.setHours(db, created.id, everyDay);
    return created;
  });
  await invalidate("fields");
  return result;
};

exports.remove = async (id) => {
  await withTransaction(async (db) => {
    if (!(await fields.lock(db, id)))
      throw new AppError(404, "Field not found");
    if (await reservations.hasUpcoming(db, id)) {
      throw new AppError(409, "This field still has upcoming bookings");
    }
    await fields.softDelete(db, id);
  });
  await invalidate("fields");
  await calendar.changed(id);
};

// Existing bookings stay valid even if they fall outside the new hours.
exports.setHours = async (id, hours) => {
  await withTransaction(async (db) => {
    if (!(await fields.lock(db, id)))
      throw new AppError(404, "Field not found");
    await fields.setHours(db, id, hours);
  });
  await calendar.changed(id);
};
