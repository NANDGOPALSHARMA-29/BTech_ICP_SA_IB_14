const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateInsights } = require('../src/utils/insights');

test('insights calculate weekly totals, completion percentage, and consecutive completed days', () => {
  const result = calculateInsights(
    [{ totalMs: 90 * 60000, completedSessions: 3, terminalSessions: 4 }],
    [
      { _id: '2026-12-01', totalMs: 30 * 60000 },
      { _id: '2026-12-02', totalMs: 60 * 60000 },
    ],
    [{ _id: '2026-12-02' }, { _id: '2026-12-01' }],
    new Date('2026-12-02T18:00:00Z'),
  );

  assert.equal(result.totalFocusMinutes, 90);
  assert.equal(result.weeklyFocusMinutes, 90);
  assert.equal(result.completionRate, 75);
  assert.equal(result.currentStreakDays, 2);
  assert.deepEqual(result.dailyFocus.slice(-2), [
    { date: '2026-12-01', focusMinutes: 30 },
    { date: '2026-12-02', focusMinutes: 60 },
  ]);
});

test('insights use yesterday for a still-current streak and return zero-safe metrics', () => {
  const result = calculateInsights(
    [],
    [],
    [{ _id: '2026-12-01' }],
    new Date('2026-12-02T09:00:00Z'),
  );
  assert.equal(result.currentStreakDays, 1);
  assert.equal(result.completionRate, 0);
  assert.equal(result.totalFocusMinutes, 0);
  assert.equal(result.dailyFocus.length, 7);
  assert.equal(result.weeklyFocus.length, 4);
  assert.equal(result.bestFocusHours, null);
});

test('insights compute 4-week buckets and peak focus hours', () => {
  const result = calculateInsights(
    [{ totalMs: 120 * 60000, completedSessions: 2, terminalSessions: 2 }],
    [{ _id: '2026-12-02', totalMs: 120 * 60000 }],
    [{ _id: '2026-12-02' }],
    new Date('2026-12-02T12:00:00Z'),
    [{ _id: 9, totalMs: 90 * 60000 }, { _id: 14, totalMs: 30 * 60000 }],
  );
  assert.equal(result.weeklyFocus.at(-1).label, 'This week');
  assert.equal(result.weeklyFocus.at(-1).focusMinutes, 120);
  assert.equal(result.bestFocusHours, '9:00 AM – 10:00 AM');
});
