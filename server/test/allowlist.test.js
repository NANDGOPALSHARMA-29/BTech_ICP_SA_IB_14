const test = require('node:test');
const assert = require('node:assert/strict');
const { putAllowlistBody } = require('../src/validation/allowlist');

test('allowlist validates domains, normalizes case, and removes duplicates', () => {
  const parsed = putAllowlistBody.parse({
    domains: ['Example.COM', 'example.com', '*.Allowed.org'],
  });
  assert.deepEqual(parsed, { domains: ['example.com', '*.allowed.org'] });
});

test('allowlist accepts clearing and rejects malformed hostnames', () => {
  assert.deepEqual(putAllowlistBody.parse({ domains: [] }), { domains: [] });
  for (const invalid of ['https://example.com', 'example.com/path', 'bad..example.com', '-bad.com']) {
    assert.equal(putAllowlistBody.safeParse({ domains: [invalid] }).success, false, invalid);
  }
});
