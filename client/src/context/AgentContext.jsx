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
 * Placeholder AgentContext for conflict-free frontend & agent integration.
 *
 * Integration contract for Connecting Developer:
 * Replace the mock state transitions below with a WebSocket client connected
 * to ws://127.0.0.1:4545 while preserving the exact context shape:
 * {
 *   status: 'DISCONNECTED' | 'CONNECTED' | 'FOCUSING',
 *   pairingCode: string | null,
 *   activeSession: object | null,
 *   pairDevice(code): Promise<object>,
 *   startFocus(durationMin, allowList): Promise<object>,
 *   endFocus(): Promise<object>,
 * }
 */
export function AgentProvider({ children }) {
  const [status, setStatus] = useState('DISCONNECTED');
  const [pairingCode, setPairingCode] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const socketRef = useRef(null);
  const pendingPairRef = useRef(null);
  const pendingUnpairRef = useRef(null);

  useEffect(() => {
    const socket = new WebSocket('ws://127.0.0.1:4545');
    socketRef.current = socket;

    socket.addEventListener('open', () => setStatus('CONNECTED'));
    socket.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }

      if (message.type === 'hello' || message.type === 'state') {
        const mode = message.mode || message.state;
        setPairingCode(message.pairingCode || null);
        setActiveSession(message.activeSession || null);
        setStatus(
          mode === 'FOCUSING'
            ? 'FOCUSING'
            : socket.readyState === WebSocket.OPEN
              ? 'CONNECTED'
              : 'DISCONNECTED',
        );

        if (pendingUnpairRef.current && message.paired === false) {
          window.clearTimeout(pendingUnpairRef.current.timeoutId);
          pendingUnpairRef.current.resolve(message);
          pendingUnpairRef.current = null;
        }
      }

      if (message.type === 'paired' && pendingPairRef.current) {
        window.clearTimeout(pendingPairRef.current.timeoutId);
        pendingPairRef.current.resolve(message);
        pendingPairRef.current = null;
      }

      if (message.type === 'error' && message.requestType === 'paired' && pendingPairRef.current) {
        window.clearTimeout(pendingPairRef.current.timeoutId);
        pendingPairRef.current.reject(new Error(message.message || 'Agent pairing failed.'));
        pendingPairRef.current = null;
      }
    });

    socket.addEventListener('close', () => {
      if (socketRef.current === socket) {
        socketRef.current = null;
        setStatus('DISCONNECTED');
        setPairingCode(null);
        setActiveSession(null);
      }

      if (pendingPairRef.current) {
        window.clearTimeout(pendingPairRef.current.timeoutId);
        pendingPairRef.current.reject(new Error('Connection to the desktop agent was lost.'));
        pendingPairRef.current = null;
      }
      if (pendingUnpairRef.current) {
        window.clearTimeout(pendingUnpairRef.current.timeoutId);
        pendingUnpairRef.current.reject(new Error('Connection to the desktop agent was lost.'));
        pendingUnpairRef.current = null;
      }
    });

    socket.addEventListener('error', () => setStatus('DISCONNECTED'));

    return () => {
      if (socketRef.current === socket) socketRef.current = null;
      socket.close();
    };
  }, []);

  const pairDevice = useCallback((code, deviceInfo) => {
    const trimmed = String(code ?? '').trim();
    const socket = socketRef.current;

    if (!/^\d{6}$/.test(trimmed)) {
      return Promise.reject(new Error('Enter the 6-digit code shown in the agent.'));
    }
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('Start the desktop agent and wait for it to connect.'));
    }
    if (pendingPairRef.current) {
      return Promise.reject(new Error('A pairing request is already in progress.'));
    }

    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        pendingPairRef.current = null;
        reject(new Error('The desktop agent did not respond to the pairing request.'));
      }, 10000);
      pendingPairRef.current = { resolve, reject, timeoutId };

      socket.send(JSON.stringify({
        type: 'paired',
        pairingCode: trimmed,
        deviceId: deviceInfo.deviceId,
        userId: deviceInfo.userId,
        userName: deviceInfo.userName,
      }));
    });
  }, []);

  const unpairDevice = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('Cannot reach the desktop agent to undo pairing.'));
    }
    if (pendingUnpairRef.current) {
      return Promise.reject(new Error('An unpair request is already in progress.'));
    }

    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        pendingUnpairRef.current = null;
        reject(new Error('The desktop agent did not confirm the unpair request.'));
      }, 10000);
      pendingUnpairRef.current = { resolve, reject, timeoutId };
      socket.send(JSON.stringify({ type: 'unpair' }));
    });
  }, []);

  const startFocus = useCallback(
    async (durationMin = 25, allowList = []) => {
      if (status === 'DISCONNECTED') {
        throw new Error('Connect and pair the desktop agent before starting focus.');
      }

      const minutes = Math.max(1, Number(durationMin) || 25);
      const startedAt = new Date();
      const endsAt = new Date(startedAt.getTime() + minutes * 60 * 1000);

      const session = {
        id: `mock-session-${Date.now()}`,
        durationMin: minutes,
        allowList: Array.isArray(allowList) ? allowList : [],
        startedAt: startedAt.toISOString(),
        endsAt: endsAt.toISOString(),
      };

      // TODO(connecting-dev): Send START_FOCUS command over ws://127.0.0.1:4545
      await new Promise((resolve) => setTimeout(resolve, 250));

      setActiveSession(session);
      setStatus('FOCUSING');
      return session;
    },
    [status]
  );

  const endFocus = useCallback(async () => {
    // TODO(connecting-dev): Send END_FOCUS command over ws://127.0.0.1:4545
    await new Promise((resolve) => setTimeout(resolve, 200));

    setActiveSession(null);
    setStatus(pairingCode ? 'CONNECTED' : 'DISCONNECTED');
    return { ended: true };
  }, [pairingCode]);

  return (
    <AgentContext.Provider
      value={{
        status,
        pairingCode,
        activeSession,
        pairDevice,
        unpairDevice,
        startFocus,
        endFocus,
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
