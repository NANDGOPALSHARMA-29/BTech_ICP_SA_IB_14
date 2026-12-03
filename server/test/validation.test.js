const test = require('node:test');
const assert = require('node:assert/strict');
const { registerBody } = require('../src/validation/auth');
const { putAllowlistBody } = require('../src/validation/allowlist');
const { pairBody } = require('../src/validation/devices');
const { sessionListQuery } = require('../src/validation/sessions');
const { createScheduleBody } = require('../src/validation/schedules');

test('registration rejects privilege escalation and bcrypt-truncated passwords', () => {
  const base = { name: 'Test', email: 'TEST@example.com', password: 'secure-password-1' };
  assert.equal(registerBody.safeParse(base).success, true);
  assert.equal(registerBody.safeParse({ ...base, role: 'ADMIN' }).success, false);
  assert.equal(registerBody.safeParse({ ...base, password: 'é'.repeat(37) }).success, false);
});

test('allowlist normalizes and deduplicates domains and rejects URL paths', () => {
  const parsed = putAllowlistBody.parse({ domains: ['Example.COM', 'example.com', '*.Allowed.org'] });
  assert.deepEqual(parsed, { domains: ['example.com', '*.allowed.org'] });
  assert.equal(putAllowlistBody.safeParse({ domains: ['example.com/path'] }).success, false);
});

test('pairing code and session query inputs are constrained', () => {
  assert.equal(pairBody.safeParse({ pairingCode: 'a'.repeat(48) }).success, true);
  assert.equal(pairBody.safeParse({ pairingCode: 'short' }).success, false);
  assert.equal(sessionListQuery.safeParse({ from: 'not-a-date' }).success, false);
  assert.equal(sessionListQuery.safeParse({ extra: 'unvalidated' }).success, false);
});

test('schedule validates unique weekdays and valid timezones', () => {
  const base = {
    name: 'Weekday focus',
    startTime: '09:00',
    endTime: '17:00',
    weekdays: [1, 2, 3, 4, 5],
  };
  assert.equal(createScheduleBody.safeParse(base).success, true);
  assert.equal(createScheduleBody.safeParse({ ...base, weekdays: [1, 1] }).success, false);
  assert.equal(createScheduleBody.safeParse({ ...base, timezone: 'Not/A_Timezone' }).success, false);
});
