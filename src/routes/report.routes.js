const express = require("express");

const { getSummary } = require("../controllers/report.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const managerRoles = ["owner", "admin", "manager"];

router.get(
  "/summary",
  authenticate,
  authorizeRoles(managerRoles),
  getSummary,
);

module.exports = router;
