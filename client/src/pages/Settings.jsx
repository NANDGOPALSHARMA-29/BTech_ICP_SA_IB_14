import { ArrowRight, Download, Laptop, ShieldCheck, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import AgentStatusBadge from '../components/AgentStatusBadge';
import { useAgent } from '../context/AgentContext';
import { useAuth } from '../context/AuthContext';
import { getAgentDownloadUrl } from '../utils/downloads';

export default function Settings() {
  const { user } = useAuth();
  const { status, wsConnected, paired, device } = useAgent();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Account & Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            View your signed-in account and local desktop agent status.
          </p>
        </div>
        <AgentStatusBadge />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Account</h2>
              <p className="text-xs text-muted">
                Signed-in FocusMode workspace identity.
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-surface p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Name</dt>
              <dd className="font-semibold text-ink">{user?.name || 'Member'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
              <dt className="text-muted">Email</dt>
              <dd className="truncate font-medium text-ink">
                {user?.email || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
              <dt className="text-muted">Role</dt>
              <dd>
                <span className="inline-flex items-center rounded-lg bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {user?.role || 'USER'}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        {/* Local Companion Agent */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-deep-indigo text-white">
              <Laptop className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Desktop Companion</h2>
              <p className="text-xs text-muted">
                Local-only WebSocket bridge on{' '}
                <code className="rounded bg-surface px-1 py-0.5">
                  ws://127.0.0.1:4545
                </code>
                .
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-surface p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Local Bridge</dt>
              <dd className="font-semibold text-ink">
                {wsConnected ? 'Reachable' : 'Not running'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
              <dt className="text-muted">Pairing</dt>
              <dd className="font-semibold text-ink">
                {paired ? 'Paired' : 'Not paired'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
              <dt className="text-muted">Mode</dt>
              <dd className="font-semibold text-ink">{status}</dd>
            </div>
            {device?.name && (
              <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
                <dt className="text-muted">Device</dt>
                <dd className="truncate font-medium text-ink">
                  {device.name} ({device.os || 'Desktop'})
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-4 w-4 text-teal" />
              <span>Supports Windows &amp; macOS desktop agents.</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={getAgentDownloadUrl('windows-setup')}
                download
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Windows (.exe)</span>
              </a>
              <Link
                to="/devices"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <span>Manage Devices</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
