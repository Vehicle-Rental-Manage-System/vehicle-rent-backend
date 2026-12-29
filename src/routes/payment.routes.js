const express = require("express");

const {
  recordPayment,
  voidPayment,
} = require("../controllers/payment.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const managerRoles = ["owner", "admin", "manager"];

router.post(
  "/:id",
  authenticate,
  authorizeRoles(managerRoles),
  recordPayment,
);

router.post(
  "/:id/void",
  authenticate,
  authorizeRoles(managerRoles),
  voidPayment,
);

module.exports = router;