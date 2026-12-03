/**
 * state.js
 *
 * Centralized, persisted state store for the Focus Mode companion agent.
 * Writes a crash-recovery journal to disk whenever pairing or focus state changes
 * so that if the agent crashes mid-session, startup recovery (restore.js) can
 * detect the unfinished session and restore all minimized windows (fail-safe).
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { EventEmitter } = require('events');
const { PROTECTED_APPS, sanitizeUserAllowList, mergeAllowList } = require('../allowlist/allowlist');

class AgentState extends EventEmitter {
  constructor(storageDir = null) {
    super();
    this._storageDir = storageDir || path.join(os.homedir(), '.focus-mode-agent');
    this._stateFile = path.join(this._storageDir, 'agent-state.json');

    this._state = {
      mode: 'IDLE', // 'IDLE' | 'PAIRED' | 'FOCUSING'
      paired: false,
      device: {
        deviceId: null,
        name: os.hostname(),
        os: process.platform === 'darwin' ? 'macOS' : process.platform === 'win32' ? 'windows' : process.platform,
        userId: null,
        userName: null,
        pairedAt: null,
      },
      userAllowList: [],
      activeSession: null, // { sessionId, startedAt, endsAt, durationMin, allowList, minimizedWindows, source }
    };
  }

  /**
   * Load persisted state from disk (called once at startup).
   */
  load() {
    try {
      if (fs.existsSync(this._stateFile)) {
        const raw = fs.readFileSync(this._stateFile, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this._state = {
            ...this._state,
            ...parsed,
            device: { ...this._state.device, ...(parsed.device || {}) },
          };
        }
      }
    } catch (err) {
      console.warn('[AgentState] Failed to load state file, starting fresh:', err.message);
    }
    return this.getSnapshot();
  }

  /**
   * Persist current state atomically to disk.
   */
  save() {
    try {
      fs.mkdirSync(this._storageDir, { recursive: true });
      const tmp = `${this._stateFile}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this._state, null, 2), 'utf8');
      fs.renameSync(tmp, this._stateFile);
    } catch (err) {
      console.error('[AgentState] Failed to persist state:', err.message);
    }
  }

  getSnapshot() {
    const mergedAllowList = mergeAllowList(this._state.userAllowList);
    return {
      mode: this._state.mode,
      paired: this._state.paired,
      device: { ...this._state.device },
      allowList: {
        protected: [...PROTECTED_APPS],
        user: [...this._state.userAllowList],
        merged: mergedAllowList,
      },
      activeSession: this._state.activeSession ? { ...this._state.activeSession } : null,
    };
  }

  setPaired(deviceInfo = {}) {
    this._state.paired = true;
    this._state.mode = this._state.activeSession ? 'FOCUSING' : 'PAIRED';
    this._state.device = {
      ...this._state.device,
      deviceId: deviceInfo.deviceId || this._state.device.deviceId || `dev_${Date.now()}`,
      userId: deviceInfo.userId || null,
      userName: deviceInfo.userName || null,
      pairedAt: new Date().toISOString(),
    };
    this.save();
    this.emit('change', this.getSnapshot());
  }

  clearPairing() {
    this._state.paired = false;
    this._state.mode = 'IDLE';
    this._state.activeSession = null;
    this._state.device = {
      ...this._state.device,
      deviceId: null,
      userId: null,
      userName: null,
      pairedAt: null,
    };
    this.save();
    this.emit('change', this.getSnapshot());
  }

  setUserAllowList(userApps = []) {
    this._state.userAllowList = sanitizeUserAllowList(userApps);
    this.save();
    this.emit('change', this.getSnapshot());
  }

  setActiveSession(sessionObj) {
    this._state.activeSession = sessionObj;
    this._state.mode = sessionObj ? 'FOCUSING' : (this._state.paired ? 'PAIRED' : 'IDLE');
    this.save();
    this.emit('change', this.getSnapshot());
  }

  appendMinimizedWindows(newWindows = []) {
    if (!this._state.activeSession || !Array.isArray(newWindows) || newWindows.length === 0) return;
    const existing = this._state.activeSession.minimizedWindows || [];
    const seen = new Set(existing.map((w) => String(w.hwnd || w.appName)));
    for (const w of newWindows) {
      const key = String(w.hwnd || w.appName);
      if (!seen.has(key)) {
        seen.add(key);
        existing.push(w);
      }
    }
    this._state.activeSession.minimizedWindows = existing;
    this.save();
  }
}

module.exports = { AgentState };
