const reportModel = require("../models/report.model");

const getSummary = async (req, res, next) => {
  try {
    const summary = await reportModel.findSummary();
    return res.status(200).json({ summary });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getSummary };
