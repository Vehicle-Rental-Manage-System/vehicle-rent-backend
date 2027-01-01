const express = require("express");

const {
  getPayments,
  voidPayment,
} = require("../controllers/payment.controller");
const {
  authenticate,
  authorizeRoles,
} = require("../middlewares/auth.middleware");

const router = express.Router();
const managerRoles = ["owner", "admin", "manager"];

router.get(
  "/",
  authenticate,
  authorizeRoles(managerRoles),
  getPayments,
);
router.post(
  "/:id/void",
  authenticate,
  authorizeRoles(managerRoles),
  voidPayment,
);

module.exports = router;