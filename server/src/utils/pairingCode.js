const { createHash } = require('node:crypto');

function hashPairingCode(code) {
  return createHash('sha256').update(code, 'utf8').digest('hex');
}

module.exports = { hashPairingCode };
