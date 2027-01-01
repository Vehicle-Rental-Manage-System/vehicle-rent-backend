const express = require("express");

const {
<<<<<<< HEAD
  recordPayment,
=======
  getPayments,
>>>>>>> origin/main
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