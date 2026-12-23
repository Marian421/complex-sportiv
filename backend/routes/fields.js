const express = require("express");
const router = express.Router();
const fieldsController = require("../controllers/fieldsController");
const validate = require("../middleware/validate");
const { idParam } = require("../validators/common");
const { availabilityQuery } = require("../validators/fieldsValidator");

router.get("/", fieldsController.list);
router.get("/:id/hours", validate(idParam, "params"), fieldsController.hours);
router.get("/:id/events", validate(idParam, "params"), fieldsController.events);
router.get(
  "/:id/availability",
  validate(idParam, "params"),
  validate(availabilityQuery, "query"),
  fieldsController.availability,
);

module.exports = router;
