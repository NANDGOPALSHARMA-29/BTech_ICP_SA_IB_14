import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  Laptop,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useAgent } from '../context/AgentContext';
import {
  endTrackedSession,
  syncEndedSessionFromAgent,
} from '../utils/sessionHelpers';
import AgentStatusBadge from './AgentStatusBadge';

export default function SidebarLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [endingFocus, setEndingFocus] = useState(false);
  const { user, logout } = useAuth();
  const { status, activeSession, endFocus } = useAgent();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleAgentFocusEnded = async (event) => {
      try {
        const result = await syncEndedSessionFromAgent(event.detail);
        if (location.pathname !== '/focus') {
          toast.success(
            result.status === 'completed'
              ? 'Focus session complete! Windows restored.'
              : 'Focus session ended from desktop agent.'
          );
        }
      } catch (err) {
        toast.error(err?.message || 'Focus ended locally, but server sync failed.');
      }
    };

    window.addEventListener('agent:focus-ended', handleAgentFocusEnded);
    return () => {
      window.removeEventListener('agent:focus-ended', handleAgentFocusEnded);
    };
  }, [location.pathname]);

  const isAdmin = user?.role === 'ADMIN';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/focus', label: 'Focus Session', icon: Timer },
    { to: '/schedules', label: 'Schedules', icon: CalendarClock },
    { to: '/allowlist', label: 'Allowlist', icon: ListChecks },
    { to: '/devices', label: 'Devices', icon: Laptop },
    { to: '/insights', label: 'Insights', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
    ...(isAdmin
      ? [{ to: '/admin', label: 'Admin Panel', icon: ShieldAlert }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out calmly.');
    navigate('/login');
  };

  const handleEndFocus = async () => {
    setEndingFocus(true);
    try {
      await endTrackedSession({
        endFocus,
        fallbackSessionId: activeSession?.sessionId || activeSession?.id,
        isNaturalComplete: false,
      });
      toast.success('Focus session ended. Windows restored.');
    } catch (err) {
      toast.error(err?.message || 'Could not end focus session.');
    } finally {
      setEndingFocus(false);
    }
  };

  const userInitial = (user?.name || user?.email || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  const sidebarContent = (
    <div className="app-sidebar-inner flex h-full flex-col justify-between bg-white border-r border-slate-200/80">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
          <NavLink
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="app-brand flex items-center gap-2.5 focus:outline-none"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-ink">
                FocusMode
              </span>
              <span className="block text-[11px] font-medium text-muted">
                Calm Deep Work
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Persistent Agent Status Badge */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
            Desktop Agent
          </p>
          <AgentStatusBadge />
        </div>

        {/* Role-aware Navigation */}
        <nav className="app-sidebar-nav px-3 py-4 space-y-1" aria-label="Primary Navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `app-nav-link flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted hover:bg-slate-100/80 hover:text-ink'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* User Footer */}
      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-surface p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
            {userInitial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-ink">
                {user?.name || 'Member'}
              </p>
              {isAdmin && (
                <span className="inline-flex shrink-0 items-center rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  ADMIN
                </span>
              )}
            </div>
            <p className="truncate text-xs text-muted">{user?.email || ''}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-danger/30 hover:bg-danger/5 hover:text-danger"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-shell min-h-svh w-full bg-surface text-ink flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="app-sidebar hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-svh">
        {sidebarContent}
      </aside>

      {/* Mobile Top Bar */}
      <header className="app-mobile-header sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-ink hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="truncate text-base font-bold text-ink">
            FocusMode
          </span>
        </div>
        <AgentStatusBadge compact />
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="app-main flex min-w-0 flex-1 flex-col">
        {/* Active Focus Banner */}
        {status === 'FOCUSING' && (
          <div
            role="region"
            aria-label="Active focus session"
            className="bg-deep-indigo text-white px-4 py-3 sm:px-6 border-b border-primary/30"
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal/20 text-teal">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight">
                    Focus Mode Active
                    {activeSession?.durationMin
                      ? ` · ${activeSession.durationMin} min session`
                      : ''}
                  </p>
                  <p className="truncate text-xs text-slate-300">
                    Distractions paused.{' '}
                    {activeSession?.allowList?.length
                      ? `${activeSession.allowList.length} allowed app(s) active.`
                      : 'Allowlist rules enforced locally.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleEndFocus}
                disabled={endingFocus}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-60"
              >
                <span>{endingFocus ? 'Ending...' : 'End Focus'}</span>
              </button>
            </div>
          </div>
        )}

        <main className="app-main-content flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
