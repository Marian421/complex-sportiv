const fields = require("../repositories/fields");

exports.list = async (req, res) => {
  res.json(await fields.findAll());
};

exports.hours = async (req, res) => {
  res.json(await fields.getHours(req.valid.id));
};

exports.availability = async (req, res) => {
  const { id, date, minutes } = req.valid;
  res.json(await fields.availability(id, date, minutes));
};
