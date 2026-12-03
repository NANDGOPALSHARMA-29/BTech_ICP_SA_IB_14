/**
 * preload.js
 *
 * Exposes a minimal, safe IPC bridge between the Electron main process
 * and the companion window renderer (contextIsolation: true).
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agentBridge', {
  getState: () => ipcRenderer.invoke('agent:get-state'),
  regenerateCode: () => ipcRenderer.invoke('agent:regenerate-code'),
  endFocus: () => ipcRenderer.invoke('agent:end-focus'),
  unpair: () => ipcRenderer.invoke('agent:unpair'),
  quitApp: () => ipcRenderer.invoke('agent:quit'),
  onStateUpdate: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('agent:state-update', handler);
    return () => ipcRenderer.removeListener('agent:state-update', handler);
  },
  onTick: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('agent:tick', handler);
    return () => ipcRenderer.removeListener('agent:tick', handler);
  },
});
