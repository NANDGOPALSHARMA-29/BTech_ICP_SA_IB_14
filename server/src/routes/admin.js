const express = require('express');
const User = require('../models/User');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const { pagination } = require('../validation/common');

const router = express.Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/users', validate({ query: pagination }), asyncHandler(async (req, res) => {
  const { limit, skip } = req.validated.query;
  const [users, total] = await Promise.all([
    User.find().select('name email role createdAt').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(),
  ]);
  return success(res, { users, total, limit, skip });
}));

module.exports = router;
