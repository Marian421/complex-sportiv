const AppError = require("../errors");
const reservations = require("../repositories/reservations");
const checkValidCancel = require("../utils/checkValidCancel");
const sendReservationConfirmation = require("../emails/sendReservationEmail");

const ensureFree = async ({ fieldId, date, slotId }) => {
  if (await reservations.isTaken(fieldId, date, slotId)) {
    throw new AppError(409, "Slot is unavailable");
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

exports.book = async (user, { fieldId, slotId, date }) => {
  await ensureFree({ fieldId, date, slotId });
  const reservation = await reservations.create({
    userId: user.userId,
    fieldId,
    slotId,
    date,
  });
  sendEmailWithRetry(user.email, reservation, date); // not awaited: see phase 5
  return reservation;
};

exports.bookForGuest = async (admin, booking) => {
  await ensureFree(booking);
  return reservations.create({ ...booking, createdBy: admin.userId });
};

exports.cancel = async (user, reservationId) => {
  const reservation = await reservations.findOwned(reservationId, user.userId);
  if (!reservation) throw new AppError(404, "Invalid reservation id");
  if (!checkValidCancel(reservation.reservation_date, reservation.start_time)) {
    throw new AppError(400, "Can't cancel reservation");
  }
  await reservations.removeOwned(reservationId, user.userId);
};
