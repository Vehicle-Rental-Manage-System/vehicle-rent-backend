const express = require("express");

const {
  getStaff,
  createStaff,
  setStaffActive,
} = require("../controllers/staff.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const managerRoles = ["owner", "admin", "manager"];

router.use(authenticate, authorizeRoles(managerRoles));

router.get("/", getStaff);
router.post("/", createStaff);
router.patch("/:id/status", setStaffActive);

module.exports = router;
