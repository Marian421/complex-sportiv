const sendEmail = require("./sendEmail");

const sendReservationConfirmation = (to, fieldName, period) =>
  sendEmail(
    to,
    "Reservation Confirmation",
    `Your reservation for ${fieldName} on ${period} has been made successfully.`,
    `<p>Your reservation for <strong>${fieldName}</strong> on <strong>${period}</strong> has been made successfully.</p>`,
  );

module.exports = sendReservationConfirmation;
