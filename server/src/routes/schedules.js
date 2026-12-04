const express = require('express');
const Schedule = require('../models/Schedule');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const {
  createScheduleBody,
  patchScheduleBody,
  scheduleIdParams,
} = require('../validation/schedules');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const schedules = await Schedule.find({ userId: req.user._id }).sort({ createdAt: -1 });
  return success(res, { schedules });
}));

router.post('/', validate({ body: createScheduleBody }), asyncHandler(async (req, res) => {
  const schedule = await Schedule.create({ ...req.validated.body, userId: req.user._id });
  return success(res, { schedule }, 'Schedule created', 201);
}));

router.patch('/:id', validate({ params: scheduleIdParams, body: patchScheduleBody }), asyncHandler(async (req, res) => {
  const schedule = await Schedule.findOneAndUpdate(
    { _id: req.validated.params.id, userId: req.user._id },
    { $set: req.validated.body },
    { returnDocument: 'after', runValidators: true },
  );
  if (!schedule) throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'Schedule not found');
  return success(res, { schedule }, 'Schedule updated');
}));

router.delete('/:id', validate({ params: scheduleIdParams }), asyncHandler(async (req, res) => {
  const schedule = await Schedule.findOneAndDelete({
    _id: req.validated.params.id,
    userId: req.user._id,
  });
  if (!schedule) throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'Schedule not found');
  return success(res, { scheduleId: schedule.id }, 'Schedule deleted');
}));

module.exports = router;
