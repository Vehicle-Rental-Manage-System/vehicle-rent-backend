const bookingModel = require("../models/booking.model");
const { parseLocalDateTime } = require("../utils/date.util");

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

const createImmediateRental = async (req, res, next) => {
  const fullName =
    typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
  const phone =
    typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const email =
    typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const identityCardNumber =
    typeof req.body?.identityCardNumber === "string"
      ? req.body.identityCardNumber.trim()
      : "";
  const vehicleId = parseId(req.body?.vehicleId);
  const ratePlanId = parseId(req.body?.ratePlanId);
  const paymentMethod =
    typeof req.body?.paymentMethod === "string"
      ? req.body.paymentMethod.trim().toLowerCase()
      : "";
  const due = parseLocalDateTime(req.body?.dueAt);

  if (!fullName || fullName.length > 150) {
    return res.status(400).json({
      message: "Customer name is required and must be at most 150 characters",
    });
  }
  if (!phone || phone.length > 30) {
    return res.status(400).json({
      message: "A customer phone number is required and must be at most 30 characters",
    });
  }
  if (!identityCardNumber || identityCardNumber.length > 100) {
    return res.status(400).json({
      message: "A valid customer ID or passport number is required",
    });
  }
  if (email && (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return res.status(400).json({ message: "A valid customer email is required" });
  }
  if (!vehicleId) {
    return res.status(400).json({ message: "A valid vehicle is required" });
  }
  if (!ratePlanId) {
    return res.status(400).json({ message: "A valid rental rate plan is required" });
  }
  if (!["cash", "aba", "card", "bank_transfer"].includes(paymentMethod)) {
    return res.status(400).json({ message: "Choose a valid deposit payment method" });
  }
  if (!due) {
    return res.status(400).json({
      message: "Enter a valid return time that is after the rental starts",
    });
  }

  try {
    const booking = await bookingModel.createImmediateRental({
      fullName,
      phone,
      email,
      identityCardNumber,
      vehicleId,
      ratePlanId,
      paymentMethod,
      dueAt: due.sqlValue,
      staffId: req.user.staffId,
    });
    return res.status(201).json({
      message: "Rental started successfully",
      booking,
    });
  } catch (error) {
    if (
      error.code === "VEHICLE_NOT_AVAILABLE" ||
      error.code === "BOOKING_OVERLAP" ||
      error.code === "RATE_PLAN_NOT_FOUND" ||
      error.code === "INVALID_RENTAL_TIME"
    ) {
      return res.status(
        error.code === "INVALID_RENTAL_TIME" ? 400 : 409,
      ).json({ message: error.message });
    }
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
  const extraCharges = Number(req.body?.extraCharges ?? 0);
  const damageNote =
    typeof req.body?.damageNote === "string" && req.body.damageNote.trim()
      ? req.body.damageNote.trim()
      : null;
  const method =
    typeof req.body?.method === "string" && req.body.method.trim()
      ? req.body.method.trim()
      : null;
  if (!Number.isFinite(extraCharges) || extraCharges < 0) {
    return res.status(400).json({ message: "Additional charges must be a non-negative amount" });
  }
  if (extraCharges > 0 && !method) {
    return res.status(400).json({ message: "A payment method is required for additional charges" });
  }

  try {
    const result = await bookingModel.returnBooking(
      id,
      req.user.staffId,
      { note, extraCharges, damageNote, method },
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
  createImmediateRental,
  confirmBooking: transitionBooking("confirm"),
  rejectBooking: transitionBooking("reject"),
  pickupBooking: transitionBooking("pickup"),
  cancelBooking: transitionBooking("cancel"),
  returnBooking,
};
