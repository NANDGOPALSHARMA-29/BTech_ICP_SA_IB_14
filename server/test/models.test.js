const test = require('node:test');
const assert = require('node:assert/strict');
const Device = require('../src/models/Device');
const Session = require('../src/models/Session');
const Allowlist = require('../src/models/Allowlist');
const Schedule = require('../src/models/Schedule');

test('models require ownership and session indexes enforce one active session per device', () => {
  for (const model of [Device, Session, Allowlist, Schedule]) {
    assert.equal(model.schema.path('userId').isRequired, true, `${model.modelName}.userId`);
  }
  const activeSessionIndex = Session.schema.indexes().find(([keys, options]) => (
    keys.deviceId === 1 && keys.status === 1 && options.unique
  ));
  assert.deepEqual(activeSessionIndex[1].partialFilterExpression, { status: 'active' });
});

test('device pairing hash is private and pending codes expire automatically', () => {
  assert.equal(Device.schema.path('pairingCodeHash').options.select, false);
  const device = new Device({
    userId: '0123456789abcdef01234567',
    name: 'Test Device',
    pairingCodeHash: 'secret-hash',
  });
  assert.equal(Object.hasOwn(device.toJSON(), 'pairingCodeHash'), false);
  const expiryIndex = Device.schema.indexes().find(([keys, options]) => (
    keys.pairingCodeExpiresAt === 1 && options.expireAfterSeconds === 0
  ));
  assert.deepEqual(expiryIndex[1].partialFilterExpression, { status: 'pending' });
  const codeIndex = Device.schema.indexes().find(([keys, options]) => (
    keys.pairingCodeHash === 1 && options.unique
  ));
  assert.deepEqual(codeIndex[1].partialFilterExpression, { status: 'pending' });
});
