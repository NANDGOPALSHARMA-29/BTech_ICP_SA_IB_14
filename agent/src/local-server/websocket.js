/**
 * websocket.js
 *
 * Localhost-only WebSocket server (127.0.0.1:4545 by default).
 * Never binds to 0.0.0.0 so the agent is never reachable from the internet.
 *
 * Implements the PS14 Local Channel protocol:
 *   agent -> dashboard: hello, state, paired, focusStarted, focusEnded, error, pong
 *   dashboard -> agent: paired, getState, enterFocus, exitFocus, updateAllowList, unpair, ping
 */

const { WebSocketServer } = require('ws');

const DEFAULT_PORT = Number(process.env.AGENT_PORT) || 4545;
const HOST = '127.0.0.1';
const LOOPBACK_ORIGIN_REGEX = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function buildAllowedOrigins(envValue = process.env.AGENT_ALLOWED_ORIGINS || process.env.CLIENT_ORIGIN || '') {
  const configured = String(envValue)
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  return new Set(configured);
}

function isAllowedDashboardOrigin(origin, allowedOrigins = buildAllowedOrigins()) {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (LOOPBACK_ORIGIN_REGEX.test(normalized)) return true;
  return allowedOrigins.has(normalized);
}

class LocalWebSocketServer {
  constructor({ port = DEFAULT_PORT, agentState, pairingManager, focusManager, onNotify, allowedOrigins } = {}) {
    this._port = port;
    this._state = agentState;
    this._pairing = pairingManager;
    this._focus = focusManager;
    this._onNotify = onNotify || (() => {});
    this._allowedOrigins = allowedOrigins
      ? new Set(Array.from(allowedOrigins, normalizeOrigin).filter(Boolean))
      : buildAllowedOrigins();
    this._wss = null;

    // Broadcast live focus events to all connected dashboard tabs
    this._focus.on('focusStarted', (payload) => this.broadcast(payload));
    this._focus.on('focusEnded', (payload) => this.broadcast(payload));
    this._state.on('change', (snap) => {
      this.broadcast(this._buildStateMessage(snap));
    });
  }

  start() {
    return new Promise((resolve, reject) => {
      this._wss = new WebSocketServer({
        host: HOST,
        port: this._port,
        verifyClient: ({ origin }, callback) => {
          if (!isAllowedDashboardOrigin(origin, this._allowedOrigins)) {
            return callback(false, 403, 'Dashboard origin is not allowed');
          }
          return callback(true);
        },
      });

      this._wss.once('listening', () => {
        const addr = this._wss.address();
        console.log(`[LocalWS] Listening on ws://${HOST}:${addr.port}`);
        resolve(addr.port);
      });

      this._wss.once('error', (err) => {
        reject(err);
      });

      this._wss.on('connection', (ws) => {
        this._handleConnection(ws);
      });
    });
  }

  stop() {
    return new Promise((resolve) => {
      if (!this._wss) return resolve();
      for (const client of this._wss.clients) {
        try {
          client.terminate();
        } catch (_) {}
      }
      this._wss.close(() => {
        this._wss = null;
        resolve();
      });
    });
  }

  broadcast(messageObj) {
    if (!this._wss) return;
    const raw = JSON.stringify(messageObj);
    for (const client of this._wss.clients) {
      if (client.readyState === 1) {
        client.send(raw);
      }
    }
  }

  _buildStateMessage(snap = this._state.getSnapshot()) {
    const codeObj = snap.paired ? null : this._pairing.getActiveCode();
    return {
      type: 'state',
      mode: snap.mode,
      state: snap.mode,
      paired: snap.paired,
      device: snap.device,
      pairingCode: codeObj ? codeObj.code : null,
      allowList: snap.allowList,
      activeSession: snap.activeSession
        ? {
            sessionId: snap.activeSession.sessionId,
            startedAt: snap.activeSession.startedAt,
            endsAt: snap.activeSession.endsAt,
            durationMin: snap.activeSession.durationMin,
            source: snap.activeSession.source,
            minimizedCount: (snap.activeSession.minimizedWindows || []).length,
          }
        : null,
    };
  }

  _send(ws, obj) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
    }
  }

  _sendError(ws, code, message, requestType = null) {
    this._send(ws, {
      type: 'error',
      code,
      message,
      requestType,
    });
  }

  _handleConnection(ws) {
    const snap = this._state.getSnapshot();
    const codeObj = snap.paired ? null : this._pairing.getActiveCode();

    // Send initial hello / pairingCode announcement
    this._send(ws, {
      type: 'hello',
      agentVersion: '1.0.0',
      os: snap.device.os,
      deviceName: snap.device.name,
      device: snap.device,
      paired: snap.paired,
      pairingCode: codeObj ? codeObj.code : null,
      state: snap.mode,
      allowList: snap.allowList,
      activeSession: snap.activeSession
        ? {
            sessionId: snap.activeSession.sessionId,
            startedAt: snap.activeSession.startedAt,
            endsAt: snap.activeSession.endsAt,
            durationMin: snap.activeSession.durationMin,
          }
        : null,
    });

    ws.on('message', async (rawData) => {
      let msg;
      try {
        msg = JSON.parse(String(rawData));
      } catch (_) {
        return this._sendError(ws, 'INVALID_JSON', 'Message must be valid JSON.');
      }

      if (!msg || typeof msg.type !== 'string') {
        return this._sendError(ws, 'MISSING_TYPE', 'Message must include a string "type".');
      }

      try {
        await this._dispatch(ws, msg);
      } catch (err) {
        this._sendError(ws, err.code || 'INTERNAL_ERROR', err.message, msg.type);
      }
    });
  }

  async _dispatch(ws, msg) {
    switch (msg.type) {
      case 'ping':
        return this._send(ws, { type: 'pong', at: Date.now() });

      case 'getState':
        return this._send(ws, this._buildStateMessage());

      case 'paired': {
        const code = msg.pairingCode || msg.code;
        const verification = this._pairing.verifyAndConsume(code);
        if (!verification.ok) {
          return this._sendError(ws, verification.reason, 'Invalid or expired pairing code.', 'paired');
        }
        this._state.setPaired({
          deviceId: msg.deviceId,
          userId: msg.userId,
          userName: msg.userName,
        });
        const snap = this._state.getSnapshot();
        this._onNotify('Device Paired', 'Focus Mode agent is now linked to your dashboard.');
        return this._send(ws, {
          type: 'paired',
          device: snap.device,
          state: snap.mode,
          pairTokenHash: verification.pairTokenHash,
        });
      }

      case 'unpair': {
        if (this._state.getSnapshot().activeSession) {
          await this._focus.exitFocus('UNPAIRED');
        }
        this._state.clearPairing();
        const fresh = this._pairing.generateCode();
        this._onNotify('Device Unpaired', 'Agent unlinked. A new pairing code is ready.');
        return this._send(ws, {
          type: 'state',
          mode: 'IDLE',
          state: 'IDLE',
          paired: false,
          pairingCode: fresh.code,
        });
      }

      case 'updateAllowList': {
        const userApps = Array.isArray(msg.allowList) ? msg.allowList : msg.userApps || [];
        this._state.setUserAllowList(userApps);
        return this._send(ws, this._buildStateMessage());
      }

      case 'enterFocus': {
        const result = await this._focus.enterFocus({
          durationMin: msg.durationMin,
          allowList: msg.allowList,
          source: msg.source || 'MANUAL',
          sessionId: msg.sessionId,
        });
        this._onNotify(
          'Focus Mode Started',
          `Focus session active for ${result.durationMin} minutes. Protected apps remain open.`
        );
        return this._send(ws, result);
      }

      case 'exitFocus': {
        const result = await this._focus.exitFocus(msg.reason || 'USER_ENDED');
        this._onNotify('Focus Mode Ended', 'All minimized windows have been restored.');
        return this._send(ws, result);
      }

      default:
        return this._sendError(ws, 'UNKNOWN_TYPE', `Unsupported message type: ${msg.type}`, msg.type);
    }
  }
}

module.exports = {
  LocalWebSocketServer,
  DEFAULT_PORT,
  HOST,
  buildAllowedOrigins,
  isAllowedDashboardOrigin,
};
