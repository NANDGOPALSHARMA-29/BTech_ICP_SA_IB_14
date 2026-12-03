const express = require('express');
const Session = require('../models/Session');
const authenticate = require('../middlewares/authenticate');
const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const { calculateInsights } = require('../utils/insights');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [summaryRows, dailyRows, completedDayRows] = await Promise.all([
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
          day: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt', timezone: 'UTC' } },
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
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$endedAt', timezone: 'UTC' } },
        },
      },
    ]),
  ]);

  return success(res, calculateInsights(summaryRows, dailyRows, completedDayRows));
}));

module.exports = router;
