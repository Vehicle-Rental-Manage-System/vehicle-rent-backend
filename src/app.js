const express = require("express");
const path = require("node:path");
const authRoutes = require("./routes/auth.routes");
const bookingRoutes = require("./routes/booking.routes");
const paymentRoutes = require("./routes/payment.routes");
const reportRoutes = require("./routes/report.routes");
const staffRoutes = require("./routes/staff.routes");
const vehicleRoutes = require("./routes/vehicle.routes");
const errorMiddleware = require("./middlewares/error.middleware");
const env = require("./config/env");
const { pool } = require("./config/db");

const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = (env.FRONTEND_URL || "http://localhost:5500").split(",").map(v => v.trim());
  if (!origin || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):55\d\d$/.test(origin)) {
    res.header("Access-Control-Allow-Origin", origin || "*");
    res.header("Vary", "Origin");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "8mb" }));
app.use(
  "/media/vehicles",
  express.static(path.join(__dirname, "..", "uploads", "vehicles")),
);
app.use(
  "/media/sample-vehicles",
  express.static(path.join(__dirname, "..", "public", "vehicles")),
);
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", service: "vehicle-rental-api", database: "connected" });
  } catch (error) {
    res.status(503).json({
      status: "degraded",
      service: "vehicle-rental-api",
      database: "unavailable",
      message: error.message,
    });
  }
});
app.use("/api/auth", authRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use(errorMiddleware);
module.exports = app;
