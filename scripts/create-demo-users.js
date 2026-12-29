require("dotenv").config();
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");

async function main() {
  const host = process.env.DB_HOST || "127.0.0.1";
  const db = await mysql.createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "vehicle_rental_db",
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
      host.toLowerCase()
    ),
  });
  const accounts = [
    { name: "Demo Staff", role: "staff", email: "staff@ridewise.local", password: "Staff@12345" },
    { name: "Demo Manager", role: "manager", email: "manager@ridewise.local", password: "Manager@12345" },
  ];
  for (const user of accounts) {
    const hash = await bcrypt.hash(user.password, 12);
    await db.execute(
      `INSERT INTO staff (full_name, role, email, password_hash, is_active)
       VALUES (?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE full_name=VALUES(full_name), role=VALUES(role), password_hash=VALUES(password_hash), is_active=TRUE`,
      [user.name, user.role, user.email, hash]
    );
    console.log(`Created/updated ${user.role}: ${user.email}`);
  }
  await db.end();
}
main().catch(err => { console.error(err); process.exit(1); });
