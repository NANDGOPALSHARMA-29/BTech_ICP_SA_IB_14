const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough';
const app = require('../src/app');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('health reports database unavailability using the standard error shape', async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.deepEqual(body, {
    success: false,
    error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable' },
  });
});

test('private route families reject requests without a bearer token', async () => {
  const requests = [
    ['GET', '/api/v1/auth/me'],
    ['POST', '/api/v1/auth/logout'],
    ['GET', '/api/v1/devices'],
    ['GET', '/api/v1/sessions'],
    ['GET', '/api/v1/allowlist'],
    ['GET', '/api/v1/schedules'],
    ['GET', '/api/v1/insights'],
    ['GET', '/api/v1/admin/users'],
  ];
  for (const [method, path, body] of requests) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    assert.equal(response.status, 401, `${method} ${path}`);
    assert.equal(result.success, false);
    assert.equal(result.error.code, 'AUTHENTICATION_REQUIRED');
  }
});

test('device pairing is authorized by a code and validates it without a user JWT', async () => {
  const response = await fetch(`${baseUrl}/api/v1/devices/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pairingCode: 'short' }),
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'VALIDATION_ERROR');
});

test('malformed bearer tokens are rejected before database access', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { Authorization: 'Bearer not-a-jwt' },
  });
  const body = await response.json();
  assert.equal(response.status, 401);
  assert.equal(body.error.code, 'INVALID_TOKEN');
});

test('public auth endpoints validate input before touching the database', async () => {
  for (const [path, body] of [
    ['/api/v1/auth/register', { name: '', email: 'invalid', password: 'short' }],
    ['/api/v1/auth/login', { email: 'invalid', password: '' }],
  ]) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, 400);
    assert.equal(result.success, false);
    assert.equal(result.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(result.error.details));
  }
});

test('malformed JSON and unknown routes use consistent error responses', async () => {
  const malformed = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, 'INVALID_JSON');

  const missing = await fetch(`${baseUrl}/api/v1/not-a-route`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, 'ROUTE_NOT_FOUND');
});

test('oversized request bodies receive a 413 API error', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value: 'x'.repeat(1024 * 1024 + 1) }),
  });
  const body = await response.json();
  assert.equal(response.status, 413);
  assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
});

test('agent download metadata and invalid download target respond cleanly', async () => {
  const listRes = await fetch(`${baseUrl}/api/v1/downloads/agent`);
  const listBody = await listRes.json();
  assert.equal(listRes.status, 200);
  assert.equal(listBody.success, true);
  assert.ok(Array.isArray(listBody.data.targets));
  assert.ok(listBody.data.targets.some((t) => t.id === 'windows-setup'));

  const missingRes = await fetch(`${baseUrl}/api/v1/downloads/agent/unknown-target`);
  const missingBody = await missingRes.json();
  assert.equal(missingRes.status, 404);
  assert.equal(missingBody.error.code, 'DOWNLOAD_TARGET_NOT_FOUND');
});
