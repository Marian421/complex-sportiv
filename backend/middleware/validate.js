const AppError = require("../errors");

// Checks one part of the request and puts the converted values (numbers as
// numbers) in req.valid, so later code never touches unchecked input.
const validate =
  (schema, type = "body") =>
  (req, res, next) => {
    const { error, value } = schema.validate(req[type] ?? {});
    if (error) throw new AppError(400, error.details[0].message);
    req.valid = { ...req.valid, ...value };
    next();
  };

module.exports = validate;
