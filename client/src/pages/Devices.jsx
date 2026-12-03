import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Laptop,
  Link2,
  Loader2,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import AgentStatusBadge from '../components/AgentStatusBadge';
import { useAgent } from '../context/AgentContext';
import { useAuth } from '../context/AuthContext';
import { getAgentDownloadUrl } from '../utils/downloads';
import {
  getMockDevices,
  isOfflineFallbackError,
  saveMockDevices,
} from '../utils/fallbackData';
import { getApiErrorMessage } from '../utils/sessionHelpers';

function formatLastSeen(iso) {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getDeviceBadge(deviceStatus) {
  const normalized = String(deviceStatus || 'DISCONNECTED').toUpperCase();
  if (normalized === 'FOCUSING') {
    return {
      label: 'Focusing',
      classes: 'bg-deep-indigo text-white border-primary/40',
      Icon: ShieldCheck,
    };
  }
  if (normalized === 'CONNECTED' || normalized === 'ONLINE') {
    return {
      label: 'Connected',
      classes: 'bg-teal/10 text-teal border-teal/25',
      Icon: Wifi,
    };
  }
  if (normalized === 'PAIRED') {
    return {
      label: 'Paired',
      classes: 'bg-teal/10 text-teal border-teal/25',
      Icon: CheckCircle2,
    };
  }
  if (normalized === 'PENDING') {
    return {
      label: 'Pairing pending',
      classes: 'bg-amber/10 text-amber border-amber/25',
      Icon: Wifi,
    };
  }
  return {
    label: 'Disconnected',
    classes: 'bg-amber/10 text-amber border-amber/25',
    Icon: WifiOff,
  };
}

export default function Devices() {
  const { device: agentDevice, wsConnected, pairDevice, unpairDevice } = useAgent();
  const { user } = useAuth();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [pairing, setPairing] = useState(false);

  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const refreshDevices = useCallback(async () => {
    try {
      const res = await api.get('/devices');
      const list =
        res.data?.data?.devices ??
        res.data?.devices ??
        res.data?.data ??
        res.data ??
        [];
      setDevices(Array.isArray(list) ? list : []);
      setUsingFallback(false);
    } catch (err) {
      if (!isOfflineFallbackError(err)) {
        toast.error(getApiErrorMessage(err, 'Unable to fetch paired devices.'));
      }
      setDevices(getMockDevices());
      setUsingFallback(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchInitialDevices() {
      try {
        const res = await api.get('/devices');
        const list =
          res.data?.data?.devices ??
          res.data?.devices ??
          res.data?.data ??
          res.data ??
          [];
        if (!active) return;
        setDevices(Array.isArray(list) ? list : []);
        setUsingFallback(false);
      } catch (err) {
        if (!active) return;
        if (!isOfflineFallbackError(err)) {
          toast.error(
            getApiErrorMessage(err, 'Unable to fetch paired devices.')
          );
        }
        setDevices(getMockDevices());
        setUsingFallback(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchInitialDevices();
    return () => {
      active = false;
    };
  }, []);

  const handleCodeChange = (event) => {
    const nextCode = event.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(nextCode);
    if (codeError) setCodeError('');
  };

  const handlePairSubmit = async (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setCodeError('Enter the 6-digit code shown in the desktop agent.');
      return;
    }

    setPairing(true);
    let serverDeviceId = null;
    let localAgentPaired = false;

    try {
      const platform = navigator.platform || 'unknown';
      const response = await api.post('/devices/pairing-codes', {
        name: `${platform} FocusMode Agent`.slice(0, 80),
        platform,
      });
      const payload = response.data?.data ?? response.data;
      const pendingDevice = payload?.device;
      const backendPairingCode = payload?.pairingCode;
      serverDeviceId = pendingDevice?._id || pendingDevice?.id;

      if (!serverDeviceId || !backendPairingCode) {
        throw new Error('The server did not return the device pairing details.');
      }

      await pairDevice(code, {
        deviceId: serverDeviceId,
        userId: user?._id || user?.id,
        userName: user?.name,
      });
      localAgentPaired = true;

      await api.post('/devices/pair', { pairingCode: backendPairingCode });
      setCode('');
      await refreshDevices();
      toast.success('Desktop agent paired with your account.');
    } catch (err) {
      if (localAgentPaired) {
        await unpairDevice().catch(() => {});
      }
      if (serverDeviceId) {
        await api.delete(`/devices/${serverDeviceId}`).catch(() => {});
      }
      const msg = getApiErrorMessage(err, 'Could not pair the desktop agent.');
      setCodeError(msg);
      toast.error(msg);
    } finally {
      setPairing(false);
    }
  };

  const handleUnpair = async (device) => {
    const id = device._id || device.id;
    setRemovingId(id);

    try {
      try {
        await api.delete(`/devices/${id}`);
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) {
          throw apiErr;
        }
        const updated = getMockDevices().filter((d) => (d._id || d.id) !== id);
        saveMockDevices(updated);
        setUsingFallback(true);
      }

      if (wsConnected && agentDevice?.deviceId === id) {
        await unpairDevice().catch(() => {});
      }

      setDevices((prev) => prev.filter((d) => (d._id || d.id) !== id));
      toast.success(`Unpaired "${device.name || 'Device'}".`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to unpair device.'));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Devices & Pairing
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pair the desktop agent running on this computer with your account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {usingFallback && (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
              Preview data · API offline
            </span>
          )}
          <AgentStatusBadge />
        </div>
      </div>

      {/* Pair a Device Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Link2 className="h-3.5 w-3.5" />
              <span>Local WebSocket Handshake (127.0.0.1:4545)</span>
            </div>
            <h2 className="mt-3 text-lg font-bold text-ink">Pair a Device</h2>
            <p className="mt-1 text-sm text-muted">
              Enter the 6-digit code shown in the Focus Mode Agent window.
            </p>
          </div>

          <form onSubmit={handlePairSubmit} noValidate className="w-full max-w-md space-y-2">
            <label
              htmlFor="pairing-code-input"
              className="block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              6-Digit Pairing Code
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                id="pairing-code-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={handleCodeChange}
                disabled={pairing}
                placeholder="e.g. 482910"
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? 'pairing-code-error' : undefined}
                className={`min-w-0 flex-1 rounded-xl border bg-surface px-4 py-2.5 font-mono text-base font-semibold tracking-[0.25em] text-ink placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-muted/70 focus:outline-none focus:ring-2 ${
                  codeError
                    ? 'border-danger focus:border-danger focus:ring-danger/20'
                    : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                }`}
              />
            <button
              type="submit"
              disabled={pairing}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
            >
              {pairing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Pairing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Pair Device</span>
                </>
              )}
            </button>
            </div>
            {codeError && (
              <p id="pairing-code-error" className="flex items-center gap-1.5 text-xs font-medium text-danger">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{codeError}</span>
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Download Companion Agent Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">
              Download Windows Companion Agent
            </h2>
            <p className="mt-1 text-xs text-muted">
              Install and launch the tray agent on Windows 10/11, then enter its
              6-digit pairing code above.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={getAgentDownloadUrl('windows-setup')}
              download
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-deep-indigo px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-95"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Installer (.exe)</span>
            </a>
            <a
              href={getAgentDownloadUrl('windows-portable')}
              download
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Portable (.exe)</span>
            </a>
          </div>
        </div>
      </section>

      {/* Paired Devices List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Paired Devices</h2>
            <p className="mt-0.5 text-xs text-muted">
              Manage desktops authorized to enforce your Focus Mode sessions.
            </p>
          </div>
          <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-muted border border-slate-200">
            {devices.length} {devices.length === 1 ? 'device' : 'devices'}
          </span>
        </div>

        {loading ? (
          <div className="mt-5 space-y-3">
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-20 w-full animate-pulse rounded-2xl bg-slate-100"
              />
            ))}
          </div>
        ) : devices.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-surface px-4 py-10 text-center">
            <Laptop className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-2.5 text-sm font-semibold text-ink">
              No paired devices yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Enter the code shown in the desktop agent to connect it to your account.
            </p>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-slate-100">
            {devices.map((device) => {
              const id = device._id || device.id;
              const badge = getDeviceBadge(device.status);
              const BadgeIcon = badge.Icon;
              const isRemoving = removingId === id;

              return (
                <li
                  key={id}
                  className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface border border-slate-200 text-ink">
                      <Laptop className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-ink">
                          {device.name || 'Desktop Agent'}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                        >
                          <BadgeIcon className="h-3 w-3" />
                          <span>{badge.label}</span>
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span>OS: {device.platform || device.os || 'Desktop'}</span>
                        <span>·</span>
                        <span>Last seen: {formatLastSeen(device.lastSeenAt || device.lastSeen)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUnpair(device)}
                    disabled={isRemoving}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-danger/30 hover:bg-danger/5 hover:text-danger disabled:opacity-50"
                  >
                    {isRemoving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Unpairing...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Unpair</span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
