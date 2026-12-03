const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const { loginBody, registerBody } = require('../validation/auth');

const router = express.Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts; try again later' },
  },
});

function issueAccessToken(user) {
  return jwt.sign(
    { tokenVersion: user.tokenVersion },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', subject: user.id, expiresIn: process.env.JWT_EXPIRES_IN || '1h' },
  );
}

router.post('/register', authRateLimit, validate({ body: registerBody }), asyncHandler(async (req, res) => {
  const { name, email, password } = req.validated.body;
  if (await User.exists({ email })) {
    throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
  }
  const user = new User({ name, email, role: 'USER' });
  await user.setPassword(password);
  await user.save();
  return success(res, { user: user.toJSON(), accessToken: issueAccessToken(user) }, 'Account registered', 201);
}));

router.post('/login', authRateLimit, validate({ body: loginBody }), asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  if (!user || !(await user.verifyPassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  return success(res, { user: user.toJSON(), accessToken: issueAccessToken(user) }, 'Login successful');
}));

router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  return success(res, {}, 'Logged out successfully');
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => (
  success(res, { user: req.user.toJSON() })
)));

module.exports = router;
