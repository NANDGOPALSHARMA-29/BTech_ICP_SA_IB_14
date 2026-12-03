import { createContext, useCallback, useContext, useState } from 'react';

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

  const pairDevice = useCallback(async (code) => {
    const trimmed = String(code ?? '').trim();
    if (!trimmed) {
      throw new Error('A valid pairing code is required.');
    }

    // TODO(connecting-dev): Send PAIR_DEVICE message over ws://127.0.0.1:4545
    await new Promise((resolve) => setTimeout(resolve, 350));

    setPairingCode(trimmed);
    setStatus('CONNECTED');
    return { paired: true, pairingCode: trimmed };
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
