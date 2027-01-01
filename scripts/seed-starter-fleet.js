require("dotenv").config();
const mysql = require("mysql2/promise");

const vehicles = [
  {
    name: "Sample City Motorcycle",
    plateNumber: "SAMPLE-MOTO-001",
    category: "Motorcycle",
    vehicleType: "Motorbike",
    year: 2024,
    color: "Orange",
    price24h: 18,
    extraHourRate: 5,
    depositAmount: 60,
    kmLimit24h: 200,
    photoPath: "/media/sample-vehicles/motorcycle.svg",
  },
  {
    name: "Sample Electric Motorcycle",
    plateNumber: "SAMPLE-EMOTO-001",
    category: "Electric Motorcycle",
    vehicleType: "Motorbike",
    year: 2024,
    color: "Blue",
    price24h: 24,
    extraHourRate: 5,
    depositAmount: 80,
    kmLimit24h: 150,
    photoPath: "/media/sample-vehicles/electric-motorcycle.svg",
  },
  {
    name: "Sample City Bicycle",
    plateNumber: "SAMPLE-BIKE-001",
    category: "Bicycle",
    vehicleType: "Bicycle",
    year: 2024,
    color: "Green",
    price24h: 8,
    extraHourRate: 1,
    depositAmount: 20,
    kmLimit24h: 150,
    photoPath: "/media/sample-vehicles/bicycle.svg",
  },
  {
    name: "Sample Electric Bicycle",
    plateNumber: "SAMPLE-EBIKE-001",
    category: "Electric Bicycle",
    vehicleType: "Bicycle",
    year: 2024,
    color: "Blue",
    price24h: 14,
    extraHourRate: 1,
    depositAmount: 40,
    kmLimit24h: 150,
    photoPath: "/media/sample-vehicles/electric-bicycle.svg",
  },
];

async function main() {
  const host = process.env.DB_HOST || "127.0.0.1";
  const connection = await mysql.createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "vehicle_rental_db",
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
      host.toLowerCase(),
    ),
  });

  try {
    await connection.beginTransaction();
    let added = 0;

    for (const vehicle of vehicles) {
      const [categoryRows] = await connection.execute(
        `SELECT category_id
         FROM vehicle_categories
         WHERE LOWER(name) = LOWER(?) AND LOWER(vehicle_type) = LOWER(?)
         LIMIT 1`,
        [vehicle.category, vehicle.vehicleType],
      );
      let categoryId = categoryRows[0]?.category_id;
      if (!categoryId) {
        const [categoryResult] = await connection.execute(
          `INSERT INTO vehicle_categories
             (name, vehicle_type, default_24h_grace_mins)
           VALUES (?, ?, 0)`,
          [vehicle.category, vehicle.vehicleType],
        );
        categoryId = categoryResult.insertId;
      }

      const [rateRows] = await connection.execute(
        `SELECT rate_plan_id
         FROM rate_plans
         WHERE category_id = ?
           AND name = 'Sample daily'
           AND price_24h = ?
           AND extra_hour_rate = ?
           AND deposit_amount = ?
           AND km_limit_24h = ?
         LIMIT 1`,
        [
          categoryId,
          vehicle.price24h,
          vehicle.extraHourRate,
          vehicle.depositAmount,
          vehicle.kmLimit24h,
        ],
      );
      if (rateRows.length === 0) {
        await connection.execute(
          `INSERT INTO rate_plans
             (category_id, name, price_24h, extra_hour_rate, deposit_amount, km_limit_24h)
           VALUES (?, 'Sample daily', ?, ?, ?, ?)`,
          [
            categoryId,
            vehicle.price24h,
            vehicle.extraHourRate,
            vehicle.depositAmount,
            vehicle.kmLimit24h,
          ],
        );
      }

      const [vehicleRows] = await connection.execute(
        `SELECT vehicle_id
         FROM vehicles
         WHERE plate_number = ?
         LIMIT 1`,
        [vehicle.plateNumber],
      );
      let vehicleId = vehicleRows[0]?.vehicle_id;
      if (!vehicleId) {
        const [vehicleResult] = await connection.execute(
          `INSERT INTO vehicles
             (category_id, plate_number, make_model, year, color, odometer_km, status)
           VALUES (?, ?, ?, ?, ?, 0, 'available')`,
          [
            categoryId,
            vehicle.plateNumber,
            vehicle.name,
            vehicle.year,
            vehicle.color,
          ],
        );
        vehicleId = vehicleResult.insertId;
        added += 1;
      }

      const [photoRows] = await connection.execute(
        `SELECT photo_id
         FROM vehicle_photos
         WHERE vehicle_id = ? AND file_path = ?
         LIMIT 1`,
        [vehicleId, vehicle.photoPath],
      );
      if (photoRows.length === 0) {
        await connection.execute(
          `INSERT INTO vehicle_photos (vehicle_id, file_path, tag)
           VALUES (?, ?, 'main')`,
          [vehicleId, vehicle.photoPath],
        );
      }
    }

    await connection.commit();
    console.log(`Starter fleet ready: ${added} new sample vehicle(s); existing sample entries were kept.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Starter fleet setup failed:", error.message);
  process.exitCode = 1;
});
