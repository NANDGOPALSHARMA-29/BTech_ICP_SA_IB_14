import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Laptop,
  ListChecks,
  Play,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import FocusConfirmModal from '../components/FocusConfirmModal';
import { useAgent } from '../context/AgentContext';
import { useAuth } from '../context/AuthContext';
import {
  getMockAllowlist,
  getMockSchedules,
  getMockSessions,
  isOfflineFallbackError,
  saveMockSessions,
  setActiveBackendSessionMeta,
} from '../utils/fallbackData';
import { getNextScheduleOccurrence } from '../utils/scheduleHelpers';
import {
  extractSessionDeviceId,
  getApiErrorMessage,
  isMongoObjectId,
  normalizeSessionRecord,
  reconcileStaleDeviceSessions,
} from '../utils/sessionHelpers';

const DURATION_PRESETS = [25, 50, 60];

function formatDurationMinutes(totalMinutes) {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function isSameLocalDay(iso) {
  if (!iso) return false;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return false;
  const now = new Date();
  return (
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate()
  );
}

const SESSION_BADGE = {
  COMPLETED: 'bg-teal/10 text-teal border-teal/25',
  ACTIVE: 'bg-deep-indigo text-white border-primary/30',
  SCHEDULED: 'bg-primary/10 text-primary border-primary/25',
  CANCELLED: 'bg-slate-100 text-muted border-slate-200',
};

export default function Dashboard() {
  const { user } = useAuth();
  const { status, pairingCode, device: agentDevice, startFocus } = useAgent();
  const navigate = useNavigate();

  const [selectedPreset, setSelectedPreset] = useState(25);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('45');
  const [durationError, setDurationError] = useState('');

  const [sessions, setSessions] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [pairedDevices, setPairedDevices] = useState([]);
  const [allowedApps, setAllowedApps] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [startingSession, setStartingSession] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchDashboardData() {
      let fallbackMode = false;

      const [sessionsResult, allowlistResult, devicesResult, schedulesResult] =
        await Promise.allSettled([
          api.get('/sessions'),
          api.get('/allowlist'),
          api.get('/devices', { params: { status: 'paired' } }),
          api.get('/schedules'),
        ]);

      if (!active) return;

      if (sessionsResult.status === 'fulfilled') {
        const payload = sessionsResult.value.data;
        const list =
          payload?.data?.sessions ??
          payload?.sessions ??
          payload?.data ??
          payload ??
          [];
        setSessions(
          Array.isArray(list)
            ? list.map(normalizeSessionRecord).filter(Boolean)
            : []
        );
      } else {
        if (!isOfflineFallbackError(sessionsResult.reason)) {
          toast.error(
            getApiErrorMessage(sessionsResult.reason, 'Could not load sessions.')
          );
        }
        fallbackMode = true;
        setSessions(getMockSessions().map(normalizeSessionRecord).filter(Boolean));
      }

      if (allowlistResult.status === 'fulfilled') {
        const payload = allowlistResult.value.data;
        const apps =
          payload?.data?.apps ??
          payload?.apps ??
          payload?.data?.allowlist ??
          payload?.allowlist ??
          payload?.data?.domains ??
          payload?.domains ??
          [];
        setAllowedApps(Array.isArray(apps) ? apps : []);
      } else {
        fallbackMode = true;
        setAllowedApps(getMockAllowlist());
      }

      if (devicesResult.status === 'fulfilled') {
        const payload = devicesResult.value.data;
        const list =
          payload?.data?.devices ??
          payload?.devices ??
          payload?.data ??
          [];
        setPairedDevices(Array.isArray(list) ? list : []);
      }

      if (schedulesResult.status === 'fulfilled') {
        const payload = schedulesResult.value.data;
        const list =
          payload?.data?.schedules ??
          payload?.schedules ??
          payload?.data ??
          [];
        setSchedules(Array.isArray(list) ? list : []);
      } else if (isOfflineFallbackError(schedulesResult.reason)) {
        setSchedules(getMockSchedules());
      }

      setNowMs(Date.now());
      setUsingFallback(fallbackMode);
      setLoadingData(false);
    }

    fetchDashboardData();

    const handleSessionsUpdated = async () => {
      try {
        const res = await api.get('/sessions');
        const list =
          res.data?.data?.sessions ??
          res.data?.sessions ??
          res.data?.data ??
          res.data ??
          [];
        if (active && Array.isArray(list)) {
          setSessions(list.map(normalizeSessionRecord).filter(Boolean));
        }
      } catch (err) {
        if (active && isOfflineFallbackError(err)) {
          setSessions(getMockSessions().map(normalizeSessionRecord).filter(Boolean));
        }
      }
    };

    window.addEventListener('sessions:updated', handleSessionsUpdated);
    return () => {
      active = false;
      window.removeEventListener('sessions:updated', handleSessionsUpdated);
    };
  }, []);

  useEffect(() => {
    if (status !== 'CONNECTED') return undefined;
    const fallbackSingleDeviceId =
      pairedDevices.length === 1
        ? pairedDevices[0]._id || pairedDevices[0].id
        : null;
    const localDeviceId = isMongoObjectId(agentDevice?.deviceId)
      ? agentDevice.deviceId
      : isMongoObjectId(fallbackSingleDeviceId)
        ? fallbackSingleDeviceId
        : null;

    if (usingFallback) {
      const hasActiveMock = sessions.some((sess) => sess.status === 'ACTIVE');
      if (!hasActiveMock) return undefined;
      let active = true;
      Promise.resolve().then(() => {
        if (!active) return;
        const updatedMock = getMockSessions().map((sess) =>
          String(sess.status || '').toUpperCase() === 'ACTIVE'
            ? {
                ...sess,
                status: 'CANCELLED',
                endedAt: sess.endedAt || new Date().toISOString(),
              }
            : sess
        );
        saveMockSessions(updatedMock);
        setSessions(updatedMock.map(normalizeSessionRecord).filter(Boolean));
        setActiveBackendSessionMeta(null);
      });
      return () => {
        active = false;
      };
    }

    if (!localDeviceId) return undefined;

    const hasStale = sessions.some(
      (sess) =>
        sess.status === 'ACTIVE' &&
        extractSessionDeviceId(sess) === localDeviceId
    );
    if (!hasStale) return undefined;

    let active = true;
    reconcileStaleDeviceSessions(localDeviceId, sessions).then((patchedIds) => {
      if (!active || patchedIds.length === 0) return;
      const patchedSet = new Set(patchedIds);
      setSessions((prev) =>
        prev.map((sess) =>
          patchedSet.has(sess.id)
            ? normalizeSessionRecord({
                ...sess,
                status: 'cancelled',
                endedAt: sess.endedAt || new Date().toISOString(),
              })
            : sess
        )
      );
      setActiveBackendSessionMeta(null);
    });

    return () => {
      active = false;
    };
  }, [status, agentDevice?.deviceId, pairedDevices, sessions, usingFallback]);

  const effectiveDuration = useMemo(() => {
    if (!isCustomMode) return selectedPreset;
    return Number(customMinutes);
  }, [isCustomMode, selectedPreset, customMinutes]);

  const todayFocusMinutes = useMemo(() => {
    return sessions.reduce((sum, sess) => {
      if (sess.status !== 'COMPLETED' && sess.status !== 'ACTIVE') return sum;
      if (!isSameLocalDay(sess.startedAt || sess.createdAt)) return sum;
      return sum + (Number(sess.actualDurationMin ?? sess.durationMin) || 0);
    }, 0);
  }, [sessions]);

  const nextScheduledSession = useMemo(() => {
    return getNextScheduleOccurrence(schedules, nowMs);
  }, [schedules, nowMs]);

  const recentSessions = useMemo(() => {
    return [...sessions]
      .filter((sess) => sess.status !== 'SCHEDULED')
      .sort(
        (a, b) =>
          new Date(b.startedAt || b.createdAt || 0).getTime() -
          new Date(a.startedAt || a.createdAt || 0).getTime()
      )
      .slice(0, 6);
  }, [sessions]);

  const handleSelectPreset = (mins) => {
    setIsCustomMode(false);
    setSelectedPreset(mins);
    setDurationError('');
  };

  const handleSelectCustom = () => {
    setIsCustomMode(true);
    setDurationError('');
  };

  const handleOpenConfirmModal = () => {
    const mins = Number(effectiveDuration);
    if (!Number.isFinite(mins) || mins < 1 || mins > 240) {
      setDurationError('Enter a duration between 1 and 240 minutes.');
      toast.error('Please enter a valid duration (1–240 minutes).');
      return;
    }
    setDurationError('');
    setConfirmOpen(true);
  };

  const handleConfirmAndStart = async () => {
    const durationMin = Math.round(Number(effectiveDuration));
    setStartingSession(true);

    const candidateDeviceId = isMongoObjectId(agentDevice?.deviceId)
      ? agentDevice.deviceId
      : pairedDevices.find((d) => isMongoObjectId(d._id || d.id))?._id ||
        pairedDevices.find((d) => isMongoObjectId(d._id || d.id))?.id ||
        null;

    let createdBackendId = null;

    try {
      let backendSession = null;

      if (candidateDeviceId) {
        const createBackendSession = async () => {
          const res = await api.post('/sessions', {
            deviceId: candidateDeviceId,
            plannedDurationMinutes: durationMin,
          });
          return (
            res.data?.data?.session ??
            res.data?.session ??
            res.data?.data ??
            res.data
          );
        };

        try {
          backendSession = await createBackendSession();
          createdBackendId = backendSession?._id || backendSession?.id || null;
        } catch (apiErr) {
          const errCode = apiErr?.response?.data?.error?.code;
          if (errCode === 'ACTIVE_SESSION_EXISTS' && status !== 'FOCUSING') {
            const patched = await reconcileStaleDeviceSessions(candidateDeviceId);
            if (patched.length > 0) {
              try {
                backendSession = await createBackendSession();
                createdBackendId =
                  backendSession?._id || backendSession?.id || null;
              } catch (retryErr) {
                if (!isOfflineFallbackError(retryErr)) {
                  throw new Error(
                    getApiErrorMessage(retryErr, 'Could not start session on server.'),
                    { cause: retryErr }
                  );
                }
              }
            } else {
              throw new Error(
                getApiErrorMessage(apiErr, 'Could not start session on server.'),
                { cause: apiErr }
              );
            }
          } else if (!isOfflineFallbackError(apiErr)) {
            throw new Error(
              getApiErrorMessage(apiErr, 'Could not start session on server.'),
              { cause: apiErr }
            );
          }
        }
      }

      const agentSession = await startFocus(durationMin, allowedApps, {
        sessionId: createdBackendId,
      });

      if (!backendSession) {
        const mockRecord = normalizeSessionRecord({
          _id: agentSession?.id || `mock-sess-${Date.now()}`,
          plannedDurationMinutes: durationMin,
          status: 'active',
          allowList: allowedApps,
          startedAt: agentSession?.startedAt || new Date().toISOString(),
        });
        const currentMock = getMockSessions();
        saveMockSessions([mockRecord, ...currentMock]);
        backendSession = mockRecord;
      }

      const resolvedId =
        backendSession?._id || backendSession?.id || agentSession?.id;
      setActiveBackendSessionMeta({
        sessionId: resolvedId,
        durationMin,
        allowList: allowedApps,
        startedAt:
          backendSession?.startedAt ||
          agentSession?.startedAt ||
          new Date().toISOString(),
        endsAt: agentSession?.endsAt,
      });

      setConfirmOpen(false);
      toast.success(`Focus Mode started for ${durationMin} minutes.`);
      navigate('/focus');
    } catch (err) {
      if (isMongoObjectId(createdBackendId)) {
        await api
          .patch(`/sessions/${createdBackendId}`, { status: 'cancelled' })
          .catch(() => {});
      }
      toast.error(err?.message || 'Unable to start focus session.');
    } finally {
      setStartingSession(false);
    }
  };

  const renderAgentStatusCard = () => {
    if (status === 'FOCUSING') {
      return (
        <section className="rounded-2xl border border-primary/30 bg-deep-indigo p-5 text-white shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal/20 text-teal">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/20 px-2.5 py-0.5 text-xs font-semibold text-teal">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal animate-pulse" />
                  Focusing
                </span>
                <h2 className="mt-2 text-lg font-bold">
                  Desktop Agent is actively enforcing Focus Mode
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Distractions are minimized. Open your live session timer to
                  monitor or end focus.
                </p>
              </div>
            </div>
            <Link
              to="/focus"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
            >
              <span>View Active Session</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      );
    }

    if (status === 'CONNECTED') {
      return (
        <section className="rounded-2xl border border-teal/30 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal/10 text-teal">
                <Wifi className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/25 bg-teal/10 px-2.5 py-0.5 text-xs font-semibold text-teal">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Connected
                  </span>
                  {pairingCode && (
                    <span className="font-mono text-xs text-muted">
                      Pair #{pairingCode}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-base font-bold text-ink sm:text-lg">
                  Desktop Agent paired and ready
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  Choose a duration below to begin a calm, allowlist-enforced
                  focus block.
                </p>
              </div>
            </div>
            <Link
              to="/devices"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-slate-50"
            >
              <Laptop className="h-4 w-4 text-muted" />
              <span>Manage Devices</span>
            </Link>
          </div>
        </section>
      );
    }

    return (
      <section
        role="alert"
        className="rounded-2xl border border-amber/35 bg-amber/10 p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber/20 text-amber">
              <WifiOff className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber/30 bg-white/70 px-2.5 py-0.5 text-xs font-semibold text-amber">
                <AlertTriangle className="h-3.5 w-3.5" />
                Disconnected
              </span>
              <h2 className="mt-2 text-base font-bold text-ink sm:text-lg">
                No device connected — start your agent
              </h2>
              <p className="mt-0.5 text-sm text-ink/80">
                Launch the FocusMode tray agent on your computer and enter your
                6-digit pairing code to enable window management.
              </p>
            </div>
          </div>
          <Link
            to="/devices"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            <span>Pair Device</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Welcome back, {user?.name || 'Focused Member'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Check your desktop agent, pick a focus duration, and review today&apos;s
            progress.
          </p>
        </div>
        {usingFallback && (
          <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
            Preview data · API offline
          </span>
        )}
      </div>

      {/* Prominent Agent Status Card */}
      {renderAgentStatusCard()}

      {/* Start Focus Control + Summary Widgets */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Big Start Focus Control */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Start Focus</h2>
              <p className="mt-1 text-sm text-muted">
                Select how long you want distracting apps to step aside.
              </p>
            </div>
            <Link
              to="/allowlist"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-slate-50"
            >
              <ListChecks className="h-3.5 w-3.5 text-teal" />
              <span>{allowedApps.length} Allowed</span>
            </Link>
          </div>

          {/* Duration Chips */}
          <div className="mt-5">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
              Session Duration
            </p>
            <div className="flex flex-wrap gap-2.5">
              {DURATION_PRESETS.map((mins) => {
                const active = !isCustomMode && selectedPreset === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleSelectPreset(mins)}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-primary bg-primary text-white shadow-xs'
                        : 'border-slate-200 bg-surface text-ink hover:border-primary/40 hover:bg-primary/5'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleSelectCustom}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isCustomMode
                    ? 'border-primary bg-primary text-white shadow-xs'
                    : 'border-slate-200 bg-surface text-ink hover:border-primary/40 hover:bg-primary/5'
                }`}
              >
                Custom
              </button>
            </div>

            {isCustomMode && (
              <div className="mt-3 max-w-xs">
                <label
                  htmlFor="custom-duration-input"
                  className="block text-xs font-medium text-muted"
                >
                  Custom minutes (1–240)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    id="custom-duration-input"
                    type="number"
                    min={1}
                    max={240}
                    value={customMinutes}
                    onChange={(e) => {
                      setCustomMinutes(e.target.value);
                      setDurationError('');
                    }}
                    className="w-28 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm font-semibold text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <span className="text-sm text-muted">minutes</span>
                </div>
              </div>
            )}

            {durationError && (
              <p className="mt-2 text-xs font-medium text-danger">
                {durationError}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              Browser, Focus Agent, System Critical, and {allowedApps.length}{' '}
              custom app(s) stay open.
            </p>
            {status === 'FOCUSING' ? (
              <Link
                to="/focus"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-deep-indigo px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <span>Open Active Focus</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleOpenConfirmModal}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover"
              >
                <Play className="h-4 w-4" />
                <span>Start Focus</span>
              </button>
            )}
          </div>
        </section>

        {/* Summary Widgets Column */}
        <div className="lg:col-span-5 space-y-4">
          {/* Today's Focus Time */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Today&apos;s Focus Time
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal/10 text-teal">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            {loadingData ? (
              <div className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-slate-200" />
            ) : (
              <p className="mt-2 text-3xl font-bold tracking-tight text-ink">
                {formatDurationMinutes(todayFocusMinutes)}
              </p>
            )}
            <p className="mt-1 text-xs text-muted">
              Completed deep-work minutes logged today
            </p>
          </section>

          {/* Next Scheduled Session */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Next Scheduled Session
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CalendarClock className="h-4 w-4" />
              </div>
            </div>
            {loadingData ? (
              <div className="mt-3 space-y-2">
                <div className="h-5 w-44 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
              </div>
            ) : nextScheduledSession ? (
              <div className="mt-2.5">
                <p className="text-base font-bold text-ink">
                  {nextScheduledSession.label || 'Scheduled Focus Block'} ·{' '}
                  {nextScheduledSession.durationMin}m
                </p>
                <p className="mt-1 text-xs text-muted">
                  Starts {formatDateTime(nextScheduledSession.scheduledFor)}
                </p>
              </div>
            ) : (
              <div className="mt-2.5">
                <p className="text-sm font-medium text-ink">
                  No upcoming scheduled sessions
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Start an ad-hoc focus block anytime on the left.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Recent Sessions List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Recent Sessions</h2>
            <p className="mt-0.5 text-xs text-muted">
              Your latest completed and active focus blocks.
            </p>
          </div>
        </div>

        {loadingData ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 w-full animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : recentSessions.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-surface px-4 py-8 text-center">
            <Clock className="mx-auto h-7 w-7 text-muted" />
            <p className="mt-2 text-sm font-semibold text-ink">
              No focus sessions yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Pair your desktop agent and start your first calm focus session
              above.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-4">Started</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5 pr-4">Allowed Apps</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSessions.map((sess) => {
                  const id = sess._id || sess.id;
                  const statusKey = (sess.status || 'COMPLETED').toUpperCase();
                  const badgeStyle =
                    SESSION_BADGE[statusKey] || SESSION_BADGE.COMPLETED;
                  const apps = Array.isArray(sess.allowList)
                    ? sess.allowList
                    : [];

                  return (
                    <tr key={id} className="hover:bg-surface/70">
                      <td className="py-3 pr-4 font-medium text-ink">
                        {formatDateTime(sess.startedAt || sess.createdAt)}
                      </td>
                      <td className="py-3 pr-4 text-ink">
                        {sess.actualDurationMin ?? sess.durationMin ?? 25} min
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted">
                        {apps.length > 0
                          ? apps.slice(0, 3).join(', ') +
                            (apps.length > 3 ? ` +${apps.length - 3}` : '')
                          : 'Essentials only'}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}
                        >
                          {statusKey.charAt(0) + statusKey.slice(1).toLowerCase()}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Explicit Confirmation Modal */}
      <FocusConfirmModal
        open={confirmOpen}
        durationMin={Math.round(Number(effectiveDuration) || 25)}
        allowedApps={allowedApps}
        agentStatus={status}
        submitting={startingSession}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmAndStart}
      />
    </div>
  );
}
