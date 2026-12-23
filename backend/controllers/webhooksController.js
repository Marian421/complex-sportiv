const paymentService = require("../services/paymentService");

exports.payment = async (req, res) => {
  // The signature covers the exact bytes, so check before parsing the JSON
  const body = Buffer.isBuffer(req.body) ? req.body.toString() : "";
  paymentService.verifySignature(body, req.get("Payment-Signature"));
  await paymentService.handleEvent(JSON.parse(body));
  // Any 2xx means "got it, stop sending". On an error the provider retries.
  res.json({ received: true });
};
