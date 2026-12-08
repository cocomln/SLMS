export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error('[SLMS Server Error]', err);
  }

  // Map common PostgreSQL constraint codes cleanly
  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'A record with that unique identifier already exists.',
    });
  }
  if (err.code === '23503') {
    return res.status(400).json({
      success: false,
      message: 'Referenced record does not exist or cannot be removed while linked.',
    });
  }

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error.',
  });
}
