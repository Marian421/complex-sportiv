const Joi = require("joi");
const { day, minutes } = require("./common");

const availabilityQuery = Joi.object({
  date: day,
  minutes: minutes.default(90),
});

module.exports = { availabilityQuery };
