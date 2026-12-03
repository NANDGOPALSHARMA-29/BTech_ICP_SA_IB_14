import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

const AgentContext = createContext(null);

/**
 * Live WebSocket client for the Focus Mode local companion agent (ws://127.0.0.1:4545).
 *
 * Preserves the AgentContext contract:
 * {
 *   status: 'DISCONNECTED' | 'CONNECTED' | 'FOCUSING',
 *   wsConnected: boolean,
 *   paired: boolean,
 *   device: object | null,
 *   pairingCode: string | null,
 *   activeSession: object | null,
 *   pairDevice(code, deviceInfo): Promise<object>,
 *   unpairDevice(): Promise<object>,
 *   startFocus(durationMin, allowList, options): Promise<object>,
 *   endFocus(reason): Promise<object>,
 *   updateAllowList(allowList): void,
 *   reconnect(): void,
 * }
 */
const AGENT_WS_URL = import.meta.env.VITE_AGENT_WS_URL || 'ws://127.0.0.1:4545';
const COMMAND_TIMEOUT_MS = 10000;
const RECONNECT_DELAY_MS = 3000;

function toIsoTimestamp(value) {
  if (!value) return new Date().toISOString();
  if (typeof value === 'number') return new Date(value).toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function normalizeActiveSession(rawSession, userAllowList = []) {
  if (!rawSession) return null;
  const durationMin = Math.max(1, Number(rawSession.durationMin) || 25);
  const startedAt = toIsoTimestamp(rawSession.startedAt ?? rawSession.at);
  const endsAt = rawSession.endsAt
    ? toIsoTimestamp(rawSession.endsAt)
    : new Date(new Date(startedAt).getTime() + durationMin * 60 * 1000).toISOString();

  return {
    id: rawSession.sessionId || rawSession.id || `agent-session-${Date.now()}`,
    sessionId: rawSession.sessionId || rawSession.id || null,
    durationMin,
    allowList: Array.isArray(userAllowList) ? userAllowList : [],
    startedAt,
    endsAt,
    source: rawSession.source || 'MANUAL',
    minimizedCount: rawSession.minimizedCount ?? 0,
  };
}

function resolveAgentStatus(wsOpen, paired, mode) {
  if (!wsOpen) return 'DISCONNECTED';
  if (mode === 'FOCUSING') return 'FOCUSING';
  if (paired || mode === 'PAIRED') return 'CONNECTED';
  return 'DISCONNECTED';
}

export function AgentProvider({ children }) {
  const [status, setStatus] = useState('DISCONNECTED');
  const [wsConnected, setWsConnected] = useState(false);
  const [paired, setPaired] = useState(false);
  const [device, setDevice] = useState(null);
  const [pairingCode, setPairingCode] = useState(null);
  const [activeSession, setActiveSession] = useState(null);

  const socketRef = useRef(null);
  const connectRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const isUnmountedRef = useRef(false);
  const userAllowListRef = useRef([]);
  const pairedRef = useRef(false);
  const lastDashboardEndedRef = useRef(null);
  const pendingRef = useRef({
    paired: null,
    unpair: null,
    enterFocus: null,
    exitFocus: null,
  });

  const rejectAllPending = useCallback((reasonMessage) => {
    for (const key of Object.keys(pendingRef.current)) {
      const pending = pendingRef.current[key];
      if (pending) {
        window.clearTimeout(pending.timeoutId);
        pending.reject(new Error(reasonMessage));
        pendingRef.current[key] = null;
      }
    }
  }, []);

  const resolvePending = useCallback((key, payload) => {
    const pending = pendingRef.current[key];
    if (!pending) return false;
    window.clearTimeout(pending.timeoutId);
    pendingRef.current[key] = null;
    pending.resolve(payload);
    return true;
  }, []);

  const rejectPending = useCallback((key, errorMessage) => {
    const pending = pendingRef.current[key];
    if (!pending) return false;
    window.clearTimeout(pending.timeoutId);
    pendingRef.current[key] = null;
    pending.reject(new Error(errorMessage));
    return true;
  }, []);

  const connect = useCallback(() => {
    if (isUnmountedRef.current) return;
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    const existing = socketRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const socket = new WebSocket(AGENT_WS_URL);
    socketRef.current = socket;

    socket.addEventListener('open', () => {
      if (socketRef.current !== socket) return;
      setWsConnected(true);
    });

    socket.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }

      if (message.type === 'hello' || message.type === 'state') {
        const mode = message.mode || message.state;
        const isPaired = Boolean(message.paired);
        pairedRef.current = isPaired;
        setPaired(isPaired);

        if (message.device) {
          setDevice(message.device);
        } else if (message.deviceName || message.os) {
          setDevice((prev) => ({
            ...(prev || {}),
            name: message.deviceName || prev?.name || 'Desktop Agent',
            os: message.os || prev?.os || 'Desktop',
          }));
          if (message.type === 'hello' && isPaired && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'getState' }));
          }
        }

        const nextUserAllowList = Array.isArray(message.allowList?.user)
          ? message.allowList.user
          : userAllowListRef.current;
        userAllowListRef.current = nextUserAllowList;

        setPairingCode(message.pairingCode || null);
        setActiveSession(normalizeActiveSession(message.activeSession, nextUserAllowList));
        setStatus(resolveAgentStatus(socket.readyState === WebSocket.OPEN, isPaired, mode));

        if (message.paired === false) {
          resolvePending('unpair', message);
        }
        return;
      }

      if (message.type === 'paired') {
        pairedRef.current = true;
        setPaired(true);
        if (message.device) setDevice(message.device);
        setPairingCode(null);
        setStatus(message.state === 'FOCUSING' ? 'FOCUSING' : 'CONNECTED');
        resolvePending('paired', message);
        return;
      }

      if (message.type === 'focusStarted') {
        const normalized = normalizeActiveSession(message, userAllowListRef.current);
        setActiveSession(normalized);
        setStatus('FOCUSING');
        resolvePending('enterFocus', normalized);
        return;
      }

      if (message.type === 'focusEnded') {
        const wasInitiatedByDashboard = Boolean(pendingRef.current.exitFocus);
        setActiveSession(null);
        setStatus(pairedRef.current ? 'CONNECTED' : 'DISCONNECTED');
        resolvePending('exitFocus', message);

        if (wasInitiatedByDashboard) {
          lastDashboardEndedRef.current = {
            sessionId: message.sessionId || null,
            at: Date.now(),
          };
          return;
        }

        const recent = lastDashboardEndedRef.current;
        const isDuplicateEcho =
          recent &&
          Date.now() - recent.at < 3000 &&
          (message.reason === 'NO_ACTIVE_SESSION' ||
            (message.sessionId && message.sessionId === recent.sessionId));

        if (!isDuplicateEcho) {
          window.dispatchEvent(
            new CustomEvent('agent:focus-ended', { detail: message })
          );
        }
        return;
      }

      if (message.type === 'error') {
        const errorMsg = message.message || 'Desktop agent command failed.';
        if (message.requestType && pendingRef.current[message.requestType]) {
          rejectPending(message.requestType, errorMsg);
        }
      }
    });

    socket.addEventListener('close', () => {
      if (socketRef.current === socket) {
        socketRef.current = null;
        pairedRef.current = false;
        setWsConnected(false);
        setPaired(false);
        setStatus('DISCONNECTED');
        setPairingCode(null);
        setActiveSession(null);
        rejectAllPending('Connection to the desktop agent was lost.');

        if (!isUnmountedRef.current && !reconnectTimerRef.current) {
          reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = null;
            connectRef.current?.();
          }, RECONNECT_DELAY_MS);
        }
      }
    });

    socket.addEventListener('error', () => {
      if (socketRef.current === socket) {
        setWsConnected(false);
        setStatus('DISCONNECTED');
      }
    });
  }, [rejectAllPending, rejectPending, resolvePending]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    isUnmountedRef.current = false;
    connect();

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) {
        socket.close();
      }
    };
  }, [connect]);

  const sendCommand = useCallback((pendingKey, payload, inFlightMessage, timeoutMessage) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('Start the desktop agent and wait for it to connect.'));
    }
    if (pendingRef.current[pendingKey]) {
      return Promise.reject(new Error(inFlightMessage));
    }

    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        pendingRef.current[pendingKey] = null;
        reject(new Error(timeoutMessage));
      }, COMMAND_TIMEOUT_MS);

      pendingRef.current[pendingKey] = { resolve, reject, timeoutId };
      socket.send(JSON.stringify(payload));
    });
  }, []);

  const pairDevice = useCallback((code, deviceInfo = {}) => {
    const trimmed = String(code ?? '').trim();
    if (!/^\d{6}$/.test(trimmed)) {
      return Promise.reject(new Error('Enter the 6-digit code shown in the agent.'));
    }

    return sendCommand(
      'paired',
      {
        type: 'paired',
        pairingCode: trimmed,
        deviceId: deviceInfo.deviceId,
        userId: deviceInfo.userId,
        userName: deviceInfo.userName,
      },
      'A pairing request is already in progress.',
      'The desktop agent did not respond to the pairing request.'
    );
  }, [sendCommand]);

  const unpairDevice = useCallback(() => {
    return sendCommand(
      'unpair',
      { type: 'unpair' },
      'An unpair request is already in progress.',
      'The desktop agent did not confirm the unpair request.'
    );
  }, [sendCommand]);

  const startFocus = useCallback(
    async (durationMin = 25, allowList = [], options = {}) => {
      if (!wsConnected || !pairedRef.current) {
        throw new Error('Connect and pair the desktop agent before starting focus.');
      }

      const minutes = Math.max(1, Number(durationMin) || 25);
      const cleanAllowList = Array.isArray(allowList) ? allowList : [];
      userAllowListRef.current = cleanAllowList;

      return sendCommand(
        'enterFocus',
        {
          type: 'enterFocus',
          durationMin: minutes,
          allowList: cleanAllowList,
          source: options.source || 'MANUAL',
          ...(options.sessionId ? { sessionId: options.sessionId } : {}),
        },
        'A start focus request is already in progress.',
        'The desktop agent did not confirm starting focus mode.'
      );
    },
    [sendCommand, wsConnected]
  );

  const endFocus = useCallback(
    async (reason = 'USER_ENDED') => {
      if (!wsConnected) {
        throw new Error('Cannot reach the desktop agent to end focus.');
      }

      return sendCommand(
        'exitFocus',
        { type: 'exitFocus', reason },
        'An end focus request is already in progress.',
        'The desktop agent did not confirm ending focus mode.'
      );
    },
    [sendCommand, wsConnected]
  );

  const updateAllowList = useCallback((allowList = []) => {
    const cleanAllowList = Array.isArray(allowList) ? allowList : [];
    userAllowListRef.current = cleanAllowList;
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'updateAllowList', allowList: cleanAllowList }));
    }
  }, []);

  return (
    <AgentContext.Provider
      value={{
        status,
        wsConnected,
        paired,
        device,
        pairingCode,
        activeSession,
        pairDevice,
        unpairDevice,
        startFocus,
        endFocus,
        updateAllowList,
        reconnect: connect,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAgent() {
  const ctx = useContext(AgentContext);
  if (!ctx) {
    throw new Error('useAgent must be used within an AgentProvider');
  }
  return ctx;
}

export default AgentContext;
