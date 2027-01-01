const reportModel = require("../models/report.model");

const getSummary = async (req, res, next) => {
  try {
    const summary = await reportModel.findSummary();
    const rentals = summary.bookings;
    const data = {
      ...summary,
      rentals,
      netCollected: summary.payments.netCollected,
      activeRentals: Number(
        rentals.byStatus.picked_up ?? rentals.byStatus.active ?? 0,
      ),
    };
    return res.status(200).json({ ok: true, data, summary: data });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getSummary };
