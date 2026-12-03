const test = require('node:test');
const assert = require('node:assert/strict');
const { createSessionBody, patchSessionBody, sessionListQuery } = require('../src/validation/sessions');

const validSession = {
  deviceId: '0123456789abcdef01234567',
  plannedDurationMinutes: 25,
};

test('session start accepts owned-device input but rejects client-controlled timestamps', () => {
  assert.equal(createSessionBody.safeParse(validSession).success, true);
  assert.equal(createSessionBody.safeParse({
    ...validSession,
    startedAt: '2026-01-01T10:00:00Z',
  }).success, false);
  assert.equal(createSessionBody.safeParse({
    ...validSession,
    plannedDurationMinutes: 1441,
  }).success, false);
});

test('session updates only allow terminal statuses and non-empty changes', () => {
  assert.equal(patchSessionBody.safeParse({ status: 'completed' }).success, true);
  assert.equal(patchSessionBody.safeParse({ status: 'cancelled' }).success, true);
  assert.equal(patchSessionBody.safeParse({ status: 'active' }).success, false);
  assert.equal(patchSessionBody.safeParse({}).success, false);
});

test('session history rejects reversed date ranges', () => {
  assert.equal(sessionListQuery.safeParse({
    from: '2026-01-02T00:00:00Z',
    to: '2026-01-01T00:00:00Z',
  }).success, false);
  assert.equal(sessionListQuery.safeParse({
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-02T00:00:00Z',
  }).success, true);
});
