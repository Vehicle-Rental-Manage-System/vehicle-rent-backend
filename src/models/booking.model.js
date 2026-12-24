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
       v.plate_number,
       v.make_model,
       s.full_name AS created_by_name
     FROM rentals r
     JOIN tourists t ON t.tourist_id = r.tourist_id
     JOIN vehicles v ON v.vehicle_id = r.vehicle_id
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
       v.plate_number,
       v.make_model,
       v.status AS vehicle_status,
       s.full_name AS created_by_name
     FROM rentals r
     JOIN tourists t ON t.tourist_id = r.tourist_id
     JOIN vehicles v ON v.vehicle_id = r.vehicle_id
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
      await connection.execute(
        `SELECT vehicle_id
         FROM vehicles
         WHERE vehicle_id = ?
         FOR UPDATE`,
        [booking.vehicle_id],
      );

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
          "Booking conflicts with another active reservation",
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

module.exports = {
  findAll,
  findById,
  transition,
};
