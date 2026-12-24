const express = require("express");

const {
  getBookings,
  getBooking,
  confirmBooking,
  rejectBooking,
  pickupBooking,
  cancelBooking,
} = require("../controllers/booking.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const staffRoles = ["admin", "owner", "staff"];

router.use(authenticate, authorizeRoles(staffRoles));

router.get("/", getBookings);
router.get("/:id", getBooking);
router.post("/:id/confirm", confirmBooking);
router.post("/:id/reject", rejectBooking);
router.post("/:id/pickup", pickupBooking);
router.post("/:id/cancel", cancelBooking);
router.patch("/:id/confirm", confirmBooking);
router.patch("/:id/reject", rejectBooking);
router.patch("/:id/pickup", pickupBooking);
router.patch("/:id/cancel", cancelBooking);

module.exports = router;
