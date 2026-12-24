const { pool } = require("../config/db");

const PURPOSES = {
  deposit: "Deposit",
  payment: "Payment",
  refund: "Refund",
};

const findById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT
       payment_id,
       rental_id,
       purpose,
       method,
       amount,
       status,
       paid_at,
       recorded_by_staff_id,
       voided_by_staff_id,
       voided_at,
       void_reason,
       note
     FROM payments
     WHERE payment_id = ?
     LIMIT 1`,
    [id],
  );

  return rows[0] || null;
};

const recordForBooking = async (
  bookingId,
  purpose,
  method,
  amount,
  note,
  staffId,
) => {
  const normalizedPurpose = PURPOSES[String(purpose).toLowerCase()];
  if (!normalizedPurpose) {
    const error = new Error(
      "Purpose must be one of: deposit, payment, or refund",
    );
    error.code = "INVALID_PAYMENT_PURPOSE";
    throw error;
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    const error = new Error("Payment amount must be greater than zero");
    error.code = "INVALID_PAYMENT_AMOUNT";
    throw error;
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [bookingRows] = await connection.execute(
      `SELECT rental_id
       FROM rentals
       WHERE rental_id = ?
       FOR UPDATE`,
      [bookingId],
    );

    if (bookingRows.length === 0) {
      const error = new Error("Booking not found");
      error.code = "BOOKING_NOT_FOUND";
      throw error;
    }

    const status = normalizedPurpose === "Refund" ? "refunded" : "paid";
    const [result] = await connection.execute(
      `INSERT INTO payments
         (rental_id, purpose, method, amount, status, paid_at,
          recorded_by_staff_id, note)
       VALUES (?, ?, ?, ?, ?, NOW(), ?, ?)`,
      [
        bookingId,
        normalizedPurpose,
        method,
        numericAmount,
        status,
        staffId,
        note,
      ],
    );

    await connection.commit();
    return findById(result.insertId);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const voidPayment = async (id, staffId, reason) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT payment_id, status
       FROM payments
       WHERE payment_id = ?
       FOR UPDATE`,
      [id],
    );

    if (rows.length === 0) {
      const error = new Error("Payment not found");
      error.code = "PAYMENT_NOT_FOUND";
      throw error;
    }

    if (rows[0].status === "voided") {
      const error = new Error("Payment is already voided");
      error.code = "PAYMENT_ALREADY_VOIDED";
      throw error;
    }

    await connection.execute(
      `UPDATE payments
       SET status = 'voided',
           voided_by_staff_id = ?,
           voided_at = NOW(),
           void_reason = ?
       WHERE payment_id = ? AND status != 'voided'`,
      [staffId, reason, id],
    );

    await connection.commit();
    return findById(id);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = {
  findById,
  recordForBooking,
  voidPayment,
};