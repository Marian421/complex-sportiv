const Joi = require("joi");
const { id, minutes, moment } = require("./common");

const booking = Joi.object({
  fieldId: id,
  startsAt: moment,
  minutes: minutes.required(),
});

module.exports = { booking };
