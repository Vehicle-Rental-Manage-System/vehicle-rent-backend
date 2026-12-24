const errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error(error);
  return res.status(500).json({
    message: "Internal server error",
  });
};

module.exports = errorMiddleware;