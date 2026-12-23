const Joi = require("joi");
const { id, day } = require("./common");
const { booking } = require("./reservationsValidator");

const guestBooking = booking.keys({
  guestName: Joi.string().min(3).max(50).required(),
  guestPhone: Joi.string()
    .pattern(/^(?:\+407|07)[0-9]{8}$/)
    .required()
    .messages({ "string.pattern.base": "Invalid format of the phone number" }),
});

const dayQuery = Joi.object({ fieldId: id, date: day });

const addField = Joi.object({
  name: Joi.string().max(100).required(),
  description: Joi.string().allow("").required(),
  location: Joi.string().min(2).max(255).required(),
  price_per_hour: Joi.number().positive().max(100000).required(),
});

const time = Joi.string()
  .pattern(/^(([01]\d|2[0-3]):(00|30)|24:00)$/)
  .required()
  .messages({ "string.pattern.base": "Use times like 09:00 or 21:30" });

// Days that are missing from the list are closed.
const openingHours = Joi.object({
  hours: Joi.array()
    .items(
      Joi.object({
        weekday: Joi.number().integer().min(1).max(7).required(),
        opens: time,
        closes: time,
      }).custom((h, helpers) =>
        h.opens < h.closes ? h : helpers.message("Must open before it closes"),
      ),
    )
    .unique("weekday")
    .required(),
});

module.exports = { guestBooking, dayQuery, addField, openingHours };
