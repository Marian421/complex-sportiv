const { withTransaction } = require("../db");
const AppError = require("../errors");
const reservations = require("../repositories/reservations");
const { once } = require("./idempotency");
const {
  UNIQUE_VIOLATION,
  FOREIGN_KEY_VIOLATION,
} = require("../utils/pgErrors");
const checkValidCancel = require("../utils/checkValidCancel");
const sendReservationConfirmation = require("../emails/sendReservationEmail");

// No "is it free?" question first: between the answer and the insert, someone
// else can book. We just insert, and the UNIQUE constraint picks one winner.
const insertReservation = async (db, booking) => {
  try {
    return await reservations.create(db, booking);
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) {
      throw new AppError(409, "Slot is unavailable");
    }
    if (err.code === FOREIGN_KEY_VIOLATION) {
      throw new AppError(404, "Field or slot not found");
    }
    throw err;
  }
};

const sendEmailWithRetry = async (email, reservation, date) => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await sendReservationConfirmation(
        email,
        reservation.field_name,
        date,
        reservation.slot_name,
      );
    } catch (err) {
      console.error(`Email attempt ${attempt} failed:`, err.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
};

exports.book = async (user, { fieldId, slotId, date }, idempotencyKey) => {
  const { response, reservation } = await withTransaction((db) =>
    once(db, user.userId, idempotencyKey, { fieldId, slotId, date }, () =>
      insertReservation(db, { userId: user.userId, fieldId, slotId, date }),
    ),
  );
  if (reservation) sendEmailWithRetry(user.email, reservation, date); // see phase 5
  return response;
};

exports.bookForGuest = (admin, booking) =>
  withTransaction((db) =>
    insertReservation(db, { ...booking, createdBy: admin.userId }),
  );

exports.cancel = async (user, reservationId) => {
  const reservation = await reservations.findOwned(reservationId, user.userId);
  if (!reservation) throw new AppError(404, "Invalid reservation id");
  if (!checkValidCancel(reservation.reservation_date, reservation.start_time)) {
    throw new AppError(400, "Can't cancel reservation");
  }
  if (!(await reservations.removeOwned(reservationId, user.userId))) {
    throw new AppError(404, "Invalid reservation id"); // cancelled twice at once
  }
};
