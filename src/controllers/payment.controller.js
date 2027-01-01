const paymentModel = require("../models/payment.model");

const getPayments = async (_req, res, next) => {
  try {
    const payments = await paymentModel.findAll();
    return res.status(200).json({ payments });
  } catch (error) {
    return next(error);
  }
};

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const recordPayment = async (req, res, next) => {
  const bookingId = parseId(req.params.id);
  if (!bookingId) {
    return res.status(400).json({ message: "Invalid booking id" });
  }

  const method =
    typeof req.body?.method === "string" && req.body.method.trim()
      ? req.body.method.trim()
      : null;
  const note =
    typeof req.body?.note === "string" && req.body.note.trim()
      ? req.body.note.trim()
      : null;

  try {
    const payment = await paymentModel.recordForBooking(
      bookingId,
      req.body?.purpose,
      method,
      req.body?.amount,
      note,
      req.user.staffId,
    );

    return res.status(201).json({
      message: "Payment recorded successfully",
      payment,
    });
  } catch (error) {
    if (error.code === "BOOKING_NOT_FOUND") {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (
      error.code === "INVALID_PAYMENT_PURPOSE" ||
      error.code === "INVALID_PAYMENT_AMOUNT"
    ) {
      return res.status(400).json({ message: error.message });
    }

    return next(error);
  }
};

const voidPayment = async (req, res, next) => {
  const paymentId = parseId(req.params.id);
  if (!paymentId) {
    return res.status(400).json({ message: "Invalid payment id" });
  }

  const reason =
    typeof req.body?.reason === "string" && req.body.reason.trim()
      ? req.body.reason.trim()
      : null;

  if (!reason) {
    return res.status(400).json({ message: "Void reason is required" });
  }

  try {
    const payment = await paymentModel.voidPayment(
      paymentId,
      req.user.staffId,
      reason,
    );
    return res.status(200).json({
      message: "Payment voided successfully",
      payment,
    });
  } catch (error) {
    if (error.code === "PAYMENT_NOT_FOUND") {
      return res.status(404).json({ message: "Payment not found" });
    }

    if (
      error.code === "PAYMENT_ALREADY_VOIDED" ||
      error.code === "PAYMENT_NOT_VOIDABLE"
    ) {
      return res.status(409).json({ message: error.message });
    }

    return next(error);
  }
};

module.exports = {
  getPayments,
  recordPayment,
  voidPayment,
};