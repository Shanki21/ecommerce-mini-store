import mongoSanitize from "express-mongo-sanitize";

export const validate = (schema, source = "body") => (req, res, next) => {
  const input = req[source] ?? {};

  // Reject MongoDB operator keys rather than changing req.query.
  // Express 5 exposes req.query as a read-only getter.
  if (mongoSanitize.has(input)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request fields"
    });
  }

  const result = schema.safeParse(input);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: result.error.issues.map(issue => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  // Controllers use only validated, approved inputs.
  req.validated = { ...req.validated, [source]: result.data };
  next();
};