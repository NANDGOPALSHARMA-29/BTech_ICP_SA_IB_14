import { useEffect, useMemo, useState } from 'react';
import { Search, ShieldAlert, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import {
  getMockAdminUsers,
  isOfflineFallbackError,
} from '../utils/fallbackData';

function formatJoinedDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchAdminUsers() {
      try {
        const res = await api.get('/admin/users');
        const payload = res.data?.data ?? res.data ?? {};
        const list = Array.isArray(payload.users) ? payload.users : [];
        if (!active) return;
        setUsers(list);
        setTotalUsers(typeof payload.total === 'number' ? payload.total : list.length);
        setUsingFallback(false);
      } catch (err) {
        if (!active) return;
        if (!isOfflineFallbackError(err)) {
          toast.error(
            err?.response?.data?.error?.message ||
              err?.response?.data?.message ||
              'Failed to load platform users.'
          );
        }
        const fallback = getMockAdminUsers();
        setUsers(fallback);
        setTotalUsers(fallback.length);
        setUsingFallback(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAdminUsers();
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
            View registered accounts and roles across FocusMode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {usingFallback && (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
              Preview data · API offline
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-ink">
            <Users className="h-3.5 w-3.5 text-primary" />
            <span>{totalUsers} users</span>
          </span>
        </div>
      </div>

      {/* Users Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">Platform Users</h2>
            <p className="mt-0.5 text-xs text-muted">
              Registered members and administrators.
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
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const id = u._id || u.id || u.email;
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
                      <td className="py-3 text-right text-xs text-muted">
                        {formatJoinedDate(u.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
