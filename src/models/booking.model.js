const { pool } = require("../config/db");

const TRANSITIONS = {
  confirm: {
    from: "pending",
    to: "confirmed",
    checksOverlap: true,
  },
  reject: {
    from: "pending",
    to: "rejected",
    checksOverlap: false,
  },
  pickup: {
    from: "confirmed",
    to: "picked_up",
    checksOverlap: true,
  },
  cancel: {
    from: ["pending", "confirmed"],
    to: "cancelled",
    checksOverlap: false,
  },
};

const findAll = async () => {
  const [rows] = await pool.execute(
    `SELECT
       r.rental_id AS id,
       r.tourist_id,
       r.vehicle_id,
       r.rate_plan_id,
       r.created_by_staff_id,
       r.pickup_at,
       r.due_at,
       r.returned_at,
       r.billing_24h_blocks,
       r.quoted_total,
       r.late_fee,
       r.damage_fee,
       r.status,
       t.full_name AS tourist_name,
       t.phone AS tourist_phone,
       t.email AS tourist_email,
       t.passport_or_id_no AS tourist_id_number,
       v.plate_number,
       v.make_model,
       vc.name AS vehicle_category,
       s.full_name AS created_by_name
     FROM rentals r
     JOIN tourists t ON t.tourist_id = r.tourist_id
     JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     JOIN staff s ON s.staff_id = r.created_by_staff_id
     ORDER BY r.pickup_at DESC, r.rental_id DESC`,
  );

  return rows;
};

const findById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT
       r.rental_id AS id,
       r.tourist_id,
       r.vehicle_id,
       r.rate_plan_id,
       r.created_by_staff_id,
       r.pickup_at,
       r.due_at,
       r.returned_at,
       r.billing_24h_blocks,
       r.quoted_total,
       r.late_fee,
       r.damage_fee,
       r.status,
       t.full_name AS tourist_name,
       t.phone AS tourist_phone,
       t.email AS tourist_email,
       t.passport_or_id_no AS tourist_id_number,
       v.plate_number,
       v.make_model,
       vc.name AS vehicle_category,
       v.status AS vehicle_status,
       s.full_name AS created_by_name
     FROM rentals r
     JOIN tourists t ON t.tourist_id = r.tourist_id
     JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     JOIN staff s ON s.staff_id = r.created_by_staff_id
     WHERE r.rental_id = ?
     LIMIT 1`,
    [id],
  );

  return rows[0] || null;
};

const transition = async (id, action, staffId, note) => {
  const transitionRule = TRANSITIONS[action];
  if (!transitionRule) {
    throw new Error(`Unsupported booking transition: ${action}`);
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT rental_id, vehicle_id, pickup_at, due_at, status
       FROM rentals
       WHERE rental_id = ?
       FOR UPDATE`,
      [id],
    );

    const booking = rows[0];
    if (!booking) {
      const error = new Error("Booking not found");
      error.code = "BOOKING_NOT_FOUND";
      throw error;
    }

    const allowedStatuses = Array.isArray(transitionRule.from)
      ? transitionRule.from
      : [transitionRule.from];

    if (!allowedStatuses.includes(booking.status)) {
      const error = new Error(
        `Cannot ${action} a booking with status '${booking.status}'`,
      );
      error.code = "INVALID_BOOKING_TRANSITION";
      throw error;
    }

    if (transitionRule.checksOverlap) {
      const [vehicleRows] = await connection.execute(
        `SELECT vehicle_id, status, archived_at
         FROM vehicles
         WHERE vehicle_id = ?
         FOR UPDATE`,
        [booking.vehicle_id],
      );
      if (
        action === "pickup" &&
        (
          !vehicleRows[0] ||
          vehicleRows[0].archived_at != null ||
          String(vehicleRows[0].status).toLowerCase() !== "available"
        )
      ) {
        const error = new Error("This vehicle is not available for pickup");
        error.code = "INVALID_BOOKING_TRANSITION";
        throw error;
      }

      const [overlaps] = await connection.execute(
        `SELECT rental_id
         FROM rentals
         WHERE vehicle_id = ?
           AND rental_id != ?
           AND status IN ('pending', 'confirmed', 'picked_up')
           AND pickup_at < ?
           AND due_at > ?
         LIMIT 1
         FOR UPDATE`,
        [
          booking.vehicle_id,
          id,
          booking.due_at,
          booking.pickup_at,
        ],
      );

      if (overlaps.length > 0) {
        const error = new Error(
          "This rental conflicts with another rental for the same vehicle",
        );
        error.code = "BOOKING_OVERLAP";
        throw error;
      }
    }

    const [updateResult] = await connection.execute(
      `UPDATE rentals
       SET status = ?
       WHERE rental_id = ? AND status = ?`,
      [transitionRule.to, id, booking.status],
    );

    if (updateResult.affectedRows !== 1) {
      const error = new Error("Booking status changed during transition");
      error.code = "INVALID_BOOKING_TRANSITION";
      throw error;
    }

    if (action === "pickup") {
      const [vehicleUpdate] = await connection.execute(
        `UPDATE vehicles
         SET status = 'rented'
         WHERE vehicle_id = ? AND LOWER(status) = 'available'`,
        [booking.vehicle_id],
      );
      if (vehicleUpdate.affectedRows !== 1) {
        const error = new Error("This vehicle is no longer available for pickup");
        error.code = "INVALID_BOOKING_TRANSITION";
        throw error;
      }
    }

    await connection.execute(
      `INSERT INTO rental_status_history
         (rental_id, changed_by_staff_id, old_status, new_status, note)
       VALUES (?, ?, ?, ?, ?)`,
      [id, staffId, booking.status, transitionRule.to, note || null],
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

const returnBooking = async (
  id,
  staffId,
  { note, extraCharges = 0, damageNote = null, method = null } = {},
) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [bookingRows] = await connection.execute(
      `SELECT rental_id, vehicle_id, status
       FROM rentals
       WHERE rental_id = ?
       FOR UPDATE`,
      [id],
    );

    const booking = bookingRows[0];
    if (!booking) {
      const error = new Error("Booking not found");
      error.code = "BOOKING_NOT_FOUND";
      throw error;
    }

    if (booking.status !== "picked_up") {
      const error = new Error(
        `Cannot return a booking with status '${booking.status}'`,
      );
      error.code = "INVALID_BOOKING_TRANSITION";
      throw error;
    }

    const [vehicleRows] = await connection.execute(
      `SELECT vehicle_id
       FROM vehicles
       WHERE vehicle_id = ?
       FOR UPDATE`,
      [booking.vehicle_id],
    );

    if (vehicleRows.length === 0) {
      const error = new Error("Vehicle not found");
      error.code = "VEHICLE_NOT_FOUND";
      throw error;
    }

    const [depositRows] = await connection.execute(
      `SELECT COALESCE(SUM(amount), 0) AS deposit_amount
       FROM payments
       WHERE rental_id = ?
         AND purpose = 'Deposit'
         AND status = 'paid'`,
      [id],
    );

    const depositAmount = Number(depositRows[0].deposit_amount);
    if (!depositAmount || depositAmount <= 0) {
      const error = new Error("No paid deposit is available to settle");
      error.code = "DEPOSIT_NOT_FOUND";
      throw error;
    }

    const [refundRows] = await connection.execute(
      `SELECT payment_id
       FROM payments
       WHERE rental_id = ?
         AND purpose = 'Refund'
         AND status = 'refunded'
       LIMIT 1
       FOR UPDATE`,
      [id],
    );

    if (refundRows.length > 0) {
      const error = new Error("Deposit has already been settled");
      error.code = "DEPOSIT_ALREADY_SETTLED";
      throw error;
    }

    const [updateResult] = await connection.execute(
      `UPDATE rentals
       SET status = 'completed',
           returned_at = NOW(),
           damage_fee = COALESCE(damage_fee, 0) + ?
       WHERE rental_id = ? AND status = 'picked_up'`,
      [damageNote ? extraCharges : 0, id],
    );

    if (updateResult.affectedRows !== 1) {
      const error = new Error("Booking status changed during return");
      error.code = "INVALID_BOOKING_TRANSITION";
      throw error;
    }

    await connection.execute(
      `UPDATE vehicles
       SET status = ?
       WHERE vehicle_id = ?`,
      [damageNote ? "damaged" : "available", booking.vehicle_id],
    );

    await connection.execute(
      `INSERT INTO payments
         (rental_id, purpose, method, amount, status, paid_at,
          recorded_by_staff_id, note)
       VALUES (?, 'Refund', 'deposit_settlement', ?, 'refunded', NOW(), ?, ?)`,
      [
        id,
        depositAmount,
        staffId,
        note || "Deposit settlement on booking return",
      ],
    );

    if (extraCharges > 0) {
      await connection.execute(
        `INSERT INTO payments
           (rental_id, purpose, method, amount, status, paid_at,
            recorded_by_staff_id, note)
         VALUES (?, 'Payment', ?, ?, 'paid', NOW(), ?, ?)`,
        [
          id,
          method,
          extraCharges,
          staffId,
          damageNote || "Additional charge recorded on return",
        ],
      );
    }

    if (damageNote) {
      await connection.execute(
        `INSERT INTO inspection_reports
           (rental_id, vehicle_id, inspected_by_staff_id, stage,
            damage_notes, inspected_at)
         VALUES (?, ?, ?, 'return', ?, NOW())`,
        [id, booking.vehicle_id, staffId, damageNote],
      );
    }

    await connection.execute(
      `INSERT INTO rental_status_history
         (rental_id, changed_by_staff_id, old_status, new_status, note)
       VALUES (?, ?, 'picked_up', 'completed', ?)`,
      [id, staffId, note || damageNote || "Vehicle returned and deposit settled"],
    );

    await connection.commit();
    const returnedBooking = await findById(id);
    return {
      booking: returnedBooking,
      depositRefundAmount: depositAmount,
      additionalPaymentAmount: extraCharges,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const createImmediateRental = async ({
  fullName,
  phone,
  email,
  identityCardNumber,
  vehicleId,
  ratePlanId,
  dueAt,
  staffId,
  paymentMethod,
}) => {
  const connection = await pool.getConnection();
  let rentalId;

  try {
    await connection.beginTransaction();

    const [vehicleRows] = await connection.execute(
      `SELECT v.vehicle_id, v.category_id, v.status, v.archived_at,
              vc.name AS vehicle_category, vc.vehicle_type
       FROM vehicles v
       JOIN vehicle_categories vc ON vc.category_id = v.category_id
       WHERE v.vehicle_id = ?
       FOR UPDATE`,
      [vehicleId],
    );
    const vehicle = vehicleRows[0];
    const categoryText = vehicle
      ? `${vehicle.vehicle_category} ${vehicle.vehicle_type}`.toLowerCase()
      : "";

    if (
      !vehicle ||
      vehicle.archived_at != null ||
      String(vehicle.status).toLowerCase() !== "available" ||
      !/(motor|bike|bicycle|scooter)/.test(categoryText)
    ) {
      const error = new Error("This motorcycle or bicycle is no longer available");
      error.code = "VEHICLE_NOT_AVAILABLE";
      throw error;
    }

    const [timeRows] = await connection.execute(
      `SELECT TIMESTAMPDIFF(SECOND, NOW(), ?) AS duration_seconds`,
      [dueAt],
    );
    const durationSeconds = Number(timeRows[0]?.duration_seconds);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      const error = new Error("Return time must be after the rental starts");
      error.code = "INVALID_RENTAL_TIME";
      throw error;
    }
    const billing24hBlocks = Math.ceil(durationSeconds / 86400);

    const [overlaps] = await connection.execute(
      `SELECT rental_id
       FROM rentals
       WHERE vehicle_id = ?
         AND status IN ('pending', 'confirmed', 'picked_up')
         AND pickup_at < ?
         AND due_at > NOW()
       LIMIT 1
       FOR UPDATE`,
      [vehicleId, dueAt],
    );
    if (overlaps.length > 0) {
      const error = new Error("This vehicle already has a rental during those dates");
      error.code = "BOOKING_OVERLAP";
      throw error;
    }

    const [ratePlans] = await connection.execute(
      `SELECT rate_plan_id, price_24h, deposit_amount
       FROM rate_plans
       WHERE category_id = ? AND rate_plan_id = ?
       LIMIT 1`,
      [vehicle.category_id, ratePlanId],
    );
    const ratePlan = ratePlans[0];
    if (!ratePlan) {
      const error = new Error("No rental rate is configured for this vehicle");
      error.code = "RATE_PLAN_NOT_FOUND";
      throw error;
    }

    const [touristRows] = await connection.execute(
      `SELECT tourist_id
       FROM tourists
       WHERE passport_or_id_no = ?
       ORDER BY tourist_id DESC
       LIMIT 1
       FOR UPDATE`,
      [identityCardNumber],
    );
    let touristId = touristRows[0]?.tourist_id;

    if (touristId) {
      await connection.execute(
        `UPDATE tourists
         SET full_name = ?, phone = ?, email = COALESCE(NULLIF(?, ''), email)
         WHERE tourist_id = ?`,
        [fullName, phone, email, touristId],
      );
    } else {
      const [touristResult] = await connection.execute(
        `INSERT INTO tourists
           (full_name, phone, email, passport_or_id_no)
         VALUES (?, ?, ?, ?)`,
        [fullName, phone, email || null, identityCardNumber],
      );
      touristId = touristResult.insertId;
    }

    const priceCents = Math.round(Number(ratePlan.price_24h) * 100);
    const depositCents = Math.round(Number(ratePlan.deposit_amount) * 100);
    if (
      !Number.isSafeInteger(priceCents) ||
      priceCents <= 0 ||
      !Number.isSafeInteger(depositCents) ||
      depositCents <= 0
    ) {
      throw new Error("The configured rental rate or deposit is invalid");
    }
    const quotedTotal = ((priceCents * billing24hBlocks) / 100).toFixed(2);
    const [rentalResult] = await connection.execute(
      `INSERT INTO rentals
         (tourist_id, vehicle_id, rate_plan_id, created_by_staff_id,
          pickup_at, due_at, billing_24h_blocks, quoted_total, status)
         VALUES (?, ?, ?, ?, NOW(), ?, ?, ?, 'picked_up')`,
      [
        touristId,
        vehicleId,
        ratePlan.rate_plan_id,
        staffId,
        dueAt,
        billing24hBlocks,
        quotedTotal,
      ],
    );
    rentalId = rentalResult.insertId;

    const [vehicleUpdate] = await connection.execute(
      `UPDATE vehicles
       SET status = 'rented'
       WHERE vehicle_id = ? AND LOWER(status) = 'available'`,
      [vehicleId],
    );
    if (vehicleUpdate.affectedRows !== 1) {
      const error = new Error("This vehicle is no longer available");
      error.code = "VEHICLE_NOT_AVAILABLE";
      throw error;
    }

    await connection.execute(
      `INSERT INTO rental_status_history
         (rental_id, changed_by_staff_id, old_status, new_status, note)
       VALUES (?, ?, NULL, 'picked_up', 'Immediate rental started by staff')`,
      [rentalId, staffId],
    );

    await connection.execute(
      `INSERT INTO payments
         (rental_id, purpose, method, amount, status, paid_at,
          recorded_by_staff_id, note)
       VALUES (?, 'Deposit', ?, ?, 'paid', NOW(), ?, 'Security deposit received at rental start')`,
      [rentalId, paymentMethod, (depositCents / 100).toFixed(2), staffId],
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return findById(rentalId);
};

module.exports = {
  findAll,
  findById,
  transition,
  returnBooking,
  createImmediateRental,
};
