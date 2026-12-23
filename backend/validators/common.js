const Joi = require("joi");

const id = Joi.number().integer().positive().max(2147483647).required();

// A calendar day as text. "2027-02-31" looks right but isn't a day.
const day = Joi.string()
  .pattern(/^20\d{2}-\d{2}-\d{2}$/)
  .custom((value, helpers) => {
    const date = new Date(`${value}T00:00:00Z`);
    const real = !isNaN(date) && date.toISOString().startsWith(value);
    return real ? value : helpers.error("any.invalid");
  })
  .required();

const minutes = Joi.number().valid(60, 90, 120);

// An exact moment. The offset is required: "18:00" alone means nothing.
const moment = Joi.string()
  .pattern(/(Z|[+-]\d{2}:\d{2})$/)
  .isoDate()
  .messages({ "string.pattern.base": "startsAt needs a time zone offset" })
  .required();

module.exports = { id, day, minutes, moment, idParam: Joi.object({ id }) };
