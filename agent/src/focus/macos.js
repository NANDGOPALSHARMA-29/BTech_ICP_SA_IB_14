/**
 * macos.js
 *
 * macOS OS adapter for FocusController (X-PLAT-1).
 * Implements the exact same interface as windows.js (`applyFocus`, `restoreFocus`)
 * using AppleScript (`osascript` + `System Events`) to hide non-allow-listed
 * visible applications when focus starts and unhide them when focus ends.
 */

const { execFile } = require('child_process');
const { isAppAllowListed } = require('../allowlist/allowlist');

function runAppleScript(script) {
  return new Promise((resolve, reject) => {
    execFile('osascript', ['-e', script], { timeout: 10000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve((stdout || '').trim());
    });
  });
}

/**
 * List visible macOS application processes via System Events.
 */
async function listVisibleApps() {
  const out = await runAppleScript(
    'tell application "System Events" to get name of every application process whose visible is true'
  );
  if (!out) return [];
  return out
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Hide all visible non-allow-listed macOS applications.
 */
async function applyFocus(mergedAllowList) {
  const apps = await listVisibleApps();
  const targets = apps.filter((appName) => !isAppAllowListed(appName, appName, mergedAllowList));
  const hidden = [];

  for (const appName of targets) {
    const safeName = appName.replace(/"/g, '\\"');
    try {
      await runAppleScript(
        `tell application "System Events" to set visible of process "${safeName}" to false`
      );
      hidden.push({ appName, processName: appName });
    } catch (err) {
      console.warn(`[macOS focus] Could not hide ${appName}:`, err.message);
    }
  }
  return hidden;
}

/**
 * Restore previously hidden macOS applications.
 */
async function restoreFocus(hiddenApps = []) {
  if (!Array.isArray(hiddenApps) || hiddenApps.length === 0) {
    return { restoredCount: 0 };
  }
  let restoredCount = 0;
  for (const entry of hiddenApps) {
    const appName = entry.appName || entry.processName;
    if (!appName) continue;
    const safeName = String(appName).replace(/"/g, '\\"');
    try {
      await runAppleScript(
        `tell application "System Events" to set visible of process "${safeName}" to true`
      );
      restoredCount += 1;
    } catch (err) {
      console.warn(`[macOS restore] Could not restore ${appName}:`, err.message);
    }
  }
  return { restoredCount };
}

module.exports = {
  listVisibleApps,
  applyFocus,
  restoreFocus,
};
