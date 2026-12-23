const fields = require("../repositories/fields");
const reservations = require("../repositories/reservations");
const reservationService = require("../services/reservationService");

exports.getAllFields = async (req, res) => {
  res.json(await fields.findAll());
};

exports.getAvailability = async (req, res) => {
  const { fieldId, date } = req.valid;
  res.json(await reservations.availability(fieldId, date));
};

exports.bookSlot = async (req, res) => {
  const { fieldId, slot_id: slotId, date } = req.valid;
  const reservation = await reservationService.book(req.user, {
    fieldId,
    slotId,
    date,
  });
  res.status(201).json({ message: "Reservation made", id: reservation.id });
};

exports.getReservationHistory = async (req, res) => {
  res.json(await reservations.findByUser(req.user.userId));
};

exports.cancelReservation = async (req, res) => {
  await reservationService.cancel(req.user, req.valid.reservationId);
  res.json({ message: "Reservation cancelled" });
};
