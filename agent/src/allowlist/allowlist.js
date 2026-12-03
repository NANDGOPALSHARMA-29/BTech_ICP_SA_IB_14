/**
 * allowlist.js
 *
 * Enforces the protected allow-list (SAFE-1) so browsers, the companion agent
 * itself, and OS-critical processes are NEVER minimized or hidden during focus mode.
 *
 * Protected entries cannot be removed by the user or by dashboard requests.
 */

const PROTECTED_BROWSERS = [
  'browser',
  'chrome',
  'msedge',
  'firefox',
  'brave',
  'opera',
  'vivaldi',
  'arc',
  'safari',
  'google chrome',
  'microsoft edge',
];

const PROTECTED_AGENT = [
  'agent',
  'electron',
  'focusmodeagent',
  'focus-mode-agent',
];

const PROTECTED_OS_CRITICAL = [
  'system',
  'explorer',
  'dwm',
  'csrss',
  'lsass',
  'winlogon',
  'services',
  'svchost',
  'smss',
  'wininit',
  'taskmgr',
  'searchhost',
  'searchapp',
  'shellexperiencehost',
  'startmenuexperiencehost',
  'textinputhost',
  'applicationframehost',
  'systemsettings',
  'lockapp',
  'conhost',
  'sihost',
  'ctfmon',
  'runtimebroker',
  // macOS critical processes
  'finder',
  'dock',
  'systemuiserver',
  'windowserver',
  'loginwindow',
  'controlcenter',
  'notificationcenter',
];

/**
 * Friendly aliases sent by the dashboard (e.g. "code-editor", "terminal")
 * mapped to real OS process names.
 */
const APP_ALIASES = {
  'code-editor': ['code', 'visual studio code', 'cursor', 'sublime_text', 'notepad++', 'idea64'],
  'vscode': ['code', 'visual studio code'],
  'terminal': ['windowsterminal', 'wt', 'cmd', 'powershell', 'pwsh', 'terminal', 'iterm2'],
  'notes': ['onenote', 'obsidian', 'notion'],
};

const PROTECTED_APPS = Object.freeze([
  ...PROTECTED_BROWSERS,
  ...PROTECTED_AGENT,
  ...PROTECTED_OS_CRITICAL,
]);

/**
 * Normalize a process or app identifier for case-insensitive comparison.
 * Strips trailing ".exe" or ".app" so "chrome.exe" and "chrome" match uniformly.
 */
function normalizeAppName(name) {
  if (typeof name !== 'string') return '';
  return name
    .trim()
    .toLowerCase()
    .replace(/\.(exe|app)$/i, '');
}

/**
 * Expand any friendly aliases and merge with the mandatory PROTECTED_APPS list.
 * Protected apps are always first and deduplicated; user cannot remove them.
 */
function mergeAllowList(userAllowList = []) {
  const expanded = new Set(PROTECTED_APPS);

  if (Array.isArray(userAllowList)) {
    for (const raw of userAllowList) {
      const norm = normalizeAppName(raw);
      if (!norm) continue;
      expanded.add(norm);
      if (APP_ALIASES[norm]) {
        for (const aliasTarget of APP_ALIASES[norm]) {
          expanded.add(normalizeAppName(aliasTarget));
        }
      }
    }
  }

  return Array.from(expanded);
}

/**
 * Filter out protected entries when returning the user-editable portion,
 * and verify that removing an entry never removes a protected app.
 */
function sanitizeUserAllowList(userAllowList = []) {
  const protectedSet = new Set(PROTECTED_APPS);
  if (!Array.isArray(userAllowList)) return [];

  const result = [];
  const seen = new Set();
  for (const raw of userAllowList) {
    const norm = normalizeAppName(raw);
    if (!norm || protectedSet.has(norm) || seen.has(norm)) continue;
    seen.add(norm);
    result.push(norm);
  }
  return result;
}

/**
 * Check whether a process name or window title matches the merged allow-list.
 */
function isAppAllowListed(processName, windowTitle = '', mergedAllowList = PROTECTED_APPS) {
  const normProc = normalizeAppName(processName);
  const normTitle = typeof windowTitle === 'string' ? windowTitle.trim().toLowerCase() : '';

  if (!normProc) return true; // Fail-safe: never touch unknown/nameless system windows

  for (const allowed of mergedAllowList) {
    const normAllowed = normalizeAppName(allowed);
    if (!normAllowed) continue;
    if (normProc === normAllowed) return true;
    // Match substring for multi-word titles like "Visual Studio Code" or "Google Chrome"
    if (normAllowed.length >= 4 && normTitle.includes(normAllowed)) return true;
  }

  return false;
}

module.exports = {
  PROTECTED_APPS,
  PROTECTED_BROWSERS,
  PROTECTED_AGENT,
  PROTECTED_OS_CRITICAL,
  APP_ALIASES,
  normalizeAppName,
  mergeAllowList,
  sanitizeUserAllowList,
  isAppAllowListed,
};
