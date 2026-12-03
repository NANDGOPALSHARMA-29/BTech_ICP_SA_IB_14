/**
 * window.js
 *
 * Manages the small, calm companion UI window (420x640).
 * Closing the window minimizes it to the system tray instead of quitting
 * (unless the user explicitly clicks Quit), keeping the local WebSocket
 * bridge alive while remaining visible in the tray.
 */

const path = require('path');
const { BrowserWindow } = require('electron');

function createCompanionWindow({ onBeforeQuitCheck }) {
  const win = new BrowserWindow({
    width: 440,
    height: 660,
    minWidth: 380,
    minHeight: 540,
    resizable: true,
    title: 'Focus Mode — Companion Agent',
    backgroundColor: '#1E1B4B',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.on('close', (event) => {
    if (!onBeforeQuitCheck()) {
      event.preventDefault();
      win.hide();
    }
  });

  return win;
}

module.exports = { createCompanionWindow };
