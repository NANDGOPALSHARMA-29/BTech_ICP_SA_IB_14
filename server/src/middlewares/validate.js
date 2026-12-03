const AppError = require('../utils/AppError');

function validate(schemas) {
  return function validateRequest(req, res, next) {
    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: [part, ...issue.path].join('.'),
          message: issue.message,
        }));
        return next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
      }
      req.validated = req.validated || {};
      req.validated[part] = result.data;
    }
    return next();
  };
}

module.exports = validate;
