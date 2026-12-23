const { withTransaction } = require("../db");
const AppError = require("../errors");
const fields = require("../repositories/fields");
const reservations = require("../repositories/reservations");
const { invalidate } = require("./cache");
const { once } = require("./idempotency");
const { EXCLUSION_VIOLATION } = require("../utils/pgErrors");
const { MAX_DAYS_AHEAD } = require("../utils/bookingRules");
const formatPeriod = require("../utils/formatPeriod");
const sendReservationConfirmation = require("../emails/sendReservationEmail");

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
    const reservation = await reservations.create(db, {
      ...booking,
      startsAt,
      price: (field.price_per_hour * minutes) / 60,
    });
    return { ...reservation, field };
  } catch (err) {
    if (err.code === EXCLUSION_VIOLATION) {
      throw new AppError(409, "Someone already booked part of that time");
    }
    throw err;
  }
};

const sendEmailWithRetry = async (email, { field, starts_at, ends_at }) => {
  const period = formatPeriod(starts_at, ends_at, field.timezone);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await sendReservationConfirmation(email, field.name, period);
    } catch (err) {
      console.error(`Email attempt ${attempt} failed:`, err.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
};

exports.book = async (user, booking, idempotencyKey) => {
  const { response, reservation } = await withTransaction((db) =>
    once(db, user.userId, idempotencyKey, booking, () =>
      createReservation(db, { ...booking, userId: user.userId }),
    ),
  );
  if (reservation) {
    await invalidate(`field:${booking.fieldId}`);
    sendEmailWithRetry(user.email, reservation); // see phase 5
  }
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
