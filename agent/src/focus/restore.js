/**
 * restore.js
 *
 * Fail-safe startup recovery (PS14 Section 13 & Hint 3).
 * If the agent crashed or was force-killed while a focus session was active,
 * the persisted journal still has `activeSession`. On restart, we immediately
 * restore all recorded windows and clear the stale session so nothing stays stuck.
 */

function getPlatformAdapter(platform = process.platform) {
  if (platform === 'win32') return require('./windows');
  if (platform === 'darwin') return require('./macos');
  return {
    applyFocus: async () => [],
    restoreFocus: async () => ({ restoredCount: 0 }),
  };
}

async function recoverUnfinishedSession(agentState, adapter = getPlatformAdapter()) {
  const snapshot = agentState.getSnapshot();
  if (!snapshot.activeSession) {
    return { recovered: false };
  }

  const minimized = snapshot.activeSession.minimizedWindows || [];
  let restoredCount = 0;
  try {
    const res = await adapter.restoreFocus(minimized);
    restoredCount = res.restoredCount || 0;
  } catch (err) {
    console.error('[FailSafeRestore] Error restoring windows from crashed session:', err.message);
  }

  agentState.setActiveSession(null);
  return {
    recovered: true,
    restoredCount,
    previousSessionId: snapshot.activeSession.sessionId || null,
  };
}

module.exports = {
  getPlatformAdapter,
  recoverUnfinishedSession,
};
