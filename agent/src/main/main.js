/**
 * main.js
 *
 * Electron entry point for the Focus Mode Companion Agent.
 * Coordinates:
 *   - Single-instance lock (prevents port 4545 conflicts)
 *   - Startup fail-safe recovery (restores windows if previous run crashed while focusing)
 *   - Localhost-only WebSocket server (127.0.0.1:4545)
 *   - System tray + Companion UI window
 *   - OS sleep/wake reconciliation via powerMonitor
 *   - Clean shutdown (always exits focus & restores windows on quit)
 */

const path = require('path');
const { app, ipcMain, Notification, powerMonitor } = require('electron');

const { AgentState } = require('../state/state');
const { PairingManager } = require('../pairing/pairing');
const { FocusManager } = require('../focus/focusManager');
const { recoverUnfinishedSession } = require('../focus/restore');
const { LocalWebSocketServer, DEFAULT_PORT } = require('../local-server/websocket');
const { AgentTray } = require('./tray');
const { createCompanionWindow } = require('./window');

// Single-instance guard
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let isQuitting = false;
let mainWindow = null;
let tray = null;
let wsServer = null;
let agentState = null;
let pairingManager = null;
let focusManager = null;

function notifyUser(title, body) {
  try {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  } catch (err) {
    console.warn('[Notification] Failed:', err.message);
  }
}

function buildRendererPayload() {
  const snap = agentState.getSnapshot();
  const codeObj = snap.paired ? null : pairingManager.getActiveCode();
  return {
    ...snap,
    port: DEFAULT_PORT,
    pairingCode: codeObj ? codeObj.code : null,
    pairingExpiresAt: codeObj ? codeObj.expiresAt : null,
  };
}

function pushUiUpdate() {
  const payload = buildRendererPayload();
  if (tray) {
    tray.update(payload, payload.pairingCode);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('agent:state-update', payload);
  }
}

async function shutdownAndQuit() {
  if (isQuitting) return;
  isQuitting = true;

  try {
    if (focusManager && agentState && agentState.getSnapshot().activeSession) {
      await focusManager.exitFocus('AGENT_QUIT');
    }
    if (wsServer) {
      await wsServer.stop();
    }
  } catch (err) {
    console.error('[Shutdown] Error during cleanup:', err.message);
  } finally {
    if (tray) tray.destroy();
    app.quit();
  }
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  const userDataDir = path.join(app.getPath('userData'), 'focus-agent');
  agentState = new AgentState(userDataDir);
  agentState.load();

  // Fail-safe recovery if previous session crashed mid-focus
  const recovery = await recoverUnfinishedSession(agentState);
  if (recovery.recovered) {
    notifyUser(
      'Focus Session Restored',
      `Recovered from an unexpected shutdown and restored ${recovery.restoredCount} window(s).`
    );
  }

  pairingManager = new PairingManager();
  if (!agentState.getSnapshot().paired) {
    pairingManager.generateCode();
  }

  focusManager = new FocusManager(agentState);

  wsServer = new LocalWebSocketServer({
    port: DEFAULT_PORT,
    agentState,
    pairingManager,
    focusManager,
    onNotify: notifyUser,
  });

  try {
    await wsServer.start();
  } catch (err) {
    console.error('[LocalWS] Failed to start:', err.message);
    notifyUser('Port Unavailable', `Could not bind 127.0.0.1:${DEFAULT_PORT}: ${err.message}`);
  }

  // Create companion window & tray
  mainWindow = createCompanionWindow({
    onBeforeQuitCheck: () => isQuitting,
  });

  tray = new AgentTray({
    onShowWindow: () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    },
    onEndFocus: async () => {
      await focusManager.exitFocus('AGENT_TRAY_END');
      notifyUser('Focus Mode Ended', 'All minimized windows have been restored.');
    },
    onUnpair: async () => {
      if (agentState.getSnapshot().activeSession) {
        await focusManager.exitFocus('UNPAIRED');
      }
      agentState.clearPairing();
      pairingManager.generateCode();
      pushUiUpdate();
    },
    onQuit: () => shutdownAndQuit(),
  });

  const initial = buildRendererPayload();
  tray.init(initial, initial.pairingCode);

  // Sync UI on state/timer events
  agentState.on('change', pushUiUpdate);
  focusManager.on('tick', (tickData) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('agent:tick', tickData);
    }
  });

  // Sleep / wake reconciliation (RECONN-1)
  powerMonitor.on('resume', () => {
    focusManager.reconcileAfterWake().catch((err) =>
      console.error('[PowerMonitor] Wake reconcile failed:', err.message)
    );
  });

  // IPC handlers for companion window
  ipcMain.handle('agent:get-state', () => buildRendererPayload());
  ipcMain.handle('agent:regenerate-code', () => {
    if (!agentState.getSnapshot().paired) {
      pairingManager.generateCode();
      pushUiUpdate();
      wsServer.broadcast({
        type: 'hello',
        paired: false,
        pairingCode: pairingManager.getActiveCode().code,
        state: 'IDLE',
      });
    }
    return buildRendererPayload();
  });
  ipcMain.handle('agent:end-focus', async () => {
    await focusManager.exitFocus('AGENT_UI_END');
    notifyUser('Focus Mode Ended', 'All minimized windows have been restored.');
    return buildRendererPayload();
  });
  ipcMain.handle('agent:unpair', async () => {
    if (agentState.getSnapshot().activeSession) {
      await focusManager.exitFocus('UNPAIRED');
    }
    agentState.clearPairing();
    pairingManager.generateCode();
    pushUiUpdate();
    return buildRendererPayload();
  });
  ipcMain.handle('agent:quit', () => shutdownAndQuit());
});

app.on('before-quit', (e) => {
  if (!isQuitting) {
    e.preventDefault();
    shutdownAndQuit();
  }
});

app.on('window-all-closed', () => {
  // Keep running in system tray on Windows/macOS unless explicitly quit
});
