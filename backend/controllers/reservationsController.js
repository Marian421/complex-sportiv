const reservations = require("../repositories/reservations");
const paymentService = require("../services/paymentService");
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

exports.pay = async (req, res) => {
  res.json(await paymentService.startPayment(req.user, req.valid.id));
};

exports.cancel = async (req, res) => {
  await reservationService.cancel(req.user, req.valid.id);
  res.json({ message: "Reservation cancelled" });
};
