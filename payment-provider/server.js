// A pretend payment company for local use. No real money, no card numbers.
// It behaves like the real ones where it matters: it's a separate system, it
// tells us about payments with signed webhooks, it retries them, and it
// sometimes sends the same one twice (here: always, so we can't forget).
const crypto = require("crypto");
const http = require("http");

const {
  PORT = 4000,
  PUBLIC_URL = "http://localhost:4000",
  API_KEY,
  WEBHOOK_URL,
  WEBHOOK_SECRET,
} = process.env;

const checkouts = new Map(); // paymentId -> checkout; gone after a restart

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const sign = (body) => {
  const time = Math.floor(Date.now() / 1000);
  const mac = crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(`${time}.${body}`)
    .digest("hex");
  return `t=${time},v1=${mac}`;
};

const deliver = async (event, attempt = 1) => {
  const body = JSON.stringify(event);
  const ok = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Payment-Signature": sign(body),
    },
    body,
  }).then(
    (res) => res.ok,
    () => false,
  );
  console.log(
    `webhook ${event.type} ${event.id} attempt ${attempt}: ${ok ? "ok" : "failed"}`,
  );
  if (!ok && attempt < 10) {
    setTimeout(() => deliver(event, attempt + 1), 1000 * 2 ** attempt);
  }
};

const notify = (type, { paymentId, amount }) => {
  const event = { id: `evt_${crypto.randomUUID()}`, type, paymentId, amount };
  deliver(event);
  deliver(event); // the famous "at least once"
};

const page = (
  c,
) => `<!doctype html><meta charset="utf-8"><title>Test payment</title>
<style>body{font:18px sans-serif;max-width:24rem;margin:15vh auto;text-align:center}
button{font:inherit;padding:.6rem 1.4rem;margin:.5rem;cursor:pointer}</style>
<h1>Test payment</h1><p><strong>Simulation: no real money.</strong></p>
<p>${escapeHtml(c.description)}</p><h2>${escapeHtml(c.amount)} lei</h2>
<form method="post"><button name="outcome" value="paid">Pay</button>
<button name="outcome" value="declined">Decline</button></form>`;

const readBody = async (req) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body;
};

const handle = async (req, res) => {
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  const [, resource, id] = new URL(req.url, PUBLIC_URL).pathname.split("/");
  const body = await readBody(req);

  if (resource === "healthz") return send(200, { status: "ok" });

  if (resource === "pay") {
    const checkout = checkouts.get(id);
    if (!checkout) return send(404, { message: "Unknown payment" });
    if (
      checkout.status === "open" &&
      new Date(checkout.expiresAt) < new Date()
    ) {
      return send(410, { message: "This payment page has expired" });
    }
    if (req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(page(checkout));
    }
    const outcome = new URLSearchParams(body).get("outcome");
    if (outcome === "paid" && checkout.status === "open") {
      checkout.status = "paid";
      notify("payment.paid", checkout);
    }
    res.writeHead(303, { Location: checkout.returnUrl });
    return res.end();
  }

  // From here on: only our API, with its key
  if (req.headers.authorization !== `Bearer ${API_KEY}`) {
    return send(401, { message: "Wrong API key" });
  }
  const data = JSON.parse(body || "{}");
  if (req.method === "POST" && resource === "checkouts") {
    // Asking twice for one payment gives the same checkout
    if (!checkouts.has(data.paymentId)) {
      checkouts.set(data.paymentId, { ...data, status: "open" });
    }
    return send(200, { url: `${PUBLIC_URL}/pay/${data.paymentId}` });
  }
  if (req.method === "POST" && resource === "refunds") {
    const checkout = checkouts.get(data.paymentId);
    if (checkout) checkout.status = "refunded"; // twice is harmless
    return send(200, { status: "refunded" });
  }
  send(404, { message: "Not found" });
};

const server = http.createServer((req, res) =>
  handle(req, res).catch((err) => {
    console.error(err);
    res.writeHead(500).end();
  }),
);
server.listen(PORT, () => console.log(`Test payment provider on ${PORT}`));
process.once("SIGTERM", () => server.close());
