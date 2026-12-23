const config = require("../config");

// The only file that knows how to talk to the payment company.
const post = async (path, body) => {
  const res = await fetch(config.payments.url + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.payments.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(3000), // a slow partner must not make us slow
  });
  if (!res.ok) throw new Error(`Payment provider answered ${res.status}`);
  return res.json();
};

exports.createCheckout = (checkout) => post("/checkouts", checkout);
exports.refund = (paymentId) => post("/refunds", { paymentId });
