export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // A unique MongoDB index can reject duplicate records.
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Record already exists"
    });
  }

  const status = err.statusCode || err.status || 500;

  // Don't expose stack traces or internal errors to clients.
  if (status >= 500) {
    req.log?.error({ errorType: err.name }, "Request failed");
  }

  res.status(status).json({
    success: false,
    message: status >= 500 ? "Internal server error" : err.message
  });
}