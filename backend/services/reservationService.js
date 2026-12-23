const { withTransaction } = require("../db");
const AppError = require("../errors");
const fields = require("../repositories/fields");
const outbox = require("../repositories/outbox");
const reservations = require("../repositories/reservations");
const { invalidate } = require("./cache");
const { once } = require("./idempotency");
const { EXCLUSION_VIOLATION } = require("../utils/pgErrors");
const { MAX_DAYS_AHEAD } = require("../utils/bookingRules");

// The rules every booking must pass, whoever makes it.
const createReservation = async (db, booking) => {
  const { fieldId, minutes } = booking;
  const startsAt = new Date(booking.startsAt);
  const daysAhead = (startsAt - Date.now()) / 86400000;
  if (daysAhead <= 0) throw new AppError(400, "That time has passed");
  if (daysAhead > MAX_DAYS_AHEAD) {
    throw new AppError(400, `Bookings open ${MAX_DAYS_AHEAD} days ahead`);
  }
  if (startsAt.getTime() % (30 * 60000) !== 0) {
    throw new AppError(400, "Bookings start on the hour or at half past");
  }

  const field = await fields.lock(db, fieldId);
  if (!field) throw new AppError(404, "Field not found");
  if (!(await fields.isOpen(db, field, startsAt, minutes))) {
    throw new AppError(400, "The field is closed at that time");
  }

  try {
    return await reservations.create(db, {
      ...booking,
      startsAt,
      price: (field.price_per_hour * minutes) / 60,
    });
  } catch (err) {
    if (err.code === EXCLUSION_VIOLATION) {
      throw new AppError(409, "Someone already booked part of that time");
    }
    throw err;
  }
};

exports.book = async (user, booking, idempotencyKey) => {
  const { response, reservation } = await withTransaction((db) =>
    once(db, user.userId, idempotencyKey, booking, async () => {
      const created = await createReservation(db, {
        ...booking,
        userId: user.userId,
      });
      // Same transaction: the booking and its email are saved together
      await outbox.add(db, "booking-confirmed", { reservationId: created.id });
      return created;
    }),
  );
  if (reservation) await invalidate(`field:${booking.fieldId}`);
  return response;
};

exports.bookForGuest = async (admin, booking, idempotencyKey) => {
  const { response, reservation } = await withTransaction((db) =>
    once(db, admin.userId, idempotencyKey, booking, () =>
      createReservation(db, { ...booking, createdBy: admin.userId }),
    ),
  );
  if (reservation) await invalidate(`field:${booking.fieldId}`);
  return response;
};

exports.cancel = async (user, id) => {
  const cancelled = await reservations.cancel(id, user.userId);
  if (cancelled) return invalidate(`field:${cancelled.field_id}`);
  if (await reservations.isOwned(id, user.userId)) {
    throw new AppError(400, "Too late to cancel: less than 30 minutes left");
  }
  throw new AppError(404, "Reservation not found");
};
