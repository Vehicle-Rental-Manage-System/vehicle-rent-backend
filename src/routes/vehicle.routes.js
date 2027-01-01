const express = require("express");

const {
  createVehicle,
  deleteVehicle,
  getAvailableVehicles,
  getVehicles,
  updateVehicle,
  updateVehicleStatus,
} = require("../controllers/vehicle.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(authenticate);
router.get(
  "/available",
  authorizeRoles("admin", "owner", "manager", "staff"),
  getAvailableVehicles,
);
router.get(
  "/",
  authorizeRoles("admin", "owner", "manager", "staff"),
  getVehicles,
);
router.patch(
  "/:id",
  authorizeRoles("admin", "owner", "manager"),
  updateVehicle,
);
router.patch(
  "/:id/status",
  authorizeRoles("admin", "owner", "manager", "staff"),
  updateVehicleStatus,
);
router.delete(
  "/:id",
  authorizeRoles("admin", "owner", "manager"),
  deleteVehicle,
);
router.post("/", authorizeRoles("admin", "owner", "manager"), createVehicle);

module.exports = router;