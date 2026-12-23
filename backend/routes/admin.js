const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authenticateToken");
const checkAdminRole = require("../middleware/checkAdminRole");
const adminController = require("../controllers/adminController");
const { upload } = require("../utils/imageStorage");
const validate = require("../middleware/validate");
const { idParam } = require("../validators/common");
const {
  guestBooking,
  dayQuery,
  addField,
  openingHours,
} = require("../validators/adminValidator");

// Who are you, may you be here? Only then look at the input.
router.use(authenticateToken, checkAdminRole);

router.get(
  "/reservations",
  validate(dayQuery, "query"),
  adminController.daySchedule,
);
router.post(
  "/reservations",
  validate(guestBooking),
  adminController.bookForGuest,
);
router.post(
  "/fields",
  upload.single("image"),
  validate(addField),
  adminController.addField,
);
router.delete(
  "/fields/:id",
  validate(idParam, "params"),
  adminController.removeField,
);
router.put(
  "/fields/:id/hours",
  validate(idParam, "params"),
  validate(openingHours),
  adminController.setHours,
);

module.exports = router;
