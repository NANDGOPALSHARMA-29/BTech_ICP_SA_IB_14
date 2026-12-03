/**
 * pairing.js
 *
 * Manages short-lived, single-use 6-digit pairing codes for explicit local
 * linking between the web dashboard and this companion agent (PAIR-1).
 *
 * Security rules (PS14 Section 13):
 * - Pairing codes are cryptographically random 6-digit strings.
 * - Only the SHA-256 hash of the active code is stored for verification.
 * - Codes expire after PAIRING_TTL_MS (10 minutes) and are invalidated
 *   immediately after a single successful pairing.
 */

const crypto = require('crypto');

const PAIRING_TTL_MS = 10 * 60 * 1000; // 10 minutes

function hashCode(code) {
  return crypto.createHash('sha256').update(String(code).trim()).digest('hex');
}

class PairingManager {
  constructor() {
    this._displayCode = null;
    this._codeHash = null;
    this._expiresAt = null;
  }

  /**
   * Generate a fresh 6-digit pairing code and store its SHA-256 hash.
   * Returns the plaintext code for display in the local agent UI only.
   */
  generateCode() {
    const code = String(crypto.randomInt(100000, 1000000));
    this._displayCode = code;
    this._codeHash = hashCode(code);
    this._expiresAt = Date.now() + PAIRING_TTL_MS;
    return {
      code,
      expiresAt: this._expiresAt,
    };
  }

  /**
   * Returns the current active pairing code (regenerating if expired or absent).
   */
  getActiveCode() {
    if (!this._codeHash || !this._expiresAt || Date.now() >= this._expiresAt) {
      return this.generateCode();
    }
    return {
      code: this._displayCode,
      expiresAt: this._expiresAt,
    };
  }

  /**
   * Verify a pairing code using constant-time comparison against the stored hash.
   * Single-use: clears the code immediately on success.
   */
  verifyAndConsume(candidateCode) {
    if (!candidateCode || !this._codeHash || !this._expiresAt) {
      return { ok: false, reason: 'NO_ACTIVE_CODE' };
    }
    if (Date.now() >= this._expiresAt) {
      this.clear();
      return { ok: false, reason: 'CODE_EXPIRED' };
    }

    const candidateHash = hashCode(candidateCode);
    const a = Buffer.from(this._codeHash, 'hex');
    const b = Buffer.from(candidateHash, 'hex');

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, reason: 'INVALID_CODE' };
    }

    const consumedHash = this._codeHash;
    this.clear();
    return { ok: true, pairTokenHash: consumedHash };
  }

  /**
   * Clear any active pairing code (called after pairing or expiry).
   */
  clear() {
    this._displayCode = null;
    this._codeHash = null;
    this._expiresAt = null;
  }
}

module.exports = {
  PairingManager,
  PAIRING_TTL_MS,
  hashCode,
};
