const sendEmail = require("./sendEmail");

const sendRefundEmail = (to, fieldName, period, amount) => {
  const text = `Your payment of ${amount} lei for ${fieldName} on ${period} has been returned.`;
  return sendEmail(to, "Your money is on its way back", text, `<p>${text}</p>`);
};

module.exports = sendRefundEmail;
