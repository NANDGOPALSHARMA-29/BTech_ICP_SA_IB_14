const test = require('node:test');
const assert = require('node:assert/strict');
const authorize = require('../src/middlewares/authorize');

test('role authorization permits admins and denies non-admin users', () => {
  const adminNext = { called: false };
  authorize('ADMIN')({ user: { role: 'ADMIN' } }, {}, () => { adminNext.called = true; });
  assert.equal(adminNext.called, true);

  let denied;
  authorize('ADMIN')({ user: { role: 'USER' } }, {}, (error) => { denied = error; });
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.code, 'FORBIDDEN');
});
