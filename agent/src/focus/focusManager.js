/**
 * focusManager.js
 *
 * Clean FocusController interface (PS14 Section 5):
 *   - enterFocus({ durationMin, allowList, source, sessionId })
 *   - exitFocus(reason)
 *   - getState()
 *
 * All OS-specific details are hidden behind `windows.js` / `macos.js`.
 * Includes:
 *   - Pairing & single-session guard (rejects unsolicited or duplicate sessions)
 *   - Protected allow-list enforcement (browser, agent, OS-critical always stay)
 *   - Countdown timer with automatic exitFocus('COMPLETED') on expiry
 *   - Continuous background enforcement loop (like FreedomEngine) during active sessions
 *   - OS sleep/wake reconciliation (RECONN-1)
 */

const { EventEmitter } = require('events');
const { mergeAllowList, PROTECTED_APPS } = require('../allowlist/allowlist');
const { getPlatformAdapter } = require('./restore');

const ENFORCE_INTERVAL_MS = 2500;
const COUNTDOWN_TICK_MS = 1000;

class FocusManager extends EventEmitter {
  constructor(agentState, adapter = null) {
    super();
    this._state = agentState;
    this._adapter = adapter || getPlatformAdapter();
    this._expiryTimer = null;
    this._tickTimer = null;
    this._enforceTimer = null;
    this._enforcing = false;
  }

  /**
   * Returns the current FocusController state snapshot.
   */
  getState() {
    return this._state.getSnapshot();
  }

  /**
   * Enter focus mode for `durationMin` minutes with `allowList`.
   */
  async enterFocus({ durationMin = 25, allowList = [], source = 'MANUAL', sessionId = null } = {}) {
    const snap = this._state.getSnapshot();

    if (!snap.paired) {
      const err = new Error('Agent is not paired. Pair this device before starting focus.');
      err.code = 'NOT_PAIRED';
      throw err;
    }

    if (snap.activeSession) {
      const err = new Error('A focus session is already active on this device.');
      err.code = 'SESSION_ALREADY_ACTIVE';
      throw err;
    }

    const minutes = Number(durationMin);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 480) {
      const err = new Error('durationMin must be between 1 and 480 minutes.');
      err.code = 'INVALID_DURATION';
      throw err;
    }

    // Persist any user allow-list updates and compute merged list with protected apps
    if (Array.isArray(allowList) && allowList.length > 0) {
      this._state.setUserAllowList(allowList);
    }
    const mergedAllowList = mergeAllowList(
      Array.isArray(allowList) && allowList.length > 0 ? allowList : snap.allowList.user
    );

    const startedAt = Date.now();
    const endsAt = startedAt + Math.round(minutes * 60 * 1000);
    const id = sessionId || `sess_${startedAt}`;

    // Apply OS-level focus (minimize/hide non-allow-listed windows)
    let minimizedWindows = [];
    try {
      minimizedWindows = await this._adapter.applyFocus(mergedAllowList);
    } catch (err) {
      console.error('[FocusManager] OS applyFocus failed:', err.message);
      throw err;
    }

    const sessionRecord = {
      sessionId: id,
      startedAt,
      endsAt,
      durationMin: minutes,
      allowList: mergedAllowList,
      minimizedWindows,
      source,
    };

    this._state.setActiveSession(sessionRecord);
    this._startTimers(endsAt, mergedAllowList);

    const eventPayload = {
      type: 'focusStarted',
      sessionId: id,
      at: startedAt,
      endsAt,
      durationMin: minutes,
      protected: [...PROTECTED_APPS],
      allowList: mergedAllowList,
      minimizedCount: minimizedWindows.length,
      state: 'FOCUSING',
    };

    this.emit('focusStarted', eventPayload);
    return eventPayload;
  }

  /**
   * Exit focus mode and restore all minimized/hidden windows.
   */
  async exitFocus(reason = 'USER_ENDED') {
    this._clearTimers();
    const snap = this._state.getSnapshot();
    const session = snap.activeSession;

    if (!session) {
      return {
        type: 'focusEnded',
        at: Date.now(),
        reason: 'NO_ACTIVE_SESSION',
        restoredCount: 0,
        state: snap.paired ? 'PAIRED' : 'IDLE',
      };
    }

    let restoredCount = 0;
    try {
      const res = await this._adapter.restoreFocus(session.minimizedWindows || []);
      restoredCount = res.restoredCount || 0;
    } catch (err) {
      console.error('[FocusManager] Error restoring windows:', err.message);
    }

    this._state.setActiveSession(null);

    const endedAt = Date.now();
    const eventPayload = {
      type: 'focusEnded',
      sessionId: session.sessionId,
      at: endedAt,
      startedAt: session.startedAt,
      actualMinutes: Math.max(0, Math.round((endedAt - session.startedAt) / 60000)),
      reason,
      restoredCount,
      state: this._state.getSnapshot().paired ? 'PAIRED' : 'IDLE',
    };

    this.emit('focusEnded', eventPayload);
    return eventPayload;
  }

  /**
   * Reconcile timer state after OS sleep/wake (RECONN-1).
   */
  async reconcileAfterWake() {
    const snap = this._state.getSnapshot();
    if (!snap.activeSession) return;

    const remainingMs = snap.activeSession.endsAt - Date.now();
    if (remainingMs <= 0) {
      await this.exitFocus('EXPIRED_WHILE_ASLEEP');
    } else {
      this._startTimers(snap.activeSession.endsAt, snap.activeSession.allowList);
      this.emit('tick', {
        remainingMs,
        endsAt: snap.activeSession.endsAt,
      });
    }
  }

  _startTimers(endsAt, mergedAllowList) {
    this._clearTimers();

    const remainingMs = Math.max(0, endsAt - Date.now());
    this._expiryTimer = setTimeout(() => {
      this.exitFocus('COMPLETED').catch((err) =>
        console.error('[FocusManager] Auto-exit error:', err)
      );
    }, remainingMs);

    this._tickTimer = setInterval(() => {
      const snap = this._state.getSnapshot();
      if (!snap.activeSession) {
        this._clearTimers();
        return;
      }
      const left = Math.max(0, snap.activeSession.endsAt - Date.now());
      this.emit('tick', { remainingMs: left, endsAt: snap.activeSession.endsAt });
    }, COUNTDOWN_TICK_MS);

    // Continuous enforcement loop (mirrors FreedomEngine): if user opens a distracting
    // app mid-session, gently minimize it aside and record it for restoration on exit.
    this._enforceTimer = setInterval(async () => {
      if (this._enforcing) return;
      const snap = this._state.getSnapshot();
      if (!snap.activeSession) return;

      this._enforcing = true;
      try {
        const newlyMinimized = await this._adapter.applyFocus(mergedAllowList);
        if (newlyMinimized && newlyMinimized.length > 0) {
          this._state.appendMinimizedWindows(newlyMinimized);
        }
      } catch (err) {
        // Non-fatal during polling
      } finally {
        this._enforcing = false;
      }
    }, ENFORCE_INTERVAL_MS);
  }

  _clearTimers() {
    if (this._expiryTimer) {
      clearTimeout(this._expiryTimer);
      this._expiryTimer = null;
    }
    if (this._tickTimer) {
      clearInterval(this._tickTimer);
      this._tickTimer = null;
    }
    if (this._enforceTimer) {
      clearInterval(this._enforceTimer);
      this._enforceTimer = null;
    }
  }
}

module.exports = { FocusManager };
