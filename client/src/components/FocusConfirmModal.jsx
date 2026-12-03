import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PROTECTED_APPS } from '../utils/fallbackData';

export default function FocusConfirmModal({
  open,
  durationMin,
  allowedApps,
  agentStatus,
  submitting,
  onClose,
  onConfirm,
}) {
  if (!open) return null;

  const isDisconnected = agentStatus === 'DISCONNECTED';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-confirm-title"
    >
      <div
        className="fixed inset-0 bg-ink/50 backdrop-blur-xs"
        onClick={submitting ? undefined : onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-deep-indigo text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="focus-confirm-title"
                className="text-lg font-bold tracking-tight text-ink"
              >
                Confirm Focus Session ({durationMin} min)
              </h2>
              <p className="text-xs text-muted">
                Review what will happen before Focus Mode activates.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {isDisconnected && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber/30 bg-amber/10 p-3.5 text-xs text-ink">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
              <div className="space-y-1">
                <p className="font-semibold">
                  No device connected — start your agent
                </p>
                <p className="text-muted">
                  Pair your desktop agent first so FocusMode can manage windows
                  on your machine.{' '}
                  <Link
                    to="/devices"
                    onClick={onClose}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    Go to Devices
                  </Link>
                </p>
              </div>
            </div>
          )}

          {/* What will happen */}
          <div className="rounded-xl border border-slate-200 bg-surface p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              What happens next
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              Other foreground applications outside your allowlist will calmly
              step aside (minimize) for{' '}
              <span className="font-semibold">{durationMin} minutes</span>. You
              can end the session anytime to restore them immediately.
            </p>
          </div>

          {/* What stays open */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal">
                What stays open
              </p>
              <Link
                to="/allowlist"
                onClick={onClose}
                className="text-xs font-semibold text-primary hover:text-primary-hover"
              >
                Edit allowlist
              </Link>
            </div>

            <div className="mt-3 space-y-2.5">
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-muted">
                  Protected essentials (always open)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PROTECTED_APPS.map((app) => (
                    <span
                      key={app.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface px-2.5 py-1 text-xs font-medium text-ink"
                    >
                      <Lock className="h-3 w-3 text-muted" />
                      <span>{app.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-muted">
                  Your allow-listed apps ({allowedApps.length})
                </p>
                {allowedApps.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {allowedApps.map((appName) => (
                      <span
                        key={appName}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal/25 bg-teal/10 px-2.5 py-1 text-xs font-medium text-teal"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{appName}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted">
                    No custom apps added — only Browser, Focus Agent, and System
                    Critical will remain open.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting || isDisconnected}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Starting Focus...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Confirm & Start</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
