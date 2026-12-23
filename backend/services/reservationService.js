const config = require("../config");
const pool = require("../db");
const { withTransaction } = require("../db");
const AppError = require("../errors");
const fields = require("../repositories/fields");
const outbox = require("../repositories/outbox");
const payments = require("../repositories/payments");
const users = require("../repositories/users");
const reservations = require("../repositories/reservations");
const { invalidate } = require("./cache");
const { once } = require("./idempotency");
const { EXCLUSION_VIOLATION } = require("../utils/pgErrors");
const { MAX_DAYS_AHEAD, MAX_HOLDS } = require("../utils/bookingRules");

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

  // Holds that ran out still occupy the constraint until someone ends them
  await reservations.expireHolds(db, fieldId);

  try {
    const price = (field.price_per_hour * minutes) / 60;
    const created = await reservations.create(db, {
      ...booking,
      startsAt,
      price,
    });
    if (created.status === "held") await payments.create(db, created.id, price);
    return created;
  } catch (err) {
    if (err.code === EXCLUSION_VIOLATION) {
      throw new AppError(409, "Someone already booked part of that time");
    }
    throw err;
  }
};

// A customer's booking starts as a hold. It becomes real when it's paid.
exports.book = async (user, booking, idempotencyKey) => {
  const { response, reservation } = await withTransaction((db) =>
    once(db, user.userId, idempotencyKey, booking, async () => {
      // Lock the person, so two requests at once can't both count 2 holds
      if (!(await users.lock(db, user.userId))) {
        throw new AppError(401, "Please log in");
      }
      if ((await reservations.countHolds(db, user.userId)) >= MAX_HOLDS) {
        throw new AppError(409, `You already have ${MAX_HOLDS} unpaid holds`);
      }
      return createReservation(db, {
        ...booking,
        userId: user.userId,
        holdSeconds: config.holdSeconds,
      });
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
  const cancelled = await withTransaction(async (db) => {
    const reservation = await reservations.cancel(db, id, user.userId);
    if (!reservation) return undefined;
    const payment = await payments.move(db, id, "paid", "refund_due");
    if (payment) {
      await outbox.add(db, "refund", {
        paymentId: payment.id,
        reservationId: id,
      });
    }
    return reservation;
  });
  if (cancelled) return invalidate(`field:${cancelled.field_id}`);

  if (await reservations.isOwned(id, user.userId)) {
    throw new AppError(400, "This reservation can no longer be cancelled");
  }
  throw new AppError(404, "Reservation not found");
};

// Called by the worker every few seconds.
exports.expireHolds = async () => {
  for (const fieldId of await reservations.expireHolds(pool)) {
    await invalidate(`field:${fieldId}`);
  }
};
