const crypto = require("crypto");
const AppError = require("../errors");
const keys = require("../repositories/idempotencyKeys");

// Runs create() at most once per key. A repeated request gets the stored
// answer. Key and booking are saved in the same transaction, so we can never
// have one without the other.
exports.once = async (db, userId, key, request, create) => {
  const respond = (reservation) => ({
    message:
      reservation.status === "held"
        ? "Time held for you, pay to confirm it"
        : "Reservation made",
    ...reservation,
  });
  if (!key) {
    const reservation = await create();
    return { response: respond(reservation), reservation };
  }
  if (key.length > 100) throw new AppError(400, "Idempotency-Key too long");

  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(request))
    .digest("hex");
  const earlier = await keys.claim(db, userId, key, hash);
  if (earlier) {
    if (earlier.request_hash !== hash) {
      throw new AppError(422, "This key was used for a different booking");
    }
    return { response: earlier.response };
  }
  const reservation = await create();
  await keys.saveResponse(db, userId, key, respond(reservation));
  return { response: respond(reservation), reservation };
};
