const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authenticateToken");
const checkAdminRole = require("../middleware/checkAdminRole");
const adminController = require("../controllers/adminController");
const { upload } = require("../utils/imageStorage");
const validate = require("../middleware/validate");
const {
  makeReservation,
  seeReservationsQuery,
  deleteField,
  addField,
} = require("../validators/adminValidator");

// Who are you, may you be here? Only then look at the input.
router.use(authenticateToken, checkAdminRole);

router.post(
  "/make-reservation",
  validate(makeReservation),
  adminController.makeReservation,
);
router.get(
  "/see-reservations",
  validate(seeReservationsQuery, "query"),
  adminController.seeReservations,
);
router.delete(
  "/delete-field",
  validate(deleteField),
  adminController.deleteField,
);
router.post(
  "/add-field",
  upload.single("image"),
  validate(addField),
  adminController.addField,
);

module.exports = router;
