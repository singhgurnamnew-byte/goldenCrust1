import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import {
  deleteBooking,
  deleteOrder,
  fetchAdminStats,
  loginAdmin,
  loginSuperAdmin,
  logoutAdmin,
  subscribeAdminOrders,
  updateBookingStatus,
  updateOrderStatus,
  type AdminStats,
  type BookingStatus,
  type OrderStatus,
} from '../utils/analytics';
import { formatInr } from '../utils/menu';

interface AdminPanelProps {
  onBackToSite: () => void;
  onSuperAdminAuthenticated: () => void;
}

type LoginMode = 'admin' | 'superadmin';

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  pending: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]',
  confirmed: 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]',
  cancelled: 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]',
};

const ORDER_STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  pending: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]',
  preparing: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]',
  completed: 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]',
  cancelled: 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]',
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function summarizeDevice(userAgent: string): string {
  if (!userAgent) return 'Unknown device';
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(userAgent);
  const device = isMobile ? 'Mobile' : 'Desktop';
  if (userAgent.includes('Edg/')) return `${device} · Edge`;
  if (userAgent.includes('Chrome/')) return `${device} · Chrome`;
  if (userAgent.includes('Firefox/')) return `${device} · Firefox`;
  if (userAgent.includes('Safari/') && !userAgent.includes('Chrome/')) {
    return `${device} · Safari`;
  }
  return device;
}

export function AdminPanel({
  onBackToSite,
  onSuperAdminAuthenticated,
}: AdminPanelProps) {
  // Always require fresh login every time /1111 is opened
  const [authenticated, setAuthenticated] = useState(false);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [loginMode, setLoginMode] = useState<LoginMode>('admin');

  // Admin login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Super Admin login fields (shown on Admin Panel too)
  const [superId, setSuperId] = useState('');
  const [superPassword, setSuperPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  useEffect(() => {
    // Clear any prior cookie on mount so reopening /1111 always asks for password
    void logoutAdmin();
  }, []);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    setStatsError(null);
    try {
      const nextStats = await fetchAdminStats();
      setStats(nextStats);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load analytics.';
      if (message.toLowerCase().includes('unauthorized')) {
        setAuthenticated(false);
        setStats(null);
      } else {
        setStatsError(message);
      }
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const unsubscribe = subscribeAdminOrders((event) => {
      if (event.type !== 'connected') {
        void loadStats();
      }
    });
    const interval = window.setInterval(() => {
      void loadStats();
    }, 15000);
    return () => {
      unsubscribe();
      window.clearInterval(interval);
    };
  }, [authenticated, loadStats]);

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setLoginError(null);
    setLoggingIn(true);

    try {
      if (loginMode === 'superadmin') {
        const ok = await loginSuperAdmin(superId, superPassword);
        if (ok) {
          setSuperPassword('');
          onSuperAdminAuthenticated();
        }
        return;
      }

      const result = await loginAdmin(password, username.trim() || undefined);
      if (result.authenticated) {
        setAuthenticated(true);
        setAdminName(result.adminName);
        setPassword('');
        await loadStats();
      }
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : loginMode === 'superadmin'
            ? 'Invalid Super Admin ID or password.'
            : 'Incorrect admin credentials.',
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setAuthenticated(false);
    setAdminName(null);
    setStats(null);
    setPassword('');
  };

  const handleBookingStatus = async (id: string, status: BookingStatus) => {
    setBusyBookingId(id);
    try {
      await updateBookingStatus(id, status);
      await loadStats();
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Could not update booking.');
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    setBusyBookingId(id);
    try {
      await deleteBooking(id);
      await loadStats();
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Could not delete booking.');
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    setBusyOrderId(id);
    try {
      await updateOrderStatus(id, status);
      await loadStats();
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Could not update order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    setBusyOrderId(id);
    try {
      await deleteOrder(id);
      await loadStats();
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Could not delete order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    if (!stats) return [];
    const q = orderSearchQuery.trim().toLowerCase();
    return (stats.orders ?? []).filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.customerName.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.id.toLowerCase().includes(q) ||
        order.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [stats, orderStatusFilter, orderSearchQuery]);

  const filteredBookings = useMemo(() => {
    if (!stats) return [];
    const q = searchQuery.trim().toLowerCase();
    return stats.bookings.filter((booking) => {
      if (statusFilter !== 'all' && booking.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        booking.name.toLowerCase().includes(q) ||
        booking.phone.toLowerCase().includes(q) ||
        booking.id.toLowerCase().includes(q)
      );
    });
  }, [stats, statusFilter, searchQuery]);

  const maxDailyVisits = useMemo(() => {
    if (!stats) return 1;
    return Math.max(1, ...stats.dailyBreakdown.map((d) => d.visits));
  }, [stats]);

  if (!authenticated) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#faf9f6] via-[#f4efe6] to-[#eadfce] px-4 py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#9a4306]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#d97706]/10 blur-3xl"
        />

        <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#e4e0d8] bg-white/95 shadow-2xl backdrop-blur-md">
          <div className="border-b border-[#e4e0d8] bg-[#1c1917] px-6 py-5 text-white sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#b45309] to-[#7c3504] text-white shadow-md">
                  {loginMode === 'superadmin' ? (
                    <ShieldCheck className="h-5 w-5 text-[#fef3c7]" aria-hidden="true" />
                  ) : (
                    <Lock className="h-5 w-5 text-[#fef3c7]" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#fbbf24]">
                    {RESTAURANT_CONFIG.name}
                  </p>
                  <h1 className="font-display text-2xl font-semibold text-white">
                    {loginMode === 'superadmin' ? 'Super Admin Login' : 'Admin Panel'}
                  </h1>
                </div>
              </div>
              <span className="rounded-full border border-[#44403c] bg-[#292524] px-2.5 py-1 font-mono text-[11px] text-[#d6d3d1]">
                /1111
              </span>
            </div>

            {/* Role Toggle: Admin vs Super Admin */}
            <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#292524] p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('admin');
                  setLoginError(null);
                  setShowPassword(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  loginMode === 'admin'
                    ? 'bg-white text-[#1c1917] shadow-sm'
                    : 'text-[#d6d3d1] hover:text-white'
                }`}
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Login</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('superadmin');
                  setLoginError(null);
                  setShowPassword(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  loginMode === 'superadmin'
                    ? 'bg-[#f59e0b] text-[#1c1917] shadow-sm'
                    : 'text-[#d6d3d1] hover:text-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Super Admin</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-sm leading-relaxed text-[#57534e]">
              {loginMode === 'superadmin'
                ? 'Sign in with your Super Admin ID and password for master website and admin controls.'
                : 'Enter your admin password to manage live customer orders, table bookings, and visitor analytics.'}
            </p>

            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm font-medium text-[#991b1b]"
                >
                  {loginError}
                </div>
              )}

              {loginMode === 'admin' ? (
                <>
                  <div>
                    <label
                      htmlFor="admin-username"
                      className="block text-xs font-semibold text-[#1c1917]"
                    >
                      Admin Username (optional for default admin)
                    </label>
                    <input
                      id="admin-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. admin"
                      className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#9a4306]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-semibold text-[#1c1917]"
                    >
                      Admin Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoFocus
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter admin password"
                        className="w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] py-2.5 pr-11 pl-3.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#9a4306]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#57534e] hover:text-[#1c1917] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="admin-panel-super-id"
                      className="block text-xs font-semibold text-[#1c1917]"
                    >
                      Super Admin ID
                    </label>
                    <input
                      id="admin-panel-super-id"
                      type="text"
                      required
                      autoFocus
                      value={superId}
                      onChange={(e) => setSuperId(e.target.value)}
                      placeholder="Enter Super Admin ID"
                      className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#9a4306]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-panel-super-password"
                      className="block text-xs font-semibold text-[#1c1917]"
                    >
                      Super Admin Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-panel-super-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={superPassword}
                        onChange={(e) => setSuperPassword(e.target.value)}
                        placeholder="Enter Super Admin password"
                        className="w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] py-2.5 pr-11 pl-3.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#9a4306]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#57534e] hover:text-[#1c1917] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-60 transition-all cursor-pointer ${
                  loginMode === 'superadmin'
                    ? 'bg-[#1c1917] hover:bg-[#9a4306]'
                    : 'bg-[#9a4306] hover:bg-[#7c3504]'
                }`}
              >
                {loginMode === 'superadmin' ? (
                  <ShieldCheck className="h-4 w-4 text-[#fbbf24]" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {loggingIn
                    ? 'Verifying...'
                    : loginMode === 'superadmin'
                      ? 'Open Super Admin Panel'
                      : 'Sign In to Admin Panel'}
                </span>
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-[#e4e0d8] pt-4">
              <button
                type="button"
                onClick={onBackToSite}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#57534e] hover:text-[#1c1917] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Website</span>
              </button>
              <span className="text-[11px] font-medium text-[#a8a29e]">
                Password required every visit
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f3ed] text-[#1c1917]">
      {/* Dark Command Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#292524] bg-[#1c1917] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#44403c] bg-[#292524] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#44403c] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Website</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-semibold text-white sm:text-xl">
                  {RESTAURANT_CONFIG.name} · Admin Panel
                </h1>
                {adminName && (
                  <span className="hidden sm:inline-flex rounded-full border border-[#44403c] bg-[#292524] px-2.5 py-0.5 text-[11px] font-medium text-[#fbbf24]">
                    {adminName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#14532d] bg-[#052e16] px-2.5 py-0.5 text-[11px] font-semibold text-[#86efac]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22c55e]" />
                  Live
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/super-admin"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#b45309]/50 bg-[#9a4306]/20 px-3 py-1.5 text-xs font-semibold text-[#fbbf24] hover:bg-[#9a4306]/35 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Super Admin</span>
            </a>
            <button
              type="button"
              onClick={() => void loadStats()}
              disabled={loadingStats}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#44403c] bg-[#292524] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#44403c] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#fbbf24] ${
                  loadingStats ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#9a4306] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#b45309] transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {statsError && (
          <div
            role="alert"
            className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#991b1b]"
          >
            {statsError}
          </div>
        )}

        {/* KPI Cards */}
        <section
          aria-label="Key metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#57534e]">
                Total Visitors
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-semibold text-[#1c1917] tabular-nums">
              {stats?.totalVisits ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#57534e] tabular-nums">
              <span className="font-semibold text-[#9a4306]">
                {stats?.todayVisits ?? 0}
              </span>{' '}
              visits today
            </p>
          </div>

          <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#57534e]">
                Unique Visitors
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-semibold text-[#1c1917] tabular-nums">
              {stats?.uniqueVisitors ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#57534e] tabular-nums">
              <span className="font-semibold text-[#9a4306]">
                {stats?.todayUniqueVisitors ?? 0}
              </span>{' '}
              unique today
            </p>
          </div>

          <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#57534e]">
                Total Orders
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-semibold text-[#1c1917] tabular-nums">
              {stats?.totalOrders ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#57534e] tabular-nums">
              {stats?.orderCounts?.pending ?? 0} pending ·{' '}
              {stats?.orderCounts?.completed ?? 0} completed
            </p>
          </div>

          <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#57534e]">
                Table Bookings
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-semibold text-[#1c1917] tabular-nums">
              {stats?.totalBookings ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#57534e] tabular-nums">
              {stats?.bookingCounts.pending ?? 0} pending ·{' '}
              {stats?.bookingCounts.confirmed ?? 0} confirmed
            </p>
          </div>

          <div className="rounded-2xl border border-[#9a4306]/25 bg-gradient-to-br from-[#1c1917] to-[#292524] p-5 text-white shadow-xs sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#d6d3d1]">
                Order Revenue
              </p>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#9a4306] text-[#fef3c7]">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="font-display mt-3 text-3xl font-semibold text-[#fbbf24] tabular-nums">
              {formatInr(stats?.totalRevenue ?? 0)}
            </p>
            <p className="mt-1 text-xs text-[#d6d3d1] tabular-nums">
              {stats?.conversionRate ?? 0}% visitor conversion
            </p>
          </div>
        </section>

        {/* Customer Orders Management */}
        <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1c1917]">
                Customer Orders ({stats?.totalOrders ?? 0})
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Live food orders submitted by customers — status updates sync immediately.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57534e]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  placeholder="Search dish, name, phone..."
                  className="w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] py-2 pr-3 pl-9 text-xs text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none sm:w-52"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'preparing', 'completed', 'cancelled'] as const).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setOrderStatusFilter(tab)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        orderStatusFilter === tab
                          ? 'bg-[#1c1917] text-white'
                          : 'border border-[#e4e0d8] bg-[#faf9f6] text-[#57534e] hover:bg-[#f3f1ec]'
                      }`}
                    >
                      {tab}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#e4e0d8] bg-[#faf9f6] px-4 py-10 text-center text-sm text-[#57534e]">
              {(stats?.totalOrders ?? 0) === 0
                ? 'No customer orders placed yet. Once a customer places an order, it will appear here in real time.'
                : 'No orders match your current filter.'}
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e4e0d8] text-xs font-semibold text-[#57534e]">
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Ordered Items</th>
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Placed</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {filteredOrders.map((order) => {
                    const isBusy = busyOrderId === order.id;
                    return (
                      <tr key={order.id} className="align-top hover:bg-[#faf9f6]/60">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[#1c1917]">
                            {order.customerName}
                          </div>
                          <a
                            href={`tel:${order.phone}`}
                            className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#9a4306] tabular-nums hover:underline"
                          >
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            <span>{order.phone}</span>
                          </a>
                          <p className="mt-0.5 font-mono text-[11px] text-[#a8a29e]">
                            {order.id}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <ul className="space-y-1 text-xs text-[#1c1917]">
                            {order.items.map((item) => (
                              <li key={item.itemId}>
                                <span className="font-semibold tabular-nums">
                                  {item.quantity} ×
                                </span>{' '}
                                {item.name}
                                {item.unitPrice ? (
                                  <span className="text-[#57534e] tabular-nums">
                                    {' '}
                                    ({formatInr(item.unitPrice * item.quantity)})
                                  </span>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                          {order.totalAmount > 0 && (
                            <p className="mt-1.5 text-xs font-semibold text-[#9a4306] tabular-nums">
                              Total: {formatInr(order.totalAmount)}
                            </p>
                          )}
                          {order.notes && (
                            <p className="mt-1 max-w-xs text-xs text-[#57534e]">
                              Note: {order.notes}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-xs">
                          <span className="inline-flex rounded-md border border-[#e4e0d8] bg-[#faf9f6] px-2 py-0.5 font-semibold capitalize text-[#1c1917]">
                            {order.orderType}
                          </span>
                          {order.address && (
                            <p className="mt-1 max-w-[180px] text-[#57534e]">
                              {order.address}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              ORDER_STATUS_BADGE_STYLES[order.status]
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-[#57534e] tabular-nums">
                          {formatDateTime(order.createdAt)}
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {order.status === 'pending' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleOrderStatus(order.id, 'preparing')
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-1.5 text-xs font-semibold text-[#1e40af] hover:bg-[#dbeafe] disabled:opacity-50 cursor-pointer"
                              >
                                <span>Prepare</span>
                              </button>
                            )}
                            {(order.status === 'pending' ||
                              order.status === 'preparing') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleOrderStatus(order.id, 'completed')
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#dcfce7] disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Complete</span>
                              </button>
                            )}
                            {order.status !== 'cancelled' &&
                              order.status !== 'completed' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleOrderStatus(order.id, 'cancelled')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#57534e] hover:bg-[#f3f1ec] disabled:opacity-50 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Cancel</span>
                                </button>
                              )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteOrder(order.id)}
                              aria-label={`Delete order ${order.id}`}
                              title="Delete order"
                              className="inline-flex items-center justify-center rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Bookings Management */}
        <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1c1917]">
                Table Bookings ({stats?.totalBookings ?? 0})
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Customers who submitted a table reservation request.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57534e]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name or phone..."
                  className="w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] py-2 pr-3 pl-9 text-xs text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none sm:w-52"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'confirmed', 'cancelled'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      statusFilter === tab
                        ? 'bg-[#1c1917] text-white'
                        : 'border border-[#e4e0d8] bg-[#faf9f6] text-[#57534e] hover:bg-[#f3f1ec]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#e4e0d8] bg-[#faf9f6] px-4 py-10 text-center text-sm text-[#57534e]">
              {stats?.totalBookings === 0
                ? 'No table bookings recorded yet.'
                : 'No bookings match your current filter.'}
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e4e0d8] text-xs font-semibold text-[#57534e]">
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Date &amp; Time</th>
                    <th className="py-3 pr-4">Guests</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Submitted</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {filteredBookings.map((booking) => {
                    const isBusy = busyBookingId === booking.id;
                    return (
                      <tr key={booking.id} className="align-top hover:bg-[#faf9f6]/60">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[#1c1917]">
                            {booking.name}
                          </div>
                          <a
                            href={`tel:${booking.phone}`}
                            className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#9a4306] tabular-nums hover:underline"
                          >
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            <span>{booking.phone}</span>
                          </a>
                          {booking.notes && (
                            <p className="mt-1 max-w-xs text-xs text-[#57534e]">
                              Note: {booking.notes}
                            </p>
                          )}
                          <p className="mt-0.5 font-mono text-[11px] text-[#a8a29e]">
                            {booking.id}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4 tabular-nums">
                          <div className="font-medium text-[#1c1917]">
                            {booking.date}
                          </div>
                          <div className="text-xs text-[#57534e]">{booking.time}</div>
                        </td>
                        <td className="py-3.5 pr-4 tabular-nums">
                          {booking.guests}{' '}
                          {booking.guests === 1 ? 'guest' : 'guests'}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              STATUS_BADGE_STYLES[booking.status]
                            }`}
                          >
                            {booking.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-[#57534e] tabular-nums">
                          {formatDateTime(booking.createdAt)}
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {booking.status !== 'confirmed' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleBookingStatus(booking.id, 'confirmed')
                                }
                                title="Confirm booking"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#dcfce7] disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Confirm</span>
                              </button>
                            )}
                            {booking.status !== 'cancelled' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleBookingStatus(booking.id, 'cancelled')
                                }
                                title="Cancel booking"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#57534e] hover:bg-[#f3f1ec] disabled:opacity-50 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Cancel</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteBooking(booking.id)}
                              aria-label={`Delete booking ${booking.id}`}
                              title="Delete booking"
                              className="inline-flex items-center justify-center rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Bottom Grid: 7-Day Chart + Recent Visitors */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="font-display text-xl font-semibold text-[#1c1917]">
              7-Day Traffic &amp; Activity
            </h2>
            <p className="mt-1 text-xs text-[#57534e]">
              Daily visitor count alongside orders &amp; bookings.
            </p>

            <div className="mt-5 space-y-3.5">
              {(stats?.dailyBreakdown ?? []).map((day) => {
                const visitWidth = Math.round((day.visits / maxDailyVisits) * 100);
                return (
                  <div key={day.date} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#1c1917] tabular-nums">
                        {day.date}
                      </span>
                      <span className="text-[#57534e] tabular-nums">
                        <strong className="text-[#1c1917]">{day.visits}</strong> visits ·{' '}
                        <strong className="text-[#9a4306]">{day.orders ?? 0}</strong>{' '}
                        orders · <strong className="text-[#1c1917]">{day.bookings}</strong>{' '}
                        booked
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f3f1ec]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#9a4306] to-[#d97706] transition-all"
                        style={{ width: `${visitWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs lg:col-span-7">
            <h2 className="font-display text-xl font-semibold text-[#1c1917]">
              Recent Visitors ({stats?.recentVisits.length ?? 0})
            </h2>
            <p className="mt-1 text-xs text-[#57534e]">
              Latest recorded visits on the public website.
            </p>

            {(stats?.recentVisits.length ?? 0) === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-[#e4e0d8] bg-[#faf9f6] px-4 py-10 text-center text-sm text-[#57534e]">
                No website visits recorded yet.
              </div>
            ) : (
              <div className="mt-4 max-h-80 overflow-auto">
                <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4e0d8] font-semibold text-[#57534e]">
                      <th className="py-2.5 pr-4">Time</th>
                      <th className="py-2.5 pr-4">Visitor ID</th>
                      <th className="py-2.5 pr-4">Page</th>
                      <th className="py-2.5">Device</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4e0d8]">
                    {(stats?.recentVisits ?? []).map((visit) => (
                      <tr key={visit.id}>
                        <td className="py-2.5 pr-4 text-[#1c1917] tabular-nums">
                          {formatDateTime(visit.timestamp)}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[#57534e]">
                          {visit.visitorId.slice(0, 12)}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[#1c1917]">
                          {visit.path}
                        </td>
                        <td className="py-2.5 text-[#57534e]">
                          {summarizeDevice(visit.userAgent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
