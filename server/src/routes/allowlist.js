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
  return success(res, {
    apps: allowlist ? allowlist.apps : [],
    domains: allowlist ? allowlist.domains : [],
  });
}));

router.put('/', validate({ body: putAllowlistBody }), asyncHandler(async (req, res) => {
  const updates = {};
  if (req.validated.body.apps !== undefined) updates.apps = req.validated.body.apps;
  if (req.validated.body.domains !== undefined) updates.domains = req.validated.body.domains;

  const allowlist = await Allowlist.findOneAndUpdate(
    { userId: req.user._id },
    { $set: updates },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  return success(res, { apps: allowlist.apps, domains: allowlist.domains }, 'Allowlist updated');
}));

module.exports = router;
