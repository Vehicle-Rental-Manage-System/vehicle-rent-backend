const express = require("express");

const { voidPayment } = require("../controllers/payment.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const managerRoles = ["owner", "admin", "manager"];

router.post(
  "/:id/void",
  authenticate,
  authorizeRoles(managerRoles),
  voidPayment,
);

module.exports = router;