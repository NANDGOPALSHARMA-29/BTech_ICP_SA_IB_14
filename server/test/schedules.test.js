const test = require('node:test');
const assert = require('node:assert/strict');
const { createScheduleBody, patchScheduleBody } = require('../src/validation/schedules');

const validSchedule = {
  name: 'Weekday focus',
  startTime: '09:00',
  endTime: '17:00',
  weekdays: [1, 2, 3, 4, 5],
};

test('schedule validates unique weekdays and applies safe defaults', () => {
  const parsed = createScheduleBody.parse(validSchedule);
  assert.equal(parsed.timezone, 'UTC');
  assert.equal(parsed.enabled, true);
  assert.equal(createScheduleBody.safeParse({ ...validSchedule, weekdays: [1, 1] }).success, false);
  assert.equal(createScheduleBody.safeParse({ ...validSchedule, timezone: 'Not/A_Timezone' }).success, false);
});

test('schedule times require 24-hour HH:mm and patches require a field', () => {
  assert.equal(createScheduleBody.safeParse({ ...validSchedule, startTime: '9 AM' }).success, false);
  assert.deepEqual(patchScheduleBody.parse({ enabled: false }), { enabled: false });
  assert.equal(patchScheduleBody.safeParse({}).success, false);
});
