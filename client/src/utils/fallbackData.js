const KEYS = {
  SESSIONS: 'focusmode_mock_sessions',
  DEVICES: 'focusmode_mock_devices',
  ALLOWLIST: 'focusmode_mock_allowlist',
  ACTIVE_BACKEND_SESSION: 'focusmode_active_backend_session',
  SCHEDULES: 'focusmode_mock_schedules',
  SETTINGS: 'focusmode_mock_settings',
  ADMIN_USERS: 'focusmode_mock_admin_users',
  ADMIN_PRESETS: 'focusmode_mock_admin_presets',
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
    id: 'preset-developer-mode',
    name: 'Developer Mode',
    description: 'Code editor, terminal, and local containers',
    apps: ['VS Code', 'Terminal', 'Docker Desktop', 'Postman'],
  },
  {
    id: 'preset-exam-prep',
    name: 'Exam Prep',
    description: 'Notes, flashcards, and reference reader',
    apps: ['Notion', 'Obsidian', 'Anki', 'Zotero'],
  },
  {
    id: 'preset-design-sprint',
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

export function getMockSchedules() {
  const existing = safeRead(KEYS.SCHEDULES, null);
  if (Array.isArray(existing)) return existing;
  const defaults = [
    {
      _id: 'mock-sched-1',
      title: 'Morning Deep Work',
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      startTime: '09:00',
      durationMin: 50,
      enabled: true,
    },
    {
      _id: 'mock-sched-2',
      title: 'Evening Reading & Review',
      days: ['Mon', 'Wed', 'Sun'],
      startTime: '19:30',
      durationMin: 25,
      enabled: false,
    },
  ];
  safeWrite(KEYS.SCHEDULES, defaults);
  return defaults;
}

export function saveMockSchedules(schedules) {
  safeWrite(KEYS.SCHEDULES, schedules);
}

export function getMockInsights() {
  return {
    totalFocusMinutes: 860,
    currentStreakDays: 6,
    completionRate: 88,
    bestFocusHours: '9:00 AM – 11:30 AM',
    daily: [
      { label: 'Mon', minutes: 100, completed: 2 },
      { label: 'Tue', minutes: 150, completed: 3 },
      { label: 'Wed', minutes: 75, completed: 2 },
      { label: 'Thu', minutes: 175, completed: 4 },
      { label: 'Fri', minutes: 140, completed: 3 },
      { label: 'Sat', minutes: 95, completed: 2 },
      { label: 'Sun', minutes: 125, completed: 3 },
    ],
    weekly: [
      { label: 'Week 1', minutes: 420, completed: 9 },
      { label: 'Week 2', minutes: 590, completed: 12 },
      { label: 'Week 3', minutes: 710, completed: 15 },
      { label: 'Week 4', minutes: 860, completed: 19 },
    ],
  };
}

export function getMockSettings() {
  const existing = safeRead(KEYS.SETTINGS, null);
  if (existing && typeof existing === 'object') return existing;
  const defaults = {
    defaultDurationMin: 25,
    notificationsEnabled: true,
  };
  safeWrite(KEYS.SETTINGS, defaults);
  return defaults;
}

export function saveMockSettings(settings) {
  safeWrite(KEYS.SETTINGS, settings);
}

export function getMockAdminPresets() {
  const existing = safeRead(KEYS.ADMIN_PRESETS, null);
  if (Array.isArray(existing)) return existing;
  safeWrite(KEYS.ADMIN_PRESETS, DEFAULT_ADMIN_PRESETS);
  return DEFAULT_ADMIN_PRESETS;
}

export function saveMockAdminPresets(presets) {
  safeWrite(KEYS.ADMIN_PRESETS, presets);
}

export function getMockAdminUsers() {
  const existing = safeRead(KEYS.ADMIN_USERS, null);
  if (Array.isArray(existing)) return existing;
  const defaults = [
    {
      _id: 'usr-1',
      name: 'Aarav Mehta',
      email: 'aarav.mehta@focusmode.app',
      role: 'ADMIN',
      isActive: true,
      totalFocusMinutes: 1420,
      lastActiveAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    },
    {
      _id: 'usr-2',
      name: 'Maya Lin',
      email: 'maya.lin@example.com',
      role: 'USER',
      isActive: true,
      totalFocusMinutes: 985,
      lastActiveAt: new Date(Date.now() - 48 * 60 * 1000).toISOString(),
    },
    {
      _id: 'usr-3',
      name: 'Daniel Okafor',
      email: 'daniel.o@example.com',
      role: 'USER',
      isActive: true,
      totalFocusMinutes: 640,
      lastActiveAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    },
    {
      _id: 'usr-4',
      name: 'Sofia Alvarez',
      email: 'sofia.a@example.com',
      role: 'USER',
      isActive: false,
      totalFocusMinutes: 210,
      lastActiveAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
  safeWrite(KEYS.ADMIN_USERS, defaults);
  return defaults;
}

export function saveMockAdminUsers(users) {
  safeWrite(KEYS.ADMIN_USERS, users);
}

export function getMockAdminStats(users) {
  const list = Array.isArray(users) ? users : getMockAdminUsers();
  const totalMinutes = list.reduce(
    (sum, u) => sum + (Number(u.totalFocusMinutes) || 0),
    0
  );
  return {
    totalUsers: list.length,
    activeSessions: 14,
    totalFocusHours: Math.round((totalMinutes / 60) * 10) / 10,
  };
}
