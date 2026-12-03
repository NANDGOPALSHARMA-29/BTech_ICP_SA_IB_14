import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  Save,
  Trash2,
  User,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
  getMockSettings,
  isOfflineFallbackError,
  saveMockDevices,
  saveMockSettings,
} from '../utils/fallbackData';

const DURATION_OPTIONS = [25, 50, 60];

export default function Settings() {
  const { user } = useAuth();

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Preferences state
  const [defaultDurationMin, setDefaultDurationMin] = useState(25);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  // Danger Zone confirmation modal
  const [unpairConfirmOpen, setUnpairConfirmOpen] = useState(false);
  const [unpairingAll, setUnpairingAll] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchSettings() {
      try {
        const res = await api.get('/settings');
        const payload = res.data?.data ?? res.data ?? {};
        if (!active) return;
        setDefaultDurationMin(Number(payload.defaultDurationMin) || 25);
        setNotificationsEnabled(
          typeof payload.notificationsEnabled === 'boolean'
            ? payload.notificationsEnabled
            : true
        );
        setUsingFallback(false);
      } catch (err) {
        if (!active) return;
        if (!isOfflineFallbackError(err)) {
          toast.error(
            err?.response?.data?.message || 'Unable to load preferences.'
          );
        }
        const mock = getMockSettings();
        setDefaultDurationMin(mock.defaultDurationMin);
        setNotificationsEnabled(mock.notificationsEnabled);
        setUsingFallback(true);
      } finally {
        if (active) setLoadingPrefs(false);
      }
    }

    fetchSettings();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      try {
        await api.patch('/users/me', { name: trimmed });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        setUsingFallback(true);
      }

      try {
        const rawUser = localStorage.getItem('user');
        if (rawUser) {
          const parsed = JSON.parse(rawUser);
          localStorage.setItem(
            'user',
            JSON.stringify({ ...parsed, name: trimmed })
          );
        }
      } catch {
        // Ignore storage errors
      }

      toast.success('Profile details updated.');
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Could not update profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!passwords.currentPassword) {
      errs.currentPassword = 'Current password is required.';
    }
    if (!passwords.newPassword) {
      errs.newPassword = 'New password is required.';
    } else if (passwords.newPassword.length < 8) {
      errs.newPassword = 'New password must be at least 8 characters.';
    }
    if (passwords.confirmPassword !== passwords.newPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    setPasswordErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPassword(true);
    try {
      try {
        await api.patch('/auth/password', {
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        setUsingFallback(true);
      }

      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Could not change password.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const persistPreferences = async (nextDuration, nextNotifications, msg) => {
    setSavingPrefs(true);
    const payload = {
      defaultDurationMin: nextDuration,
      notificationsEnabled: nextNotifications,
    };

    try {
      try {
        await api.put('/settings', payload);
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        saveMockSettings(payload);
        setUsingFallback(true);
      }
      toast.success(msg);
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Could not save preferences.'
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDurationSelect = (mins) => {
    setDefaultDurationMin(mins);
    persistPreferences(
      mins,
      notificationsEnabled,
      `Default focus duration set to ${mins}m.`
    );
  };

  const handleNotificationToggle = () => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    persistPreferences(
      defaultDurationMin,
      next,
      next ? 'Focus notifications enabled.' : 'Focus notifications muted.'
    );
  };

  const handleWindowsDownload = () => {
    toast.success(
      'Starting Windows companion agent download (FocusMode-Agent-Setup.exe).'
    );
  };

  const handleConfirmUnpairAll = async () => {
    setUnpairingAll(true);
    try {
      try {
        await api.delete('/devices');
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        saveMockDevices([]);
        setUsingFallback(true);
      }
      setUnpairConfirmOpen(false);
      toast.success('All paired devices have been removed.');
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Could not unpair all devices.'
      );
    } finally {
      setUnpairingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            User Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage your account, focus defaults, companion agent, and connected
            devices.
          </p>
        </div>

        {usingFallback && (
          <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
            Preview data · API offline
          </span>
        )}
      </div>

      {/* Profile & Change Password */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Profile Details</h2>
              <p className="text-xs text-muted">
                Your identity across FocusMode sessions.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-sm font-semibold text-ink"
              >
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={savingProfile}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-sm font-semibold text-ink"
              >
                Email Address
              </label>
              <input
                id="settings-email"
                type="email"
                value={user?.email || 'member@focusmode.app'}
                readOnly
                className="mt-1.5 block w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-muted"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                Role: {user?.role || 'USER'}
              </span>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </section>

        {/* Change Password */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Change Password</h2>
              <p className="text-xs text-muted">
                Use at least 8 characters for a strong passphrase.
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePasswordSubmit}
            noValidate
            className="mt-5 space-y-4"
          >
            <div>
              <label
                htmlFor="current-password"
                className="block text-sm font-semibold text-ink"
              >
                Current Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  value={passwords.currentPassword}
                  onChange={(e) => {
                    setPasswords((p) => ({
                      ...p,
                      currentPassword: e.target.value,
                    }));
                    setPasswordErrors((err) => ({
                      ...err,
                      currentPassword: undefined,
                    }));
                  }}
                  className="block w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-3.5 pr-10 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((s) => !s)}
                  aria-label="Toggle current password visibility"
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                >
                  {showCurrent ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {passwordErrors.currentPassword && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-danger">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{passwordErrors.currentPassword}</span>
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-sm font-semibold text-ink"
                >
                  New Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="new-password"
                    type={showNew ? 'text' : 'password'}
                    value={passwords.newPassword}
                    onChange={(e) => {
                      setPasswords((p) => ({
                        ...p,
                        newPassword: e.target.value,
                      }));
                      setPasswordErrors((err) => ({
                        ...err,
                        newPassword: undefined,
                      }));
                    }}
                    className="block w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-3.5 pr-10 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((s) => !s)}
                    aria-label="Toggle new password visibility"
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                  >
                    {showNew ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {passwordErrors.newPassword && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-danger">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>{passwordErrors.newPassword}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="block text-sm font-semibold text-ink"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  value={passwords.confirmPassword}
                  onChange={(e) => {
                    setPasswords((p) => ({
                      ...p,
                      confirmPassword: e.target.value,
                    }));
                    setPasswordErrors((err) => ({
                      ...err,
                      confirmPassword: undefined,
                    }));
                  }}
                  className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {passwordErrors.confirmPassword && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-danger">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>{passwordErrors.confirmPassword}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Preferences + Download Companion Agent */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Default Duration & Notifications */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-ink">Focus Preferences</h2>
              <p className="text-xs text-muted">
                Customize your default timer and session reminders.
              </p>
            </div>
            {savingPrefs && (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            )}
          </div>

          {loadingPrefs ? (
            <div className="mt-5 space-y-4">
              <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div>
                <p className="text-sm font-semibold text-ink">
                  Default Focus Duration
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {DURATION_OPTIONS.map((mins) => {
                    const active = defaultDurationMin === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        disabled={savingPrefs}
                        onClick={() => handleDurationSelect(mins)}
                        className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                          active
                            ? 'border-primary bg-primary text-white'
                            : 'border-slate-200 bg-surface text-ink hover:border-primary/40'
                        }`}
                      >
                        {mins}m
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-surface p-4">
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Session Notifications
                    </p>
                    <p className="text-xs text-muted">
                      Calm desktop chimes when scheduled sessions begin or end.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationsEnabled}
                  aria-label="Toggle focus notifications"
                  disabled={savingPrefs}
                  onClick={handleNotificationToggle}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    notificationsEnabled ? 'bg-teal' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      notificationsEnabled ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Download Companion Agent */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-deep-indigo text-white">
              <Laptop className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">
                Download Companion Agent
              </h2>
              <p className="text-xs text-muted">
                Local-only window manager over ws://127.0.0.1:4545.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">
                  FocusMode Agent for Windows
                </p>
                <p className="text-xs text-muted">
                  Windows 10 / 11 (x64) · Signed tray installer
                </p>
              </div>
              <button
                type="button"
                onClick={handleWindowsDownload}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <Download className="h-4 w-4" />
                <span>Download Windows</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">macOS Companion</p>
                <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                  Apple Silicon & Intel
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Universal <code className="rounded bg-white px-1 py-0.5">.dmg</code>{' '}
                supporting macOS 13+ with Accessibility permission prompt for
                reversible window hiding.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Danger Zone */}
      <section className="rounded-2xl border border-danger/30 bg-danger/5 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger/15 text-danger">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-danger">Danger Zone</h2>
              <p className="mt-0.5 text-sm text-ink/80">
                Revoke trust for every paired desktop agent across your account.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setUnpairConfirmOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            <Trash2 className="h-4 w-4" />
            <span>Unpair All Devices</span>
          </button>
        </div>
      </section>

      {/* Danger Zone Confirmation Modal */}
      {unpairConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unpair-all-title"
        >
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-xs"
            onClick={
              unpairingAll ? undefined : () => setUnpairConfirmOpen(false)
            }
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger/10 text-danger">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="unpair-all-title"
                    className="text-lg font-bold text-ink"
                  >
                    Unpair all devices?
                  </h3>
                  <p className="text-xs text-muted">
                    This action removes every linked computer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUnpairConfirmOpen(false)}
                disabled={unpairingAll}
                className="rounded-lg p-1 text-muted hover:bg-slate-100"
                aria-label="Close confirmation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted">
              You will need to re-enter a 6-digit pairing code on the Devices
              page before starting Focus Mode on any machine.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setUnpairConfirmOpen(false)}
                disabled={unpairingAll}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUnpairAll}
                disabled={unpairingAll}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {unpairingAll && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Yes, Unpair All</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
