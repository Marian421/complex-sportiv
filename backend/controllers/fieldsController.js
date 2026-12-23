const calendar = require("../services/calendar");
const fieldService = require("../services/fieldService");
const fields = require("../repositories/fields");

exports.list = async (req, res) => {
  res.json(await fieldService.list());
};

exports.hours = async (req, res) => {
  res.json(await fields.getHours(req.valid.id));
};

exports.availability = async (req, res) => {
  const { id, date, minutes } = req.valid;
  res.json(await fieldService.availability(id, date, minutes));
};

// Server-Sent Events: a response that never ends. We write a line whenever the
// field's calendar changes, and the browser then asks for the availability.
exports.events = (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "close", // not reusable afterwards, or shutdown waits for it
    "X-Accel-Buffering": "no", // Nginx: pass every line on immediately
  });
  res.flushHeaders();
  calendar.addViewer(req.valid.id, res);
};
