const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocket } = require('ws');

const {
  PROTECTED_APPS,
  mergeAllowList,
  sanitizeUserAllowList,
  isAppAllowListed,
} = require('../src/allowlist/allowlist');
const { PairingManager } = require('../src/pairing/pairing');
const { AgentState } = require('../src/state/state');
const { FocusManager } = require('../src/focus/focusManager');
const { recoverUnfinishedSession } = require('../src/focus/restore');
const {
  LocalWebSocketServer,
  buildAllowedOrigins,
  isAllowedDashboardOrigin,
} = require('../src/local-server/websocket');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'focus-agent-test-'));
}

test('Allow-list always preserves protected apps and expands aliases', () => {
  const sanitized = sanitizeUserAllowList(['chrome', 'explorer', 'code-editor', 'obsidian']);
  assert.deepEqual(sanitized, ['code-editor', 'obsidian']);

  const merged = mergeAllowList(['obsidian', 'code-editor']);
  assert.ok(merged.includes('chrome'));
  assert.ok(merged.includes('msedge'));
  assert.ok(merged.includes('explorer'));
  assert.ok(merged.includes('electron'));
  assert.ok(merged.includes('code')); // expanded from code-editor
  assert.ok(merged.includes('obsidian'));

  assert.equal(isAppAllowListed('chrome.exe', 'Google Chrome', merged), true);
  assert.equal(isAppAllowListed('discord.exe', 'Discord', merged), false);
  assert.ok(PROTECTED_APPS.length > 10);
});

test('PairingManager enforces 6-digit single-use codes', () => {
  const pm = new PairingManager();
  const { code } = pm.generateCode();
  assert.match(code, /^\d{6}$/);

  const bad = pm.verifyAndConsume('000000');
  if (code !== '000000') {
    assert.equal(bad.ok, false);
    assert.equal(bad.reason, 'INVALID_CODE');
  }

  const good = pm.verifyAndConsume(code);
  assert.equal(good.ok, true);
  assert.ok(good.pairTokenHash);

  // Single-use: second attempt must fail
  const reuse = pm.verifyAndConsume(code);
  assert.equal(reuse.ok, false);
  assert.equal(reuse.reason, 'NO_ACTIVE_CODE');
});

test('Fail-safe recovery restores windows from an unfinished crashed session', async () => {
  const dir = makeTempDir();
  const state = new AgentState(dir);
  state.load();
  state.setPaired({ deviceId: 'dev_test', userId: 'u1' });
  state.setActiveSession({
    sessionId: 'sess_crash',
    startedAt: Date.now() - 60000,
    endsAt: Date.now() + 60000,
    durationMin: 2,
    allowList: [...PROTECTED_APPS],
    minimizedWindows: [{ hwnd: 12345, processName: 'discord', wasMaximized: true }],
  });

  let restoredArg = null;
  const mockAdapter = {
    applyFocus: async () => [],
    restoreFocus: async (wins) => {
      restoredArg = wins;
      return { restoredCount: wins.length };
    },
  };

  const stateReloaded = new AgentState(dir);
  stateReloaded.load();
  const res = await recoverUnfinishedSession(stateReloaded, mockAdapter);

  assert.equal(res.recovered, true);
  assert.equal(res.restoredCount, 1);
  assert.equal(restoredArg.length, 1);
  assert.equal(stateReloaded.getSnapshot().activeSession, null);
  assert.equal(stateReloaded.getSnapshot().mode, 'PAIRED');
});

test('LocalWebSocketServer handles pairing, enterFocus, duplicate guard, and exitFocus', async () => {
  const dir = makeTempDir();
  const state = new AgentState(dir);
  state.load();
  const pm = new PairingManager();
  const { code } = pm.generateCode();

  let restoredWindows = 0;
  const mockAdapter = {
    applyFocus: async () => [{ hwnd: 999, processName: 'spotify', title: 'Spotify', wasMaximized: false }],
    restoreFocus: async (wins) => {
      restoredWindows += wins.length;
      return { restoredCount: wins.length };
    },
  };

  const fm = new FocusManager(state, mockAdapter);
  const server = new LocalWebSocketServer({
    port: 0, // ephemeral port for test
    agentState: state,
    pairingManager: pm,
    focusManager: fm,
  });

  const port = await server.start();
  const deniedSocket = new WebSocket(`ws://127.0.0.1:${port}`, {
    origin: 'https://untrusted.example',
  });
  const rejectedStatus = await new Promise((resolve, reject) => {
    deniedSocket.once('unexpected-response', (_request, response) => {
      response.resume();
      resolve(response.statusCode);
    });
    deniedSocket.once('open', () => reject(new Error('Untrusted origin was accepted')));
    deniedSocket.once('error', () => {});
  });
  assert.equal(rejectedStatus, 403);

  const ws = new WebSocket(`ws://127.0.0.1:${port}`);

  const messages = [];
  ws.on('message', (d) => messages.push(JSON.parse(String(d))));

  await new Promise((resolve) => ws.once('open', resolve));
  await new Promise((r) => setTimeout(r, 50));

  // 1. Hello received with pairing code
  assert.equal(messages[0].type, 'hello');
  assert.equal(messages[0].paired, false);
  assert.equal(messages[0].pairingCode, code);

  // 2. Reject enterFocus before pairing
  ws.send(JSON.stringify({ type: 'enterFocus', durationMin: 25, allowList: ['code'] }));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(messages.at(-1).type, 'error');
  assert.equal(messages.at(-1).code, 'NOT_PAIRED');

  // 3. Pair using the 6-digit code
  ws.send(JSON.stringify({ type: 'paired', pairingCode: code, deviceId: 'dev_1', userName: 'Kabir' }));
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(messages.some((m) => m.type === 'paired'));

  // 4. Enter focus
  ws.send(JSON.stringify({ type: 'enterFocus', durationMin: 25, allowList: ['code-editor'] }));
  await new Promise((r) => setTimeout(r, 50));
  const started = messages.find((m) => m.type === 'focusStarted');
  assert.ok(started);
  assert.equal(started.state, 'FOCUSING');
  assert.equal(started.minimizedCount, 1);

  // 5. Reject second concurrent session
  ws.send(JSON.stringify({ type: 'enterFocus', durationMin: 10 }));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(messages.at(-1).type, 'error');
  assert.equal(messages.at(-1).code, 'SESSION_ALREADY_ACTIVE');

  // 6. Exit focus and verify restore
  ws.send(JSON.stringify({ type: 'exitFocus' }));
  await new Promise((r) => setTimeout(r, 50));
  const ended = messages.find((m) => m.type === 'focusEnded');
  assert.ok(ended);
  assert.equal(ended.restoredCount, 1);
  assert.equal(restoredWindows, 1);

  ws.close();
  await server.stop();
});

test('Origin allowlist permits loopback and configured origins while blocking unknown origins', () => {
  const configured = buildAllowedOrigins('https://app.lockin.dev/, https://staging.lockin.dev');
  assert.equal(isAllowedDashboardOrigin(undefined, configured), true);
  assert.equal(isAllowedDashboardOrigin('http://localhost:5173', configured), true);
  assert.equal(isAllowedDashboardOrigin('http://127.0.0.1:4173', configured), true);
  assert.equal(isAllowedDashboardOrigin('https://app.lockin.dev', configured), true);
  assert.equal(isAllowedDashboardOrigin('https://staging.lockin.dev/', configured), true);
  assert.equal(isAllowedDashboardOrigin('https://evil.example.com', configured), false);
});
