const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authenticateToken");
const reservationsController = require("../controllers/reservationsController");
const validate = require("../middleware/validate");
const { idParam } = require("../validators/common");
const { booking } = require("../validators/reservationsValidator");

router.use(authenticateToken);

router.get("/", reservationsController.listMine);
router.post("/", validate(booking), reservationsController.create);
router.delete(
  "/:id",
  validate(idParam, "params"),
  reservationsController.cancel,
);

module.exports = router;
