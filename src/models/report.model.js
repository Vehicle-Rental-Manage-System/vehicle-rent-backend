const { pool } = require("../config/db");

const findSummary = async () => {
  const [bookingRows] = await pool.execute(
    `SELECT status, COUNT(*) AS count
     FROM rentals
     GROUP BY status`,
  );

  const [paymentRows] = await pool.execute(
    `SELECT purpose, status, COUNT(*) AS count, SUM(amount) AS total
     FROM payments
     GROUP BY purpose, status`,
  );

  const [vehicleRows] = await pool.execute(
    `SELECT status, COUNT(*) AS count
     FROM vehicles
     WHERE archived_at IS NULL
     GROUP BY status`,
  );

  const [customerRows] = await pool.execute(
    `SELECT COUNT(*) AS count
     FROM tourists`,
  );

  const [monthlyPaymentRows] = await pool.execute(
    `SELECT COALESCE(
       SUM(
         CASE
           WHEN status = 'paid' THEN amount
           WHEN status = 'refunded' THEN -amount
           ELSE 0
         END
       ),
       0
     ) AS net_collected
     FROM payments
     WHERE paid_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
       AND paid_at < DATE_FORMAT(
         DATE_ADD(CURRENT_DATE, INTERVAL 1 MONTH),
         '%Y-%m-01'
       )`,
  );

  const bookingsByStatus = {};
  let totalBookings = 0;
  for (const row of bookingRows) {
    bookingsByStatus[row.status] = Number(row.count);
    totalBookings += Number(row.count);
  }

  const payments = {
    paidDeposits: 0,
    paidPayments: 0,
    refunded: 0,
    voided: 0,
  };

  for (const row of paymentRows) {
    const total = Number(row.total) || 0;
    if (row.status === "paid" && row.purpose === "Deposit") {
      payments.paidDeposits += total;
    } else if (row.status === "paid" && row.purpose === "Payment") {
      payments.paidPayments += total;
    } else if (row.status === "refunded" && row.purpose === "Refund") {
      payments.refunded += total;
    } else if (row.status === "voided") {
      payments.voided += total;
    }
  }

  const vehiclesByStatus = {};
  let totalVehicles = 0;
  for (const row of vehicleRows) {
    vehiclesByStatus[row.status] = Number(row.count);
    totalVehicles += Number(row.count);
  }

  return {
    bookings: {
      total: totalBookings,
      byStatus: bookingsByStatus,
    },
    payments: {
      ...payments,
      netCollected:
        payments.paidDeposits + payments.paidPayments - payments.refunded,
      monthlyNetCollected: Number(monthlyPaymentRows[0].net_collected) || 0,
    },
    vehicles: {
      total: totalVehicles,
      byStatus: vehiclesByStatus,
    },
    customers: {
      total: Number(customerRows[0].count),
    },
  };
};

module.exports = { findSummary };
