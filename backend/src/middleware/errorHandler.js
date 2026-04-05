const notFoundHandler = (_req, _res, next) => {
  const error = new Error("Route not found.");
  error.statusCode = 404;
  next(error);
};

const errorHandler = (error, _req, res, _next) => {
  const statusCode = error.statusCode || 500;

  res.status(statusCode).json({
    error: error.message || "Internal server error.",
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
