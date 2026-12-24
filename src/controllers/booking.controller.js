const bookingModel = require("../models/booking.model");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const TRANSITION_MESSAGES = {
  confirm: "confirmed",
  reject: "rejected",
  pickup: "picked up",
  cancel: "cancelled",
};

const getBookings = async (req, res, next) => {
  try {
    const bookings = await bookingModel.findAll();
    return res.status(200).json({ bookings });
  } catch (error) {
    return next(error);
  }
};

const getBooking = async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid booking id" });
  }

  try {
    const booking = await bookingModel.findById(id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.status(200).json({ booking });
  } catch (error) {
    return next(error);
  }
};

const transitionBooking = (action) => async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid booking id" });
  }

  const note =
    typeof req.body?.note === "string" && req.body.note.trim()
      ? req.body.note.trim()
      : null;

  try {
    const booking = await bookingModel.transition(
      id,
      action,
      req.user.staffId,
      note,
    );
    return res.status(200).json({
      message: `Booking ${TRANSITION_MESSAGES[action]} successfully`,
      booking,
    });
  } catch (error) {
    if (error.code === "BOOKING_NOT_FOUND") {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (
      error.code === "INVALID_BOOKING_TRANSITION" ||
      error.code === "BOOKING_OVERLAP"
    ) {
      return res.status(409).json({ message: error.message });
    }

    return next(error);
  }
};

const returnBooking = async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid booking id" });
  }

  const note =
    typeof req.body?.note === "string" && req.body.note.trim()
      ? req.body.note.trim()
      : null;

  try {
    const result = await bookingModel.returnBooking(
      id,
      req.user.staffId,
      note,
    );
    return res.status(200).json({
      message: "Booking returned and deposit settled successfully",
      ...result,
    });
  } catch (error) {
    if (
      error.code === "BOOKING_NOT_FOUND" ||
      error.code === "VEHICLE_NOT_FOUND"
    ) {
      return res.status(404).json({
        message:
          error.code === "VEHICLE_NOT_FOUND"
            ? "Vehicle not found"
            : "Booking not found",
      });
    }

    if (
      error.code === "INVALID_BOOKING_TRANSITION" ||
      error.code === "DEPOSIT_NOT_FOUND" ||
      error.code === "DEPOSIT_ALREADY_SETTLED"
    ) {
      return res.status(409).json({ message: error.message });
    }

    return next(error);
  }
};

module.exports = {
  getBookings,
  getBooking,
  confirmBooking: transitionBooking("confirm"),
  rejectBooking: transitionBooking("reject"),
  pickupBooking: transitionBooking("pickup"),
  cancelBooking: transitionBooking("cancel"),
  returnBooking,
};
