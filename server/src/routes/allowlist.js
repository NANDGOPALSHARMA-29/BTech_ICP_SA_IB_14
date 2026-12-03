const express = require('express');
const Allowlist = require('../models/Allowlist');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const { putAllowlistBody } = require('../validation/allowlist');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const allowlist = await Allowlist.findOne({ userId: req.user._id });
  return success(res, { domains: allowlist ? allowlist.domains : [] });
}));

router.put('/', validate({ body: putAllowlistBody }), asyncHandler(async (req, res) => {
  const allowlist = await Allowlist.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { domains: req.validated.body.domains } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  return success(res, { domains: allowlist.domains }, 'Allowlist updated');
}));

module.exports = router;
