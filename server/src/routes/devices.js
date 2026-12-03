const express = require('express');
const bcrypt = require('bcryptjs');
const { randomBytes } = require('node:crypto');
const Device = require('../models/Device');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const {
  deviceIdParams,
  deviceListQuery,
  pairBody,
  pairingCodeBody,
} = require('../validation/devices');

const router = express.Router();
const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;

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
    pairingCodeHash: await bcrypt.hash(pairingCode, 12),
    pairingCodeExpiresAt: expiresAt,
  });
  return success(
    res,
    { device: device.toJSON(), pairingCode, expiresAt },
    'Pairing code created',
    201,
  );
}));

router.post('/pair', validate({ body: pairBody }), asyncHandler(async (req, res) => {
  const { pairingCode } = req.validated.body;
  const now = new Date();
  const pendingDevices = await Device.find({
    userId: req.user._id,
    status: 'pending',
    pairingCodeExpiresAt: { $gt: now },
  }).select('+pairingCodeHash');

  let matchedDevice;
  for (const device of pendingDevices) {
    if (device.pairingCodeHash && await bcrypt.compare(pairingCode, device.pairingCodeHash)) {
      matchedDevice = device;
      break;
    }
  }
  if (!matchedDevice) {
    throw new AppError(400, 'INVALID_PAIRING_CODE', 'The pairing code is invalid or expired');
  }

  const updated = await Device.findOneAndUpdate(
    {
      _id: matchedDevice._id,
      userId: req.user._id,
      status: 'pending',
      pairingCodeExpiresAt: { $gt: now },
    },
    {
      $set: { status: 'paired', pairedAt: now, lastSeenAt: now },
      $unset: { pairingCodeHash: 1, pairingCodeExpiresAt: 1 },
    },
    { new: true, runValidators: true },
  );
  if (!updated) {
    throw new AppError(409, 'PAIRING_CODE_ALREADY_USED', 'The pairing code has already been used');
  }
  return success(res, { device: updated.toJSON() }, 'Device paired successfully');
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
