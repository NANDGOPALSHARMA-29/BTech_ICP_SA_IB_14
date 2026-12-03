const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const authenticate = asyncHandler(async (req, res, next) => {
  const authorization = req.get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) {
    throw new AppError(401, 'AUTHENTICATION_REQUIRED', 'A bearer access token is required');
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'INVALID_TOKEN', 'The access token is invalid or expired');
  }

  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      throw new AppError(401, 'INVALID_TOKEN', 'The access token is invalid or expired');
    }
    throw error;
  }

  const user = await User.findById(claims.sub).select('+tokenVersion');
  if (!user || user.tokenVersion !== claims.tokenVersion) {
    throw new AppError(401, 'INVALID_TOKEN', 'The access token is invalid or expired');
  }

  req.user = user;
  return next();
});

module.exports = authenticate;
