const mysql = require("mysql2/promise");
const env = require("./env");

const pool = mysql.createPool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
        env.DB_HOST.toLowerCase()
    ),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

const connectDB = async () => {
    try {
        const connection = await pool.getConnection();
        console.log("MySQL connected successfully!");
        connection.release();
    } catch (error) {
        console.error("MySQL connection failed:", error.message);
        throw error;
    }
};

module.exports = { pool, connectDB };