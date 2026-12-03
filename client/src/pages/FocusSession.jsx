import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldCheck,
  Square,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAgent } from '../context/AgentContext';
import {
  getActiveBackendSessionMeta,
  getMockSessions,
  isOfflineFallbackError,
  PROTECTED_APPS,
  saveMockSessions,
  setActiveBackendSessionMeta,
} from '../utils/fallbackData';

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function FocusSession() {
  const { status, activeSession, endFocus } = useAgent();
  const navigate = useNavigate();

  const storedMeta = useMemo(() => getActiveBackendSessionMeta(), []);
  const sessionInfo = activeSession || (status === 'FOCUSING' ? storedMeta : null);

  const totalSeconds = useMemo(() => {
    const mins = Number(sessionInfo?.durationMin) || 25;
    return Math.max(60, mins * 60);
  }, [sessionInfo]);

  const [secondsLeft, setSecondsLeft] = useState(() => {
    if (!sessionInfo?.endsAt) return totalSeconds;
    const diff = Math.ceil(
      (new Date(sessionInfo.endsAt).getTime() - Date.now()) / 1000
    );
    return Math.max(0, diff);
  });
  const [ending, setEnding] = useState(false);
  const completedOnceRef = useRef(false);

  useEffect(() => {
    if (!sessionInfo?.endsAt) {
      return undefined;
    }

    const computeRemaining = () => {
      const diff = Math.ceil(
        (new Date(sessionInfo.endsAt).getTime() - Date.now()) / 1000
      );
      return Math.max(0, diff);
    };

    const interval = setInterval(() => {
      setSecondsLeft(computeRemaining());
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionInfo]);

  const displaySeconds = sessionInfo?.endsAt ? secondsLeft : totalSeconds;

  const handleFinishSession = useCallback(
    async (isNaturalComplete = false) => {
      if (ending) return;
      setEnding(true);

      const meta = getActiveBackendSessionMeta();
      const targetId = meta?.sessionId || sessionInfo?.id;
      const startedAtMs = sessionInfo?.startedAt
        ? new Date(sessionInfo.startedAt).getTime()
        : Date.now();
      const elapsedMinutes = Math.max(
        1,
        Math.round((Date.now() - startedAtMs) / 60000)
      );
      const actualDurationMin = isNaturalComplete
        ? Number(sessionInfo?.durationMin) || elapsedMinutes
        : elapsedMinutes;

      try {
        await endFocus();

        if (targetId) {
          try {
            await api.patch(`/sessions/${targetId}`, {
              status: 'COMPLETED',
              endedAt: new Date().toISOString(),
              actualDurationMin,
            });
          } catch (apiErr) {
            if (!isOfflineFallbackError(apiErr)) {
              toast.error(
                apiErr?.response?.data?.message ||
                  'Focus ended locally, but server sync failed.'
              );
            }
            const mockSessions = getMockSessions();
            const updated = mockSessions.map((item) =>
              (item._id || item.id) === targetId
                ? {
                    ...item,
                    status: 'COMPLETED',
                    endedAt: new Date().toISOString(),
                    actualDurationMin,
                  }
                : item
            );
            saveMockSessions(updated);
          }
        }

        setActiveBackendSessionMeta(null);
        toast.success(
          isNaturalComplete
            ? 'Focus session complete! Windows restored.'
            : 'Focus session ended. Windows restored.'
        );
        navigate('/dashboard', { replace: true });
      } catch (err) {
        toast.error(err?.message || 'Could not end focus session.');
      } finally {
        setEnding(false);
      }
    },
    [endFocus, ending, navigate, sessionInfo]
  );

  useEffect(() => {
    if (
      status === 'FOCUSING' &&
      sessionInfo &&
      displaySeconds === 0 &&
      !completedOnceRef.current
    ) {
      completedOnceRef.current = true;
      handleFinishSession(true);
    }
  }, [displaySeconds, status, sessionInfo, handleFinishSession]);

  // Empty state if user navigates to /focus without an active session
  if (status !== 'FOCUSING' && !sessionInfo) {
    return (
      <div className="min-h-svh w-full bg-deep-indigo text-white flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-teal">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">
            No active focus session
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Start a focus session from your dashboard to enter full-screen calm
            mode with your live countdown timer.
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, displaySeconds / totalSeconds)) : 0;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const allowedApps = Array.isArray(sessionInfo?.allowList)
    ? sessionInfo.allowList
    : [];

  return (
    <div className="min-h-svh w-full bg-deep-indigo text-white flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-8 overflow-x-hidden">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Dashboard</span>
        </Link>

        <span
          role="status"
          className="inline-flex items-center gap-2 rounded-full bg-teal px-4 py-1.5 text-xs font-semibold text-white shadow-sm"
        >
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          <span>Focus mode is on</span>
        </span>
      </header>

      {/* Center Countdown Ring & Controls */}
      <main className="mx-auto my-8 flex w-full max-w-3xl flex-col items-center text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">
          Deep Work Session · {sessionInfo?.durationMin || 25} min
        </p>

        {/* Live Countdown Ring */}
        <div className="relative mt-6 flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
          <svg
            className="h-full w-full -rotate-90"
            viewBox="0 0 260 260"
            aria-hidden="true"
          >
            <circle
              cx="130"
              cy="130"
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth="10"
            />
            <circle
              cx="130"
              cy="130"
              r={radius}
              fill="none"
              stroke="#0D9488"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-700 ease-linear"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
            <span
              aria-live="polite"
              className="font-mono text-5xl font-bold tracking-tight text-white sm:text-6xl"
            >
              {formatCountdown(displaySeconds)}
            </span>
            <span className="mt-2 text-xs font-medium text-slate-300">
              remaining
            </span>
          </div>
        </div>

        {/* End Focus Button (#DC2626) */}
        <button
          type="button"
          onClick={() => handleFinishSession(false)}
          disabled={ending}
          className="mt-8 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-danger px-7 py-3.5 text-sm font-semibold text-white shadow-lg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {ending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Ending Focus...</span>
            </>
          ) : (
            <>
              <Square className="h-4 w-4 fill-current" />
              <span>End Focus</span>
            </>
          )}
        </button>

        {/* Allow-listed Apps Panel */}
        <section
          aria-label="Currently allow-listed apps"
          className="mt-10 w-full rounded-2xl border border-white/10 bg-white/5 p-5 text-left sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              Currently Allow-Listed Apps
            </h2>
            <span className="text-xs text-slate-300">
              {PROTECTED_APPS.length + allowedApps.length} apps permitted
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {PROTECTED_APPS.map((app) => (
              <span
                key={app.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100"
              >
                <Lock className="h-3 w-3 text-slate-300" />
                <span>{app.name}</span>
              </span>
            ))}

            {allowedApps.map((appName) => (
              <span
                key={appName}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal/40 bg-teal/20 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-teal" />
                <span>{appName}</span>
              </span>
            ))}
          </div>

          {allowedApps.length === 0 && (
            <p className="mt-3 text-xs text-slate-300">
              Only protected essentials are open during this session.
            </p>
          )}
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-400">
        Ending Focus restores all minimized foreground windows automatically.
      </footer>
    </div>
  );
}
