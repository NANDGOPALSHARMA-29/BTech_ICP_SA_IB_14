function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body contains invalid JSON' },
    });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds the 1 MB limit' },
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      error: { code: 'RESOURCE_CONFLICT', message: 'A resource with that value already exists' },
    });
  }

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'The submitted data is invalid' },
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_ID', message: 'A resource identifier is invalid' },
    });
  }

  const statusCode = error.statusCode || error.status || 500;
  const payload = {
    success: false,
    error: {
      code: error.code || 'INTERNAL_SERVER_ERROR',
      message: statusCode >= 500 && !error.isOperational
        ? 'An unexpected server error occurred'
        : error.message,
    },
  };
  if (error.details && statusCode < 500) payload.error.details = error.details;
  if (statusCode >= 500 && !error.isOperational) console.error(error);
  return res.status(statusCode).json(payload);
}

module.exports = errorHandler;
