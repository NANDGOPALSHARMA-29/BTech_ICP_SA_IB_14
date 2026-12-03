import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Forbidden() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-danger">
          403 · Access Restricted
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
          Admin permissions required
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          You are signed in, but this area is restricted to workspace
          administrators. Return to your dashboard to continue your focus
          sessions.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-slate-50"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
