import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import {
  DEFAULT_ADMIN_PRESETS,
  getMockAllowlist,
  isOfflineFallbackError,
  PROTECTED_APPS,
  saveMockAllowlist,
} from '../utils/fallbackData';

const PROTECTED_NAMES = new Set(
  PROTECTED_APPS.map((item) => item.name.toLowerCase())
);

export default function Allowlist() {
  const [apps, setApps] = useState([]);
  const [presets, setPresets] = useState(DEFAULT_ADMIN_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState('');

  const [newApp, setNewApp] = useState('');
  const [inputError, setInputError] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchAllowlist() {
      try {
        const res = await api.get('/allowlist');
        const payload = res.data?.data ?? res.data ?? {};
        const resolvedApps = payload.apps ?? payload.allowlist ?? [];
        const resolvedPresets = payload.presets ?? DEFAULT_ADMIN_PRESETS;

        if (!active) return;
        setApps(Array.isArray(resolvedApps) ? resolvedApps : []);
        if (Array.isArray(resolvedPresets) && resolvedPresets.length > 0) {
          setPresets(resolvedPresets);
        }
        setUsingFallback(false);
      } catch (err) {
        if (!active) return;
        if (!isOfflineFallbackError(err)) {
          toast.error(
            err?.response?.data?.message || 'Unable to load allowlist.'
          );
        }
        setApps(getMockAllowlist());
        setPresets(DEFAULT_ADMIN_PRESETS);
        setUsingFallback(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAllowlist();
    return () => {
      active = false;
    };
  }, []);

  const syncAllowlist = async (nextApps, successMessage) => {
    setSaving(true);
    const previous = apps;
    setApps(nextApps);

    try {
      try {
        await api.put('/allowlist', { apps: nextApps });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) {
          throw apiErr;
        }
        saveMockAllowlist(nextApps);
        setUsingFallback(true);
      }
      toast.success(successMessage);
    } catch (err) {
      setApps(previous);
      toast.error(
        err?.response?.data?.message || 'Could not update allowlist.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddApp = async (e) => {
    e.preventDefault();
    const trimmed = newApp.trim();

    if (!trimmed) {
      setInputError('Enter an application name (e.g., VS Code or Notion).');
      return;
    }

    if (PROTECTED_NAMES.has(trimmed.toLowerCase())) {
      setInputError(`${trimmed} is already protected and always allowed.`);
      return;
    }

    const exists = apps.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setInputError(`${trimmed} is already in your allowlist.`);
      return;
    }

    setInputError('');
    setNewApp('');
    await syncAllowlist([...apps, trimmed], `Added "${trimmed}" to allowlist.`);
  };

  const handleRemoveApp = async (appToRemove) => {
    const nextApps = apps.filter((item) => item !== appToRemove);
    await syncAllowlist(nextApps, `Removed "${appToRemove}" from allowlist.`);
  };

  const handleApplyPreset = async () => {
    if (!selectedPresetId) {
      toast.error('Select an Admin Preset first.');
      return;
    }

    const preset = presets.find(
      (p) => (p._id || p.id) === selectedPresetId
    );
    if (!preset) return;

    const presetApps = Array.isArray(preset.apps) ? preset.apps : [];
    const merged = [...apps];
    for (const candidate of presetApps) {
      const alreadyPresent =
        PROTECTED_NAMES.has(candidate.toLowerCase()) ||
        merged.some((item) => item.toLowerCase() === candidate.toLowerCase());
      if (!alreadyPresent) {
        merged.push(candidate);
      }
    }

    await syncAllowlist(
      merged,
      `Applied "${preset.name}" preset to your allowlist.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Allow-list Management
          </h1>
          <p className="mt-1 text-sm text-muted">
            Choose which applications stay visible while Focus Mode is active.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {usingFallback && (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
              Preview data · API offline
            </span>
          )}
          {saving && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Syncing...</span>
            </span>
          )}
        </div>
      </div>

      {/* Protected Apps (Locked) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-deep-indigo text-white">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink sm:text-lg">
                Protected Apps (Locked)
              </h2>
              <p className="text-xs text-muted">
                Essential processes that always stay open to keep FocusMode
                safe and reversible.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-slate-200 bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted">
            Cannot be removed
          </span>
        </div>

        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {PROTECTED_APPS.map((app) => (
            <li
              key={app.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-surface p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <p className="truncate text-sm font-bold text-ink">
                    {app.name}
                  </p>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {app.description}
                </p>
              </div>

              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Protected system apps cannot be removed"
                aria-label={`Remove ${app.name} (disabled)`}
                className="inline-flex h-8 w-8 shrink-0 cursor-not-allowed items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Your Allowed Apps + Admin Presets */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* User Allowed Apps */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-ink">Your Allowed Apps</h2>
              <p className="mt-0.5 text-xs text-muted">
                Add tools you actively need during deep work (e.g., VS Code,
                Notion).
              </p>
            </div>
            <span className="rounded-full border border-teal/25 bg-teal/10 px-2.5 py-1 text-xs font-semibold text-teal">
              {apps.length} allowed
            </span>
          </div>

          <form onSubmit={handleAddApp} noValidate className="mt-4 space-y-2">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={newApp}
                onChange={(e) => {
                  setNewApp(e.target.value);
                  if (inputError) setInputError('');
                }}
                disabled={saving || loading}
                placeholder="Add app name (e.g., VS Code, Notion)"
                aria-label="Custom application name"
                aria-invalid={Boolean(inputError)}
                className={`min-w-0 flex-1 rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 ${
                  inputError
                    ? 'border-danger focus:border-danger focus:ring-danger/20'
                    : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                }`}
              />
              <button
                type="submit"
                disabled={saving || loading}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>Add App</span>
              </button>
            </div>
            {inputError && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-danger">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{inputError}</span>
              </p>
            )}
          </form>

          {loading ? (
            <div className="mt-5 space-y-2.5">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-12 w-full animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : apps.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-surface px-4 py-8 text-center">
              <ListChecks className="mx-auto h-7 w-7 text-muted" />
              <p className="mt-2 text-sm font-semibold text-ink">
                No custom apps added yet
              </p>
              <p className="mt-1 text-xs text-muted">
                Add an app above or apply an Admin Preset to get started.
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-slate-100">
              {apps.map((appName) => (
                <li
                  key={appName}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal" />
                    <span className="truncate text-sm font-medium text-ink">
                      {appName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveApp(appName)}
                    disabled={saving}
                    aria-label={`Remove ${appName}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-danger/30 hover:bg-danger/5 hover:text-danger disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Admin Presets Selector */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Layers className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">Admin Presets</h2>
              <p className="text-xs text-muted">
                Merge curated role bundles into your allowlist.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <label
              htmlFor="admin-preset-select"
              className="block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Choose a Preset
            </label>
            <select
              id="admin-preset-select"
              value={selectedPresetId}
              onChange={(e) => setSelectedPresetId(e.target.value)}
              disabled={saving || loading}
              className="block w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Select a preset bundle...</option>
              {presets.map((preset) => {
                const pid = preset._id || preset.id;
                return (
                  <option key={pid} value={pid}>
                    {preset.name} ({preset.apps?.length || 0} apps)
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={handleApplyPreset}
              disabled={!selectedPresetId || saving || loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>Apply Preset to Allowlist</span>
            </button>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Available Bundles
            </p>
            {presets.map((preset) => {
              const pid = preset._id || preset.id;
              const isSelected = selectedPresetId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setSelectedPresetId(pid)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-slate-200 bg-surface hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {preset.name}
                    </span>
                    <span className="text-[11px] font-medium text-muted">
                      {preset.apps?.length || 0} apps
                    </span>
                  </div>
                  {preset.description && (
                    <p className="mt-0.5 text-xs text-muted">
                      {preset.description}
                    </p>
                  )}
                  <p className="mt-1.5 text-[11px] font-medium text-teal">
                    {(preset.apps || []).join(', ')}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
