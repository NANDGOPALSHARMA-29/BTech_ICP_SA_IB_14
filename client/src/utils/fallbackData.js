const KEYS = {
  SESSIONS: 'focusmode_mock_sessions',
  DEVICES: 'focusmode_mock_devices',
  ALLOWLIST: 'focusmode_mock_allowlist',
  ACTIVE_BACKEND_SESSION: 'focusmode_active_backend_session',
};

export const PROTECTED_APPS = [
  {
    id: 'protected-browser',
    name: 'Browser',
    description: 'Keeps FocusMode web controls & reference tabs reachable.',
  },
  {
    id: 'protected-agent',
    name: 'Focus Agent',
    description: 'Local tray service enforcing your session allowlist.',
  },
  {
    id: 'protected-system',
    name: 'System Critical',
    description: 'OS shell, audio, networking, and accessibility services.',
  },
];

export const DEFAULT_ADMIN_PRESETS = [
  {
    id: 'preset-deep-coding',
    name: 'Deep Coding',
    description: 'IDE, terminal, and API debugging tools',
    apps: ['VS Code', 'Terminal', 'Docker Desktop', 'Postman'],
  },
  {
    id: 'preset-writing',
    name: 'Study & Writing',
    description: 'Notes, documents, and reference manager',
    apps: ['Notion', 'Obsidian', 'Zotero', 'Microsoft Word'],
  },
  {
    id: 'preset-design',
    name: 'Design Sprint',
    description: 'Design canvas and product specs',
    apps: ['Figma', 'Linear', 'Notion'],
  },
];

export const DEFAULT_USER_APPS = ['VS Code', 'Notion', 'Terminal'];

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

function buildDefaultSessions() {
  const now = Date.now();
  return [
    {
      _id: 'mock-sess-1',
      durationMin: 50,
      actualDurationMin: 50,
      status: 'COMPLETED',
      allowList: ['VS Code', 'Terminal'],
      startedAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      endedAt: new Date(now - 2 * 60 * 60 * 1000 - 10 * 60 * 1000).toISOString(),
    },
    {
      _id: 'mock-sess-2',
      durationMin: 25,
      actualDurationMin: 25,
      status: 'COMPLETED',
      allowList: ['Notion', 'Obsidian'],
      startedAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
      endedAt: new Date(now - 5 * 60 * 60 * 1000 - 35 * 60 * 1000).toISOString(),
    },
    {
      _id: 'mock-sess-3',
      durationMin: 45,
      status: 'SCHEDULED',
      label: 'Afternoon Deep Work',
      allowList: ['VS Code', 'Terminal'],
      scheduledFor: new Date(now + 2 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

export function getMockSessions() {
  const existing = safeRead(KEYS.SESSIONS, null);
  if (Array.isArray(existing)) return existing;
  const defaults = buildDefaultSessions();
  safeWrite(KEYS.SESSIONS, defaults);
  return defaults;
}

export function saveMockSessions(sessions) {
  safeWrite(KEYS.SESSIONS, sessions);
}

export function getMockDevices() {
  const existing = safeRead(KEYS.DEVICES, null);
  if (Array.isArray(existing)) return existing;
  const defaults = [
    {
      _id: 'mock-dev-1',
      name: 'Studio Workstation',
      os: 'Windows 11',
      lastSeen: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
      status: 'CONNECTED',
    },
  ];
  safeWrite(KEYS.DEVICES, defaults);
  return defaults;
}

export function saveMockDevices(devices) {
  safeWrite(KEYS.DEVICES, devices);
}

export function getMockAllowlist() {
  const existing = safeRead(KEYS.ALLOWLIST, null);
  if (Array.isArray(existing)) return existing;
  safeWrite(KEYS.ALLOWLIST, DEFAULT_USER_APPS);
  return DEFAULT_USER_APPS;
}

export function saveMockAllowlist(apps) {
  safeWrite(KEYS.ALLOWLIST, apps);
}

export function setActiveBackendSessionMeta(meta) {
  if (!meta) {
    localStorage.removeItem(KEYS.ACTIVE_BACKEND_SESSION);
    return;
  }
  safeWrite(KEYS.ACTIVE_BACKEND_SESSION, meta);
}

export function getActiveBackendSessionMeta() {
  return safeRead(KEYS.ACTIVE_BACKEND_SESSION, null);
}

export function isOfflineFallbackError(err) {
  const status = err?.response?.status;
  return !err?.response || status === 404 || status >= 500;
}
