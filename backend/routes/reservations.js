const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authenticateToken");
const reservationsController = require("../controllers/reservationsController");
const rateLimit = require("../middleware/rateLimit");
const validate = require("../middleware/validate");
const { idParam } = require("../validators/common");
const { booking } = require("../validators/reservationsValidator");

router.use(authenticateToken);

router.get("/", reservationsController.listMine);
router.post(
  "/",
  rateLimit("book", 30, 60, (req) => req.user.userId),
  validate(booking),
  reservationsController.create,
);
router.post(
  "/:id/pay",
  validate(idParam, "params"),
  reservationsController.pay,
);
router.delete(
  "/:id",
  validate(idParam, "params"),
  reservationsController.cancel,
);

module.exports = router;
