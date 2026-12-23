const crypto = require("crypto");
const config = require("../config");
const pool = require("../db");
const payments = require("../repositories/payments");
const paymentProvider = require("./paymentProvider");
const outbox = require("../repositories/outbox");
const users = require("../repositories/users");
const passwordResets = require("../repositories/passwordResets");
const reservations = require("../repositories/reservations");
const sha256 = require("../utils/sha256");
const formatPeriod = require("../utils/formatPeriod");
const sendResetEmail = require("../emails/sendResetEmail");
const sendReservationConfirmation = require("../emails/sendReservationEmail");

// What the worker can do. A job carries ids, not data: by the time it runs,
// the booking may have changed, so each handler looks up the current state.
const handlers = {
  "booking-confirmed": async ({ reservationId }) => {
    const r = await reservations.findForEmail(reservationId);
    if (!r?.email) return; // cancelled in the meantime
    const period = formatPeriod(r.starts_at, r.ends_at, r.timezone);
    await sendReservationConfirmation(r.email, r.field_name, period);
  },

  refund: async ({ paymentId, reservationId }) => {
    await paymentProvider.refund(paymentId); // asking twice is harmless
    await payments.move(pool, reservationId, "refund_due", "refunded");
  },

  // The secret code is made here, so it's never stored anywhere readable.
  "password-reset": async ({ email }) => {
    const user = await users.findByEmail(email);
    if (!user || (await passwordResets.askedRecently(user.id))) return;
    const code = crypto.randomBytes(32).toString("hex");
    await passwordResets.create(user.id, sha256(code));
    await sendResetEmail(
      email,
      `${config.clientUrl}/reset/new-password?code=${code}`,
    );
  },
};

// Runs one job. It may be called twice for the same id, because queues promise
// "at least once". Finished work is skipped, but a crash exactly between the
// email and markDone still sends a second email. Two are better than none.
exports.perform = async (id) => {
  const job = await outbox.findWaiting(id);
  if (!job) return;
  if (!handlers[job.type]) throw new Error(`Unknown job type ${job.type}`);
  await handlers[job.type](job.payload);
  await outbox.markDone(id);
};
