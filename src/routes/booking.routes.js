const express = require("express");

const {
  getBookings,
  getBooking,
  createImmediateRental,
  confirmBooking,
  rejectBooking,
  pickupBooking,
  cancelBooking,
  returnBooking,
} = require("../controllers/booking.controller");
const { recordPayment } = require("../controllers/payment.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const staffRoles = ["admin", "owner", "manager", "staff"];

router.use(authenticate, authorizeRoles(staffRoles));

router.get("/", getBookings);
router.post("/", createImmediateRental);
router.get("/:id", getBooking);
router.post("/:id/confirm", confirmBooking);
router.post("/:id/reject", rejectBooking);
router.post("/:id/pickup", pickupBooking);
router.post("/:id/cancel", cancelBooking);
router.post("/:id/payments", recordPayment);
router.post("/:id/return", returnBooking);
router.patch("/:id/confirm", confirmBooking);
router.patch("/:id/reject", rejectBooking);
router.patch("/:id/pickup", pickupBooking);
router.patch("/:id/cancel", cancelBooking);

module.exports = router;
