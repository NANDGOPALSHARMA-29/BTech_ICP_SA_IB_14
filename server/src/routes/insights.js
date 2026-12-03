const express = require('express');
const Session = require('../models/Session');
const authenticate = require('../middlewares/authenticate');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const { calculateInsights } = require('../utils/insights');

const router = express.Router();
router.use(authenticate);

function resolveSafeTimezone(rawTz) {
  if (typeof rawTz !== 'string' || !rawTz.trim()) return 'UTC';
  const candidate = rawTz.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

router.get('/', asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const timezone = resolveSafeTimezone(req.query.tz);

  const [summaryRows, dailyRows, completedDayRows, hourlyRows] = await Promise.all([
    Session.aggregate([
      { $match: { userId } },
      {
        $project: {
          status: 1,
          durationMs: {
            $max: [0, { $subtract: [{ $ifNull: ['$endedAt', '$$NOW'] }, '$startedAt'] }],
          },
        },
      },
      {
        $group: {
          _id: null,
          totalMs: { $sum: '$durationMs' },
          completedSessions: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          terminalSessions: { $sum: { $cond: [{ $in: ['$status', ['completed', 'cancelled']] }, 1, 0] } },
        },
      },
    ]),
    Session.aggregate([
      { $match: { userId } },
      {
        $project: {
          day: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt', timezone } },
          durationMs: {
            $max: [0, { $subtract: [{ $ifNull: ['$endedAt', '$$NOW'] }, '$startedAt'] }],
          },
        },
      },
      { $group: { _id: '$day', totalMs: { $sum: '$durationMs' } } },
    ]),
    Session.aggregate([
      { $match: { userId, status: 'completed', endedAt: { $exists: true } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$endedAt', timezone } },
        },
      },
    ]),
    Session.aggregate([
      { $match: { userId } },
      {
        $project: {
          hour: { $hour: { date: '$startedAt', timezone } },
          durationMs: {
            $max: [0, { $subtract: [{ $ifNull: ['$endedAt', '$$NOW'] }, '$startedAt'] }],
          },
        },
      },
      { $group: { _id: '$hour', totalMs: { $sum: '$durationMs' } } },
    ]),
  ]);

  return success(
    res,
    calculateInsights(summaryRows, dailyRows, completedDayRows, new Date(), hourlyRows, timezone),
  );
}));

module.exports = router;
