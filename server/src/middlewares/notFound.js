const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  return next(new AppError(404, 'ROUTE_NOT_FOUND', 'The requested route was not found'));
}

module.exports = notFound;
