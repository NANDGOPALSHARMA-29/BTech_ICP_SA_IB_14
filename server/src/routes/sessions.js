const express = require('express');
const Device = require('../models/Device');
const Session = require('../models/Session');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const {
  createSessionBody,
  patchSessionBody,
  sessionIdParams,
  sessionListQuery,
} = require('../validation/sessions');

const router = express.Router();
router.use(authenticate);

router.post('/', validate({ body: createSessionBody }), asyncHandler(async (req, res) => {
  const { deviceId, plannedDurationMinutes } = req.validated.body;
  const device = await Device.findOne({ _id: deviceId, userId: req.user._id, status: 'paired' });
  if (!device) throw new AppError(404, 'DEVICE_NOT_FOUND', 'A paired device owned by this user was not found');
  try {
    const session = await Session.create({
      userId: req.user._id,
      deviceId: device._id,
      plannedDurationMinutes,
      startedAt: new Date(),
      status: 'active',
    });
    return success(res, { session }, 'Focus session started', 201);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'ACTIVE_SESSION_EXISTS', 'This device already has an active session');
    }
    throw error;
  }
}));

router.patch('/:id', validate({ params: sessionIdParams, body: patchSessionBody }), asyncHandler(async (req, res) => {
  const filter = { _id: req.validated.params.id, userId: req.user._id };
  const existing = await Session.findOne(filter);
  if (!existing) throw new AppError(404, 'SESSION_NOT_FOUND', 'Session not found');
  if (existing.status !== 'active') {
    throw new AppError(409, 'SESSION_ALREADY_ENDED', 'Only an active session can be updated');
  }

  const { status, plannedDurationMinutes } = req.validated.body;
  const changes = {};
  if (plannedDurationMinutes !== undefined) changes.plannedDurationMinutes = plannedDurationMinutes;
  if (status) {
    changes.status = status;
    changes.endedAt = new Date();
  }
  const session = await Session.findOneAndUpdate(
    { ...filter, status: 'active' },
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  );
  if (!session) {
    throw new AppError(409, 'SESSION_ALREADY_ENDED', 'The session was ended by another request');
  }
  return success(res, { session }, 'Session updated');
}));

router.get('/', validate({ query: sessionListQuery }), asyncHandler(async (req, res) => {
  const { from, to, limit, skip, status } = req.validated.query;
  const filter = { userId: req.user._id };
  if (status) filter.status = status;
  if (from || to) {
    filter.startedAt = {};
    if (from) filter.startedAt.$gte = new Date(from);
    if (to) filter.startedAt.$lte = new Date(to);
  }
  const [sessions, total] = await Promise.all([
    Session.find(filter).sort({ startedAt: -1 }).skip(skip).limit(limit).populate('deviceId', 'name platform'),
    Session.countDocuments(filter),
  ]);
  return success(res, { sessions, total, limit, skip });
}));

module.exports = router;
