import { useState } from 'react';
import { Link2, Play, ShieldCheck, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useAgent } from '../context/AgentContext';
import AgentStatusBadge from '../components/AgentStatusBadge';

export default function DashboardPlaceholder({ title = 'Dashboard' }) {
  const { user } = useAuth();
  const { status, pairingCode, activeSession, pairDevice, startFocus, endFocus } =
    useAgent();
  const [codeInput, setCodeInput] = useState('FOCUS-1234');
  const [busy, setBusy] = useState(false);

  const handleQuickPair = async () => {
    setBusy(true);
    try {
      await pairDevice(codeInput);
      toast.success('Agent paired (stub mode).');
    } catch (err) {
      toast.error(err?.message || 'Pairing failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickFocus = async () => {
    setBusy(true);
    try {
      await startFocus(25, ['VS Code', 'Terminal']);
      toast.success('Focus session started (stub mode).');
    } catch (err) {
      toast.error(err?.message || 'Could not start focus.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickEnd = async () => {
    setBusy(true);
    try {
      await endFocus();
      toast.success('Focus session ended.');
    } catch (err) {
      toast.error(err?.message || 'Could not end focus.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">
            Welcome back, {user?.name || user?.email || 'Focused Member'}.
          </p>
        </div>
        <AgentStatusBadge />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2.5 text-ink">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold">Agent Integration Shell</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            This workspace is wired to <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-ink">AgentContext</code>{' '}
            so you can preview status transitions before the local WebSocket
            (<code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-ink">ws://127.0.0.1:4545</code>) is connected.
          </p>

          <div className="mt-4 space-y-2 rounded-xl bg-surface p-3.5 text-xs text-muted">
            <div className="flex justify-between gap-2">
              <span>Current Status</span>
              <span className="font-semibold text-ink">{status}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Pairing Code</span>
              <span className="font-mono text-ink">{pairingCode || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Active Session</span>
              <span className="font-mono text-ink">
                {activeSession ? `${activeSession.durationMin} min` : 'None'}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink">
            Test Agent State Transitions
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Simulate pairing and focus mode to verify the sidebar badge and
            active focus banner.
          </p>

          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Pairing code"
                aria-label="Pairing code"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleQuickPair}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                <Link2 className="h-4 w-4" />
                <span>Pair Device</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || status === 'DISCONNECTED' || status === 'FOCUSING'}
                onClick={handleQuickFocus}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                <span>Start 25m Focus</span>
              </button>
              <button
                type="button"
                disabled={busy || status !== 'FOCUSING'}
                onClick={handleQuickEnd}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Square className="h-4 w-4" />
                <span>End Focus</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
