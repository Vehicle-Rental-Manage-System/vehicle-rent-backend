require("dotenv").config();
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");

async function main() {
  const host = process.env.DB_HOST || "127.0.0.1";
  const connection = await mysql.createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
      host.toLowerCase()
    ),
    multipleStatements: true,
  });

  try {
    const schemaPath = path.join(__dirname, "..", "database", "schema.sql");
    const schema = fs.readFileSync(schemaPath, "utf8");
    await connection.query(schema);
    const [archiveColumn] = await connection.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'vehicles'
         AND COLUMN_NAME = 'archived_at'
       LIMIT 1`,
    );
    if (archiveColumn.length === 0) {
      await connection.query(
        "ALTER TABLE vehicles ADD COLUMN archived_at DATETIME DEFAULT NULL",
      );
    }
    console.log("Database schema created or verified successfully.");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Database setup failed:", error.message);
  process.exitCode = 1;
});
