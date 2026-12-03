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
});
