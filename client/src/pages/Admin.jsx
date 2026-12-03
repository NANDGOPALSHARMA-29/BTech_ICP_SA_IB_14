import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Clock,
  Layers,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import {
  getMockAdminPresets,
  getMockAdminStats,
  getMockAdminUsers,
  isOfflineFallbackError,
  saveMockAdminPresets,
  saveMockAdminUsers,
} from '../utils/fallbackData';

export default function Admin() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeSessions: 0,
    totalFocusHours: 0,
  });
  const [users, setUsers] = useState([]);
  const [presets, setPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [togglingUserId, setTogglingUserId] = useState(null);

  // New / Edit Preset Form
  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');
  const [presetAppsText, setPresetAppsText] = useState('');
  const [publishingPresets, setPublishingPresets] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchAdminData() {
      let fallbackMode = false;

      const [usersRes, presetsRes, statsRes] = await Promise.allSettled([
        api.get('/admin/users'),
        api.get('/admin/presets'),
        api.get('/admin/stats'),
      ]);

      if (!active) return;

      let resolvedUsers;
      if (usersRes.status === 'fulfilled') {
        const payload = usersRes.value.data;
        const list =
          payload?.data?.users ??
          payload?.users ??
          payload?.data ??
          payload ??
          [];
        resolvedUsers = Array.isArray(list) ? list : [];
      } else {
        if (!isOfflineFallbackError(usersRes.reason)) {
          toast.error(
            usersRes.reason?.response?.data?.message ||
              'Failed to load platform users.'
          );
        }
        fallbackMode = true;
        resolvedUsers = getMockAdminUsers();
      }
      setUsers(resolvedUsers);

      if (presetsRes.status === 'fulfilled') {
        const payload = presetsRes.value.data;
        const list =
          payload?.data?.presets ??
          payload?.presets ??
          payload?.data ??
          payload ??
          [];
        setPresets(Array.isArray(list) ? list : []);
      } else {
        fallbackMode = true;
        setPresets(getMockAdminPresets());
      }

      if (statsRes.status === 'fulfilled') {
        const payload = statsRes.value.data?.data ?? statsRes.value.data ?? {};
        setStats({
          totalUsers: payload.totalUsers ?? resolvedUsers.length,
          activeSessions: payload.activeSessions ?? 0,
          totalFocusHours: payload.totalFocusHours ?? 0,
        });
      } else {
        fallbackMode = true;
        setStats(getMockAdminStats(resolvedUsers));
      }

      setUsingFallback(fallbackMode);
      setLoading(false);
    }

    fetchAdminData();
    return () => {
      active = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleToggleUserStatus = async (targetUser) => {
    const id = targetUser._id || targetUser.id;
    const nextActive = !targetUser.isActive;
    setTogglingUserId(id);

    const optimistic = users.map((u) =>
      (u._id || u.id) === id ? { ...u, isActive: nextActive } : u
    );
    setUsers(optimistic);

    try {
      try {
        await api.patch(`/admin/users/${id}`, { isActive: nextActive });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        saveMockAdminUsers(optimistic);
        setUsingFallback(true);
      }

      toast.success(
        `${targetUser.name || targetUser.email} marked ${
          nextActive ? 'active' : 'inactive'
        }.`
      );
    } catch (err) {
      setUsers(users);
      toast.error(
        err?.response?.data?.message || 'Could not update user status.'
      );
    } finally {
      setTogglingUserId(null);
    }
  };

  const syncPresets = async (nextPresets, successMsg) => {
    setPublishingPresets(true);
    const previous = presets;
    setPresets(nextPresets);

    try {
      try {
        await api.patch('/admin/presets', { presets: nextPresets });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        saveMockAdminPresets(nextPresets);
        setUsingFallback(true);
      }
      toast.success(successMsg);
    } catch (err) {
      setPresets(previous);
      toast.error(
        err?.response?.data?.message || 'Could not publish presets.'
      );
    } finally {
      setPublishingPresets(false);
    }
  };

  const handlePublishPreset = async (e) => {
    e.preventDefault();
    const trimmedName = presetName.trim();
    const parsedApps = presetAppsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!trimmedName) {
      toast.error('Preset name is required (e.g., Developer Mode).');
      return;
    }
    if (parsedApps.length === 0) {
      toast.error('Enter at least one app name separated by commas.');
      return;
    }

    const existingIndex = presets.findIndex(
      (p) => (p.name || '').toLowerCase() === trimmedName.toLowerCase()
    );

    let nextPresets;
    if (existingIndex >= 0) {
      nextPresets = presets.map((p, idx) =>
        idx === existingIndex
          ? {
              ...p,
              name: trimmedName,
              description: presetDesc.trim() || p.description,
              apps: parsedApps,
            }
          : p
      );
    } else {
      nextPresets = [
        {
          id: `preset-${Date.now()}`,
          name: trimmedName,
          description: presetDesc.trim() || 'Admin published allowlist preset',
          apps: parsedApps,
        },
        ...presets,
      ];
    }

    setPresetName('');
    setPresetDesc('');
    setPresetAppsText('');
    await syncPresets(
      nextPresets,
      `Published "${trimmedName}" allow-list preset.`
    );
  };

  const handleDeletePreset = async (preset) => {
    const pid = preset._id || preset.id;
    const nextPresets = presets.filter((p) => (p._id || p.id) !== pid);
    await syncPresets(
      nextPresets,
      `Removed "${preset.name}" from published presets.`
    );
  };

  const statCards = [
    {
      label: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      iconStyle: 'bg-primary/10 text-primary',
    },
    {
      label: 'Active Sessions',
      value: stats.activeSessions,
      icon: Activity,
      iconStyle: 'bg-teal/10 text-teal',
    },
    {
      label: 'Total Focus Hours',
      value: `${stats.totalFocusHours}h`,
      icon: Clock,
      iconStyle: 'bg-primary/10 text-primary',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Administrator Workspace</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
            Admin Panel
          </h1>
          <p className="mt-1 text-sm text-muted">
            Monitor platform focus adoption, manage user access, and publish
            allow-list presets.
          </p>
        </div>

        {usingFallback && (
          <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
            Preview data · API offline
          </span>
        )}
      </div>

      {/* Aggregate Platform Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {loading
          ? [1, 2, 3].map((s) => (
              <div
                key={s}
                className="h-28 animate-pulse rounded-2xl bg-slate-200/70"
              />
            ))
          : statCards.map(({ label, value, icon: Icon, iconStyle }) => (
              <section
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {label}
                  </p>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconStyle}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                </div>
                <p className="mt-3 text-3xl font-bold tracking-tight text-ink">
                  {value}
                </p>
              </section>
            ))}
      </div>

      {/* Users Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">Platform Users</h2>
            <p className="mt-0.5 text-xs text-muted">
              Search accounts and enable or deactivate access.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or role..."
              aria-label="Search platform users"
              className="block w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-5 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-surface px-4 py-8 text-center">
            <Users className="mx-auto h-7 w-7 text-muted" />
            <p className="mt-2 text-sm font-semibold text-ink">
              No matching users found
            </p>
            <p className="mt-1 text-xs text-muted">
              Try clearing or adjusting your search query.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Focus Time</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const id = u._id || u.id;
                  const isToggling = togglingUserId === id;
                  return (
                    <tr key={id} className="hover:bg-surface/60">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-ink">
                          {u.name || 'Member'}
                        </p>
                        <p className="text-xs text-muted">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            u.role === 'ADMIN'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-slate-100 text-muted'
                          }`}
                        >
                          {u.role || 'USER'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium text-ink">
                        {Math.round((Number(u.totalFocusMinutes) || 0) / 60)}h{' '}
                        {(Number(u.totalFocusMinutes) || 0) % 60}m
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.isActive
                              ? 'bg-teal/10 text-teal'
                              : 'bg-danger/10 text-danger'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(u.isActive)}
                          aria-label={`Toggle active status for ${
                            u.name || u.email
                          }`}
                          disabled={isToggling}
                          onClick={() => handleToggleUserStatus(u)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
                            u.isActive ? 'bg-teal' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                              u.isActive ? 'translate-x-5.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Allow-list Presets Manager */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal/10 text-teal">
              <Layers className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">
                Allow-list Presets Manager
              </h2>
              <p className="text-xs text-muted">
                Publish default application bundles (e.g., Developer Mode, Exam
                Prep) for all users.
              </p>
            </div>
          </div>

          {publishingPresets && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Publishing...</span>
            </span>
          )}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Publish Preset Form */}
          <form
            onSubmit={handlePublishPreset}
            className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-200 bg-surface p-4 sm:p-5"
          >
            <h3 className="text-sm font-bold text-ink">
              Publish or Update Preset
            </h3>

            <div>
              <label
                htmlFor="preset-name"
                className="block text-xs font-semibold text-ink"
              >
                Preset Name
              </label>
              <input
                id="preset-name"
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g., Developer Mode"
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label
                htmlFor="preset-desc"
                className="block text-xs font-semibold text-ink"
              >
                Description
              </label>
              <input
                id="preset-desc"
                type="text"
                value={presetDesc}
                onChange={(e) => setPresetDesc(e.target.value)}
                placeholder="Short summary for users"
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label
                htmlFor="preset-apps"
                className="block text-xs font-semibold text-ink"
              >
                Allowed Apps (comma-separated)
              </label>
              <textarea
                id="preset-apps"
                rows={3}
                value={presetAppsText}
                onChange={(e) => setPresetAppsText(e.target.value)}
                placeholder="VS Code, Terminal, Docker Desktop, Postman"
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={publishingPresets}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>Publish Preset</span>
            </button>
          </form>

          {/* Published Presets List */}
          <div className="lg:col-span-7">
            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((s) => (
                  <div
                    key={s}
                    className="h-24 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : presets.length === 0 ? (
              <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-surface p-6 text-center">
                <Sparkles className="h-7 w-7 text-muted" />
                <p className="mt-2 text-sm font-semibold text-ink">
                  No published presets yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Create a preset bundle on the left to make it available across
                  the workspace.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {presets.map((preset) => {
                  const pid = preset._id || preset.id;
                  const presetApps = Array.isArray(preset.apps)
                    ? preset.apps
                    : [];
                  return (
                    <li
                      key={pid}
                      className="rounded-2xl border border-slate-200 bg-surface p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-ink">
                            {preset.name}
                          </h3>
                          {preset.description && (
                            <p className="mt-0.5 text-xs text-muted">
                              {preset.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePreset(preset)}
                          disabled={publishingPresets}
                          aria-label={`Remove ${preset.name}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-danger/30 hover:text-danger disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {presetApps.map((app) => (
                          <span
                            key={app}
                            className="rounded-lg border border-teal/25 bg-teal/10 px-2.5 py-0.5 text-xs font-medium text-teal"
                          >
                            {app}
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
