const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../src/models/User');
const { registerBody } = require('../src/validation/auth');

test('new accounts default to USER and never serialize secret fields', async () => {
  const user = new User({ name: 'Test User', email: 'test@example.com' });
  await user.setPassword('test-password-123');
  const serialized = user.toJSON();
  assert.equal(user.role, 'USER');
  assert.equal(await user.verifyPassword('test-password-123'), true);
  assert.equal(await user.verifyPassword('wrong-password'), false);
  assert.equal(Object.hasOwn(serialized, 'passwordHash'), false);
  assert.equal(Object.hasOwn(serialized, 'tokenVersion'), false);
});

test('registration normalizes email and rejects supplied roles', () => {
  const result = registerBody.parse({
    name: 'Test User',
    email: 'TEST@EXAMPLE.COM',
    password: 'test-password-123',
  });
  assert.equal(result.email, 'test@example.com');
  assert.equal(registerBody.safeParse({
    ...result,
    role: 'ADMIN',
  }).success, false);
});
