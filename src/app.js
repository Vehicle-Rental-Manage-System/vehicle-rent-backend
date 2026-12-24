const express = require("express");

const authRoutes = require("./routes/auth.routes");
const bookingRoutes = require("./routes/booking.routes");
const errorMiddleware = require("./middlewares/error.middleware");

const app = express();

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/bookings", bookingRoutes);
app.use(errorMiddleware);

module.exports = app;