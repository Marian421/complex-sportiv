const AppError = require("../errors");
const reservations = require("../repositories/reservations");
const fieldService = require("../services/fieldService");
const reservationService = require("../services/reservationService");
const { saveImage } = require("../utils/imageStorage");

exports.bookForGuest = async (req, res) => {
  const response = await reservationService.bookForGuest(
    req.user,
    req.valid,
    req.get("Idempotency-Key"),
  );
  res.status(201).json(response);
};

exports.daySchedule = async (req, res) => {
  const { fieldId, date } = req.valid;
  res.json(await reservations.daySchedule(fieldId, date));
};

exports.addField = async (req, res) => {
  if (!req.file) throw new AppError(400, "A JPG or PNG image is required");
  const image_path = await saveImage(req.file);
  res.status(201).json(await fieldService.create({ ...req.valid, image_path }));
};

exports.removeField = async (req, res) => {
  await fieldService.remove(req.valid.id);
  res.json({ message: "Field removed" });
};

exports.setHours = async (req, res) => {
  await fieldService.setHours(req.valid.id, req.valid.hours);
  res.json({ message: "Opening hours saved" });
};
