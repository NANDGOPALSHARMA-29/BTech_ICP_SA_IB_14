import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  EyeOff,
  Laptop,
  Link2,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  fetchAgentDownloads,
  formatFileSize,
  getAgentDownloadUrl,
} from '../utils/downloads';

const STEPS = [
  {
    step: '01',
    title: 'Install',
    description:
      'Download the lightweight desktop tray agent. It runs quietly on your machine with zero background telemetry.',
    icon: Download,
    accent: 'bg-primary/10 text-primary',
  },
  {
    step: '02',
    title: 'Pair',
    description:
      'Connect your browser dashboard to the local agent using a short-lived pairing code over 127.0.0.1:4545.',
    icon: Link2,
    accent: 'bg-teal/10 text-teal',
  },
  {
    step: '03',
    title: 'Focus',
    description:
      'Pick a duration and your allowlist. Distracting windows minimize calmly and restore automatically when time is up.',
    icon: Timer,
    accent: 'bg-deep-indigo text-white',
  },
];

const PRIVACY_PROMISES = [
  {
    title: 'No screen recording or keylogging',
    body: 'FocusMode never captures screenshots, keystrokes, or browser history. Only active window titles are checked locally against your allowlist.',
    icon: EyeOff,
  },
  {
    title: 'Local-first enforcement',
    body: 'Your web dashboard communicates directly with the desktop agent via ws://127.0.0.1:4545. Rules are enforced on your device.',
    icon: Lock,
  },
  {
    title: 'Explicit consent & instant restore',
    body: 'Sessions only begin when you start or approve them. End a session anytime to immediately restore minimized windows.',
    icon: ShieldCheck,
  },
];

export default function Landing() {
  const { user, token } = useAuth();
  const isAuthenticated = Boolean(user && token);
  const [downloadTargets, setDownloadTargets] = useState([]);

  useEffect(() => {
    let active = true;
    fetchAgentDownloads().then((targets) => {
      if (active) setDownloadTargets(targets);
    });
    return () => {
      active = false;
    };
  }, []);

  const winSetupTarget = downloadTargets.find((t) => t.id === 'windows-setup');
  const winPortableTarget = downloadTargets.find((t) => t.id === 'windows-portable');
  const macTarget = downloadTargets.find((t) => t.id === 'mac');
  const winSize = formatFileSize(winSetupTarget?.sizeBytes);

  return (
    <div className="min-h-svh bg-surface text-ink overflow-x-hidden">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-ink">
              FocusMode
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-muted"
          >
            <a href="#workflow" className="hover:text-ink transition-colors">
              How it works
            </a>
            <a href="#privacy" className="hover:text-ink transition-colors">
              Privacy promise
            </a>
            <a href="#download" className="hover:text-ink transition-colors">
              Download agent
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <span>Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-ink transition-colors hover:bg-slate-200/60"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
                >
                  <span>Sign up</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal/25 bg-teal/10 px-3.5 py-1.5 text-xs font-semibold text-teal">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Install → Pair → Focus · Consent-Driven Deep Work</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
              Reclaim calm focus without invasive tracking.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              FocusMode pairs your web workspace with a lightweight desktop
              agent. Define the apps you need for deep work, minimize
              everything else with one click, and restore your desktop cleanly
              when your session ends.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="#download"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover"
              >
                <Laptop className="h-4 w-4" />
                <span>Desktop Companion</span>
              </a>
              <Link
                to={isAuthenticated ? '/dashboard' : '/signup'}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-slate-50"
              >
                <span>{isAuthenticated ? 'Open Dashboard' : 'Create Free Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-muted transition-colors hover:text-ink"
                >
                  Already have an account? Log in
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal" />
                Local WebSocket pairing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal" />
                Reversible window minimize
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal" />
                Zero screenshot surveillance
              </span>
            </div>
          </div>

          {/* Visual Calm Focus Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-deep-indigo text-white">
                    <Laptop className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Focus Session Preview
                    </p>
                    <p className="text-xs text-muted">ws://127.0.0.1:4545</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-2.5 py-1 text-xs font-semibold text-teal">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                  Ready
                </span>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between rounded-2xl bg-deep-indigo p-4 text-white">
                  <div>
                    <p className="text-xs font-medium text-slate-300">
                      Active Allowlist Mode
                    </p>
                    <p className="mt-0.5 text-lg font-bold">45 min Deep Work</p>
                  </div>
                  <span className="rounded-xl bg-teal/20 px-3 py-1 text-xs font-semibold text-teal">
                    Focusing
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-surface p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Permitted Applications
                  </p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {['VS Code', 'Terminal', 'Localhost Docs'].map((app) => (
                      <li
                        key={app}
                        className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-slate-100"
                      >
                        <span className="font-medium text-ink">{app}</span>
                        <span className="text-xs font-medium text-teal">
                          Allowed
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Install -> Pair -> Focus Section */}
      <section
        id="workflow"
        className="border-t border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Simple Three-Step Flow
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Install → Pair → Focus
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Built to get out of your way in under two minutes, keeping control
              strictly in your hands.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ step, title, description, icon: Icon, accent }) => (
              <div
                key={step}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-surface p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-muted">
                      STEP {step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy & Consent Promise */}
      <section id="privacy" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl bg-deep-indigo p-6 text-white sm:p-10">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-teal">
                <ShieldCheck className="h-4 w-4" />
                <span>Privacy & Consent Promise</span>
              </div>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Focus tools should protect your attention, not monitor you.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                FocusMode is designed around transparent consent. You decide
                what stays open, when a session begins, and when to step out.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {PRIVACY_PROMISES.map(({ title, body, icon: Icon }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal/20 text-teal">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Download Agent CTA */}
      <section
        id="download"
        className="border-t border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-teal">
                Desktop Companion
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Run the FocusMode Desktop Agent
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                Install the tray agent for your OS, then sign in or create an
                account to pair your workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <span>Get Started Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-slate-50"
              >
                Log in
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-surface p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-ink">Windows</h3>
                  {winSize && (
                    <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                      v1.0.0 · {winSize}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">
                  Windows 10 / 11 (x64) · Win32 window minimize &amp; instant restore
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={getAgentDownloadUrl('windows-setup')}
                  download
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Installer (.exe)</span>
                </a>
                {winPortableTarget?.available !== false && (
                  <a
                    href={getAgentDownloadUrl('windows-portable')}
                    download
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <span>Portable (.exe)</span>
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-surface p-5">
              <div>
                <h3 className="text-base font-bold text-ink">macOS</h3>
                <p className="mt-1 text-xs text-muted">
                  macOS 13+ (Apple Silicon &amp; Intel) · System Events app hide &amp; restore
                </p>
              </div>
              {macTarget?.available ? (
                <a
                  href={getAgentDownloadUrl('mac')}
                  download
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Download className="h-4 w-4" />
                  <span>Download for macOS (.dmg)</span>
                </a>
              ) : (
                <Link
                  to={isAuthenticated ? '/devices' : '/signup'}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <span>{isAuthenticated ? 'Pair on Devices' : 'Set up on Devices'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-muted sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-ink">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>FocusMode</span>
            <span className="font-normal text-muted">
              · Calm, consent-first focus sessions
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-ink transition-colors">
              Log in
            </Link>
            <Link to="/signup" className="hover:text-ink transition-colors">
              Sign up
            </Link>
            <a href="#privacy" className="hover:text-ink transition-colors">
              Privacy Promise
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
