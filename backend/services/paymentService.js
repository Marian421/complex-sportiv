const crypto = require("crypto");
const config = require("../config");
const { withTransaction } = require("../db");
const log = require("../observability/log");
const AppError = require("../errors");
const fields = require("../repositories/fields");
const outbox = require("../repositories/outbox");
const payments = require("../repositories/payments");
const users = require("../repositories/users");
const reservations = require("../repositories/reservations");
const calendar = require("./calendar");
const paymentProvider = require("./paymentProvider");
const formatPeriod = require("../utils/formatPeriod");

// Asks the provider for a payment page. No database transaction is open while
// we wait for another company's server.
exports.startPayment = async (user, reservationId) => {
  const payment = await payments.findPayable(reservationId, user.userId);
  if (!payment) throw new AppError(404, "Nothing to pay for this reservation");
  const period = formatPeriod(
    payment.starts_at,
    payment.ends_at,
    payment.timezone,
  );
  try {
    const { url } = await paymentProvider.createCheckout({
      paymentId: payment.id,
      amount: payment.amount,
      expiresAt: payment.hold_expires_at,
      description: `${payment.field_name}, ${period}`,
      returnUrl: `${config.clientUrl}/profile?reservation=${reservationId}`,
    });
    return { url };
  } catch (err) {
    log.error({ error: err.message }, "checkout failed");
    throw new AppError(502, "Payments are not available right now. Try again");
  }
};

// Anyone can POST to our webhook address, so the message must prove that it
// comes from the provider: only they and we know the secret. The time is part
// of the signature, so an old message can't be sent again later.
exports.verifySignature = (body, header = "") => {
  const [, time, mac] = header.match(/^t=(\d+),v1=([0-9a-f]{64})$/) ?? [];
  const expected = crypto
    .createHmac("sha256", config.payments.webhookSecret)
    .update(`${time}.${body}`)
    .digest();
  const fresh = Math.abs(Date.now() / 1000 - Number(time)) < 300;
  if (
    !mac ||
    !fresh ||
    !crypto.timingSafeEqual(Buffer.from(mac, "hex"), expected)
  ) {
    throw new AppError(401, "Bad signature");
  }
};

exports.handleEvent = async (event) => {
  if (event.type !== "payment.paid") return;
  const payment = await payments.find(event.paymentId);
  if (!payment) throw new AppError(404, "Unknown payment");
  if (Number(event.amount) !== Number(payment.amount)) {
    throw new AppError(400, "Wrong amount");
  }

  await withTransaction(async (db) => {
    if (!(await payments.rememberEvent(db, event.id))) return;

    const { reservation_id: reservationId, field_id: fieldId } = payment;
    const customerExists = await users.lock(db, payment.user_id);
    await fields.lockCalendar(db, fieldId);
    // First the money. If it was counted before, there's nothing left to do.
    if (!(await payments.move(db, reservationId, "pending", "paid"))) return;

    // Normally the hold is still there. If the money comes late, the booking
    // is still saved when nobody else took the time. Otherwise: give it back.
    if (customerExists && (await reservations.confirm(db, reservationId))) {
      await outbox.add(db, "booking-confirmed", { reservationId });
    } else {
      await payments.move(db, reservationId, "paid", "refund_due");
      await outbox.add(db, "refund", { paymentId: payment.id, reservationId });
    }
  });
  await calendar.changed(payment.field_id);
};
