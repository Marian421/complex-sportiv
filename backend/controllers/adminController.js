const AppError = require("../errors");
const fields = require("../repositories/fields");
const reservations = require("../repositories/reservations");
const reservationService = require("../services/reservationService");
const { saveImage } = require("../utils/imageStorage");

exports.makeReservation = async (req, res) => {
  const { guest_name, guest_phone, fieldId, date, slotId } = req.valid;
  const reservation = await reservationService.bookForGuest(req.user, {
    guestName: guest_name,
    guestPhone: guest_phone,
    fieldId,
    date,
    slotId,
  });
  res.status(201).json({ data: reservation });
};

exports.seeReservations = async (req, res) => {
  const { fieldId, date } = req.valid;
  res.json(await reservations.daySchedule(fieldId, date));
};

exports.deleteField = async (req, res) => {
  const field = await fields.remove(req.valid.field_id);
  if (!field) throw new AppError(404, "Field not found");
  res.json({ data: field });
};

exports.addField = async (req, res) => {
  if (!req.file) throw new AppError(400, "A JPG or PNG image is required");
  const image_path = await saveImage(req.file);
  res.status(201).json(await fields.create({ ...req.valid, image_path }));
};
