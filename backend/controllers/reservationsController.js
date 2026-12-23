const reservations = require("../repositories/reservations");
const reservationService = require("../services/reservationService");

exports.create = async (req, res) => {
  const response = await reservationService.book(
    req.user,
    req.valid,
    req.get("Idempotency-Key"),
  );
  res.status(201).json(response);
};

exports.listMine = async (req, res) => {
  res.json(await reservations.findByUser(req.user.userId));
};

exports.cancel = async (req, res) => {
  await reservationService.cancel(req.user, req.valid.id);
  res.json({ message: "Reservation cancelled" });
};
