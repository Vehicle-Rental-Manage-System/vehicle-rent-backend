const { pool } = require("../config/db");

const getCategoryDetails = (category) => ({
  motorcycle: { name: "Motorcycle", vehicleType: "Motorbike" },
  "electric-motorcycle": { name: "Electric Motorcycle", vehicleType: "Motorbike" },
  bicycle: { name: "Bicycle", vehicleType: "Bicycle" },
  "electric-bicycle": { name: "Electric Bicycle", vehicleType: "Bicycle" },
})[category];

const groupVehicleRows = (rows) => {
  const vehicles = new Map();
  for (const row of rows) {
    let vehicle = vehicles.get(row.vehicle_id);
    if (!vehicle) {
      vehicle = {
        vehicle_id: row.vehicle_id,
        plate_number: row.plate_number,
        make_model: row.make_model,
        year: row.year,
        color: row.color,
        status: row.status,
        vehicle_category: row.vehicle_category,
        vehicle_type: row.vehicle_type,
        photo_path: row.photo_path,
        rate_plans: [],
      };
      vehicles.set(row.vehicle_id, vehicle);
    }
    if (row.rate_plan_id != null) {
      vehicle.rate_plans.push({
        rate_plan_id: row.rate_plan_id,
        rate_plan_name: row.rate_plan_name,
        price_24h: row.price_24h,
        extra_hour_rate: row.extra_hour_rate,
        deposit_amount: row.deposit_amount,
        km_limit_24h: row.km_limit_24h,
      });
    }
  }

  return [...vehicles.values()];
};

const findAll = async () => {
  const [rows] = await pool.execute(
    `SELECT
       v.vehicle_id,
       v.plate_number,
       v.make_model,
       v.year,
       v.color,
       v.status,
       vc.name AS vehicle_category,
       vc.vehicle_type,
       (SELECT vp.file_path
        FROM vehicle_photos vp
        WHERE vp.vehicle_id = v.vehicle_id
        ORDER BY vp.photo_id
        LIMIT 1) AS photo_path,
       rp.rate_plan_id,
       rp.name AS rate_plan_name,
       rp.price_24h,
       rp.extra_hour_rate,
       rp.deposit_amount,
       rp.km_limit_24h
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     LEFT JOIN rate_plans rp ON rp.category_id = v.category_id
     WHERE v.archived_at IS NULL
       AND (
         LOWER(vc.name) LIKE '%motor%'
         OR LOWER(vc.name) LIKE '%bike%'
         OR LOWER(vc.name) LIKE '%bicycle%'
         OR LOWER(vc.name) LIKE '%scooter%'
         OR LOWER(vc.vehicle_type) LIKE '%motor%'
         OR LOWER(vc.vehicle_type) LIKE '%bike%'
         OR LOWER(vc.vehicle_type) LIKE '%bicycle%'
       )
     ORDER BY vc.name, v.make_model, v.plate_number, rp.price_24h, rp.rate_plan_id`,
  );

  return groupVehicleRows(rows);
};

const findAvailable = async (pickupAt, dueAt) => {
  const [rows] = await pool.execute(
    `SELECT
       v.vehicle_id,
       v.plate_number,
       v.make_model,
       v.year,
       v.color,
       v.status,
       vc.name AS vehicle_category,
       vc.vehicle_type,
       (SELECT vp.file_path
        FROM vehicle_photos vp
        WHERE vp.vehicle_id = v.vehicle_id
        ORDER BY vp.photo_id
        LIMIT 1) AS photo_path,
       rp.rate_plan_id,
       rp.name AS rate_plan_name,
       rp.price_24h,
       rp.extra_hour_rate,
       rp.deposit_amount,
       rp.km_limit_24h
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     LEFT JOIN rate_plans rp ON rp.category_id = v.category_id
     WHERE v.archived_at IS NULL
       AND LOWER(v.status) = 'available'
       AND (
         LOWER(vc.name) LIKE '%motor%'
         OR LOWER(vc.name) LIKE '%bike%'
         OR LOWER(vc.name) LIKE '%bicycle%'
         OR LOWER(vc.name) LIKE '%scooter%'
         OR LOWER(vc.vehicle_type) LIKE '%motor%'
         OR LOWER(vc.vehicle_type) LIKE '%bike%'
         OR LOWER(vc.vehicle_type) LIKE '%bicycle%'
       )
       AND NOT EXISTS (
         SELECT 1
         FROM rentals r
         WHERE r.vehicle_id = v.vehicle_id
           AND r.status IN ('pending', 'confirmed', 'picked_up')
           AND r.pickup_at < ?
           AND r.due_at > ?
       )
     ORDER BY vc.name, v.make_model, v.plate_number, rp.price_24h, rp.rate_plan_id`,
    [dueAt, pickupAt],
  );

  return groupVehicleRows(rows);
};

const updateStatus = async (vehicleId, status) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [vehicleRows] = await connection.execute(
      `SELECT v.vehicle_id
       FROM vehicles v
       JOIN vehicle_categories vc ON vc.category_id = v.category_id
       WHERE v.vehicle_id = ?
         AND v.archived_at IS NULL
         AND (
           LOWER(vc.name) LIKE '%motor%'
           OR LOWER(vc.name) LIKE '%bike%'
           OR LOWER(vc.name) LIKE '%bicycle%'
           OR LOWER(vc.name) LIKE '%scooter%'
           OR LOWER(vc.vehicle_type) LIKE '%motor%'
           OR LOWER(vc.vehicle_type) LIKE '%bike%'
           OR LOWER(vc.vehicle_type) LIKE '%bicycle%'
         )
       FOR UPDATE`,
      [vehicleId],
    );
    if (vehicleRows.length === 0) {
      const error = new Error("Vehicle not found");
      error.code = "VEHICLE_NOT_FOUND";
      throw error;
    }

    const [activeRentals] = await connection.execute(
      `SELECT rental_id
       FROM rentals
       WHERE vehicle_id = ?
         AND status = 'picked_up'
       LIMIT 1`,
      [vehicleId],
    );
    if (activeRentals.length > 0) {
      const error = new Error("Vehicle status is managed by its active rental");
      error.code = "VEHICLE_HAS_ACTIVE_RENTAL";
      throw error;
    }

    await connection.execute(
      `UPDATE vehicles
       SET status = ?
       WHERE vehicle_id = ?`,
      [status, vehicleId],
    );

    await connection.commit();
    return { vehicle_id: vehicleId, status };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const deleteOrArchive = async (vehicleId) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [vehicleRows] = await connection.execute(
      `SELECT v.vehicle_id
       FROM vehicles v
       JOIN vehicle_categories vc ON vc.category_id = v.category_id
       WHERE v.vehicle_id = ?
         AND v.archived_at IS NULL
         AND (
           LOWER(vc.name) LIKE '%motor%'
           OR LOWER(vc.name) LIKE '%bike%'
           OR LOWER(vc.name) LIKE '%bicycle%'
           OR LOWER(vc.name) LIKE '%scooter%'
           OR LOWER(vc.vehicle_type) LIKE '%motor%'
           OR LOWER(vc.vehicle_type) LIKE '%bike%'
           OR LOWER(vc.vehicle_type) LIKE '%bicycle%'
         )
       FOR UPDATE`,
      [vehicleId],
    );
    if (vehicleRows.length === 0) {
      const error = new Error("Vehicle not found");
      error.code = "VEHICLE_NOT_FOUND";
      throw error;
    }

    const [openRentals] = await connection.execute(
      `SELECT rental_id
       FROM rentals
       WHERE vehicle_id = ?
         AND status IN ('pending', 'confirmed', 'picked_up', 'overdue')
       LIMIT 1`,
      [vehicleId],
    );
    if (openRentals.length > 0) {
      const error = new Error(
        "A vehicle with a pending, confirmed, active, or overdue rental cannot be removed",
      );
      error.code = "VEHICLE_HAS_OPEN_RENTAL";
      throw error;
    }

    const [historyRows] = await connection.execute(
      `SELECT
         (SELECT COUNT(*) FROM rentals WHERE vehicle_id = ?) AS rental_count,
         (SELECT COUNT(*) FROM maintenance_logs WHERE vehicle_id = ?) AS maintenance_count,
         (SELECT COUNT(*) FROM inspection_reports WHERE vehicle_id = ?) AS inspection_count`,
      [vehicleId, vehicleId, vehicleId],
    );
    const history = historyRows[0];
    if (
      Number(history.rental_count) > 0 ||
      Number(history.maintenance_count) > 0 ||
      Number(history.inspection_count) > 0
    ) {
      await connection.execute(
        `UPDATE vehicles
         SET archived_at = NOW(), status = 'unavailable'
         WHERE vehicle_id = ? AND archived_at IS NULL`,
        [vehicleId],
      );
      await connection.commit();
      return { vehicle_id: vehicleId, action: "archived", photo_paths: [] };
    }

    const [photos] = await connection.execute(
      `SELECT file_path
       FROM vehicle_photos
       WHERE vehicle_id = ?
       FOR UPDATE`,
      [vehicleId],
    );
    await connection.execute(
      `DELETE FROM vehicle_photos
       WHERE vehicle_id = ?`,
      [vehicleId],
    );
    const [deleteResult] = await connection.execute(
      `DELETE FROM vehicles
       WHERE vehicle_id = ? AND archived_at IS NULL`,
      [vehicleId],
    );
    if (deleteResult.affectedRows !== 1) {
      const error = new Error("Vehicle not found");
      error.code = "VEHICLE_NOT_FOUND";
      throw error;
    }

    await connection.commit();
    return {
      vehicle_id: vehicleId,
      action: "deleted",
      photo_paths: photos.map((photo) => photo.file_path),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const update = async ({
  vehicleId,
  name,
  plateNumber,
  category,
  year,
  color,
  ratePlanId,
  ratePlanName,
  price24h,
  extraHourRate,
  depositAmount,
  kmLimit24h,
  photoPath,
}) => {
  const categoryDetails = getCategoryDetails(category);
  if (!categoryDetails) {
    const error = new Error("Unsupported vehicle category");
    error.code = "INVALID_VEHICLE_CATEGORY";
    throw error;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [vehicleRows] = await connection.execute(
      `SELECT v.vehicle_id, v.category_id
       FROM vehicles v
       JOIN vehicle_categories vc ON vc.category_id = v.category_id
       WHERE v.vehicle_id = ?
         AND v.archived_at IS NULL
         AND (
           LOWER(vc.name) LIKE '%motor%'
           OR LOWER(vc.name) LIKE '%bike%'
           OR LOWER(vc.name) LIKE '%bicycle%'
           OR LOWER(vc.name) LIKE '%scooter%'
           OR LOWER(vc.vehicle_type) LIKE '%motor%'
           OR LOWER(vc.vehicle_type) LIKE '%bike%'
           OR LOWER(vc.vehicle_type) LIKE '%bicycle%'
         )
       FOR UPDATE`,
      [vehicleId],
    );
    const vehicle = vehicleRows[0];
    if (!vehicle) {
      const error = new Error("Vehicle not found");
      error.code = "VEHICLE_NOT_FOUND";
      throw error;
    }

    const [targetCategoryRows] = await connection.execute(
      `SELECT category_id
       FROM vehicle_categories
       WHERE LOWER(name) = LOWER(?) AND LOWER(vehicle_type) = LOWER(?)
       LIMIT 1
       FOR UPDATE`,
      [categoryDetails.name, categoryDetails.vehicleType],
    );
    let categoryId = targetCategoryRows[0]?.category_id;
    if (!categoryId) {
      const [categoryResult] = await connection.execute(
        `INSERT INTO vehicle_categories (name, vehicle_type, default_24h_grace_mins)
         VALUES (?, ?, 0)`,
        [categoryDetails.name, categoryDetails.vehicleType],
      );
      categoryId = categoryResult.insertId;
    }

    if (Number(categoryId) !== Number(vehicle.category_id)) {
      const [rentalRows] = await connection.execute(
        `SELECT rental_id
         FROM rentals
         WHERE vehicle_id = ?
         LIMIT 1`,
        [vehicleId],
      );
      if (rentalRows.length > 0) {
        const error = new Error(
          "A vehicle's category cannot be changed after it has rental history",
        );
        error.code = "VEHICLE_HAS_RENTAL_HISTORY";
        throw error;
      }
    }

    let targetRatePlanId;
    if (ratePlanId && Number(categoryId) === Number(vehicle.category_id)) {
      const [ratePlanRows] = await connection.execute(
        `SELECT rate_plan_id
         FROM rate_plans
         WHERE rate_plan_id = ? AND category_id = ?
         LIMIT 1
         FOR UPDATE`,
        [ratePlanId, categoryId],
      );
      if (ratePlanRows.length === 0) {
        const error = new Error("The selected shared rate plan no longer exists");
        error.code = "VEHICLE_RATE_PLAN_NOT_FOUND";
        throw error;
      }
      targetRatePlanId = ratePlanRows[0].rate_plan_id;
    } else {
      const [ratePlanRows] = await connection.execute(
        `SELECT rate_plan_id
         FROM rate_plans
         WHERE category_id = ? AND name = ?
         ORDER BY rate_plan_id
         LIMIT 1
         FOR UPDATE`,
        [categoryId, ratePlanName],
      );
      targetRatePlanId = ratePlanRows[0]?.rate_plan_id;
    }

    if (targetRatePlanId) {
      await connection.execute(
        `UPDATE rate_plans
         SET name = ?, price_24h = ?, extra_hour_rate = ?,
             deposit_amount = ?, km_limit_24h = ?
         WHERE rate_plan_id = ? AND category_id = ?`,
        [
          ratePlanName,
          price24h,
          extraHourRate,
          depositAmount,
          kmLimit24h,
          targetRatePlanId,
          categoryId,
        ],
      );
    } else {
      const [ratePlanResult] = await connection.execute(
        `INSERT INTO rate_plans
           (category_id, name, price_24h, extra_hour_rate, deposit_amount, km_limit_24h)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          categoryId,
          ratePlanName,
          price24h,
          extraHourRate,
          depositAmount,
          kmLimit24h,
        ],
      );
      targetRatePlanId = ratePlanResult.insertId;
    }

    await connection.execute(
      `UPDATE vehicles
       SET category_id = ?, plate_number = ?, make_model = ?, year = ?, color = ?
       WHERE vehicle_id = ? AND archived_at IS NULL`,
      [categoryId, plateNumber, name, year || null, color || null, vehicleId],
    );

    let oldPhotoPath = null;
    if (photoPath !== undefined) {
      const [photoRows] = await connection.execute(
        `SELECT photo_id, file_path
         FROM vehicle_photos
         WHERE vehicle_id = ?
         ORDER BY photo_id
         LIMIT 1
         FOR UPDATE`,
        [vehicleId],
      );
      if (photoRows.length > 0) {
        oldPhotoPath = photoRows[0].file_path;
        await connection.execute(
          `UPDATE vehicle_photos
           SET file_path = ?
           WHERE photo_id = ?`,
          [photoPath, photoRows[0].photo_id],
        );
      } else {
        await connection.execute(
          `INSERT INTO vehicle_photos (vehicle_id, file_path, tag)
           VALUES (?, ?, 'main')`,
          [vehicleId, photoPath],
        );
      }
    }

    await connection.commit();
    return { vehicle_id: vehicleId, old_photo_path: oldPhotoPath };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const create = async ({
  name,
  plateNumber,
  category,
  year,
  color,
  ratePlanName,
  price24h,
  extraHourRate,
  depositAmount,
  kmLimit24h,
  photoPath,
}) => {
  const categoryDetails = getCategoryDetails(category);
  if (!categoryDetails) {
    const error = new Error("Unsupported vehicle category");
    error.code = "INVALID_VEHICLE_CATEGORY";
    throw error;
  }

  const connection = await pool.getConnection();
  let vehicleId;
  try {
    await connection.beginTransaction();

    const [categoryRows] = await connection.execute(
      `SELECT category_id
       FROM vehicle_categories
       WHERE LOWER(name) = LOWER(?) AND LOWER(vehicle_type) = LOWER(?)
       LIMIT 1
       FOR UPDATE`,
      [categoryDetails.name, categoryDetails.vehicleType],
    );
    let categoryId = categoryRows[0]?.category_id;
    if (!categoryId) {
      const [categoryResult] = await connection.execute(
        `INSERT INTO vehicle_categories (name, vehicle_type, default_24h_grace_mins)
         VALUES (?, ?, 0)`,
        [categoryDetails.name, categoryDetails.vehicleType],
      );
      categoryId = categoryResult.insertId;
    }

    const [rateRows] = await connection.execute(
      `SELECT rate_plan_id
       FROM rate_plans
       WHERE category_id = ?
         AND name = ?
         AND price_24h = ?
         AND extra_hour_rate = ?
         AND deposit_amount = ?
         AND km_limit_24h = ?
       LIMIT 1
       FOR UPDATE`,
      [
        categoryId,
        ratePlanName,
        price24h,
        extraHourRate,
        depositAmount,
        kmLimit24h,
      ],
    );
    if (rateRows.length === 0) {
      await connection.execute(
        `INSERT INTO rate_plans
           (category_id, name, price_24h, extra_hour_rate, deposit_amount, km_limit_24h)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          categoryId,
          ratePlanName,
          price24h,
          extraHourRate,
          depositAmount,
          kmLimit24h,
        ],
      );
    }

    const [vehicleResult] = await connection.execute(
      `INSERT INTO vehicles
         (category_id, plate_number, make_model, year, color, odometer_km, status)
       VALUES (?, ?, ?, ?, ?, 0, 'available')`,
      [categoryId, plateNumber, name, year || null, color || null],
    );
    vehicleId = vehicleResult.insertId;

    await connection.execute(
      `INSERT INTO vehicle_photos (vehicle_id, file_path, tag)
       VALUES (?, ?, 'main')`,
      [vehicleId, photoPath],
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const [rows] = await pool.execute(
    `SELECT v.vehicle_id, v.plate_number, v.make_model, v.year, v.color, v.status,
            vc.name AS vehicle_category, vc.vehicle_type
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE v.vehicle_id = ?`,
    [vehicleId],
  );
  return rows[0] || null;
};

module.exports = { findAll, findAvailable, updateStatus, update, deleteOrArchive, create };