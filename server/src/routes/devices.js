const express = require('express');
const { randomBytes } = require('node:crypto');
const Device = require('../models/Device');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const { hashPairingCode } = require('../utils/pairingCode');
const {
  deviceIdParams,
  deviceListQuery,
  pairBody,
  pairingCodeBody,
} = require('../validation/devices');

const router = express.Router();
const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;

router.post('/pair', validate({ body: pairBody }), asyncHandler(async (req, res) => {
  const now = new Date();
  const updated = await Device.findOneAndUpdate(
    {
      status: 'pending',
      pairingCodeHash: hashPairingCode(req.validated.body.pairingCode),
      pairingCodeExpiresAt: { $gt: now },
    },
    {
      $set: { status: 'paired', pairedAt: now, lastSeenAt: now },
      $unset: { pairingCodeHash: 1, pairingCodeExpiresAt: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) {
    throw new AppError(400, 'INVALID_PAIRING_CODE', 'The pairing code is invalid or expired');
  }
  return success(res, {
    device: {
      id: updated.id,
      name: updated.name,
      platform: updated.platform,
      pairedAt: updated.pairedAt,
    },
  }, 'Device paired successfully');
}));

router.use(authenticate);

router.post('/pairing-codes', validate({ body: pairingCodeBody }), asyncHandler(async (req, res) => {
  const { name, platform } = req.validated.body;
  const pairingCode = randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + PAIRING_CODE_TTL_MS);
  const device = await Device.create({
    userId: req.user._id,
    name,
    platform: platform || 'unknown',
    status: 'pending',
    pairingCodeHash: hashPairingCode(pairingCode),
    pairingCodeExpiresAt: expiresAt,
  });
  return success(
    res,
    { device: device.toJSON(), pairingCode, expiresAt },
    'Pairing code created',
    201,
  );
}));

router.get('/', validate({ query: deviceListQuery }), asyncHandler(async (req, res) => {
  const { limit, skip, status } = req.validated.query;
  const filter = { userId: req.user._id };
  if (status) filter.status = status;
  const [devices, total] = await Promise.all([
    Device.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Device.countDocuments(filter),
  ]);
  return success(res, { devices, total, limit, skip });
}));

router.delete('/:id', validate({ params: deviceIdParams }), asyncHandler(async (req, res) => {
  const device = await Device.findOneAndDelete({
    _id: req.validated.params.id,
    userId: req.user._id,
  });
  if (!device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Device not found');
  return success(res, { deviceId: device.id }, 'Device removed');
}));

module.exports = router;
