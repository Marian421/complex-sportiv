const { bookings } = require("../observability/metrics");
const reservations = require("../repositories/reservations");
const paymentService = require("../services/paymentService");
const reservationService = require("../services/reservationService");

exports.create = async (req, res) => {
  try {
    const response = await reservationService.book(
      req.user,
      req.valid,
      req.get("Idempotency-Key"),
    );
    bookings.inc({ result: "held" });
    res.status(201).json(response);
  } catch (err) {
    bookings.inc({ result: err.status === 409 ? "taken" : "refused" });
    throw err;
  }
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
