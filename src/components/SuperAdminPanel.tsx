import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogOut,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserCog,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  clearSiteBookings,
  clearSiteOrders,
  clearSiteVisits,
  createAdminAccount,
  deleteAdminAccount,
  deleteBooking,
  deleteOrder,
  deleteSiteMenuItem,
  fetchSuperAdminDashboard,
  loginSuperAdmin,
  logoutSuperAdmin,
  updateAdminAccount,
  updateBookingStatus,
  updateOrderStatus,
  updateSiteSettings,
  upsertSiteMenuItem,
  type BookingStatus,
  type OrderStatus,
  type PublicAdminAccount,
  type SiteMenuItemConfig,
  type SiteSettingsConfig,
  type SuperAdminDashboardData,
} from '../utils/analytics';
import { formatInr } from '../utils/menu';

interface SuperAdminPanelProps {
  initialAuthenticated?: boolean;
  onConsumeInitialAuth?: () => void;
  onBackToSite: () => void;
  onSiteConfigUpdated: () => void;
}

type SuperTab = 'overview' | 'operations' | 'admins' | 'menu' | 'settings';

export function SuperAdminPanel({
  initialAuthenticated = false,
  onConsumeInitialAuth,
  onBackToSite,
  onSiteConfigUpdated,
}: SuperAdminPanelProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<SuperTab>('overview');
  const [dashboard, setDashboard] = useState<SuperAdminDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Admin creation form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>({});

  // Menu editing & creation
  const [editingItems, setEditingItems] = useState<Record<string, SiteMenuItemConfig>>(
    {},
  );
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('');
  const [newDishDesc, setNewDishDesc] = useState('');

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<SiteSettingsConfig | null>(null);
  const [maintenanceDraft, setMaintenanceDraft] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSuperAdminDashboard();
      setDashboard(data);
      setSettingsDraft(data.siteConfig.settings);
      setMaintenanceDraft(data.siteConfig.settings.maintenanceMessage ?? '');
      const itemMap: Record<string, SiteMenuItemConfig> = {};
      for (const item of data.siteConfig.menuItems) {
        itemMap[item.id] = { ...item };
      }
      setEditingItems(itemMap);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load Super Admin data.';
      if (message.toLowerCase().includes('unauthorized')) {
        setAuthenticated(false);
        setDashboard(null);
      } else {
        setFeedback({ type: 'error', text: message });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialAuthenticated) {
      onConsumeInitialAuth?.();
      void loadDashboard();
      return;
    }
    // Always clear previous session on mount so opening /super-admin asks for ID + password
    void logoutSuperAdmin();
  }, [initialAuthenticated, onConsumeInitialAuth, loadDashboard]);

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const ok = await loginSuperAdmin(loginId, password);
      if (ok) {
        setAuthenticated(true);
        setPassword('');
        await loadDashboard();
      }
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Invalid Super Admin ID or password.',
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutSuperAdmin();
    setAuthenticated(false);
    setDashboard(null);
    setPassword('');
  };

  const notifySuccess = (text: string) => {
    setFeedback({ type: 'success', text });
  };

  const notifyError = (err: unknown, fallback: string) => {
    setFeedback({
      type: 'error',
      text: err instanceof Error ? err.message : fallback,
    });
  };

  const handleToggleBooleanSetting = async (
    key:
      | 'websiteEnabled'
      | 'orderingEnabled'
      | 'bookingEnabled'
      | 'reviewsEnabled'
      | 'showPrices',
    value: boolean,
    label: string,
  ) => {
    setFeedback(null);
    try {
      await updateSiteSettings({ [key]: value });
      notifySuccess(`${label} updated.`);
      onSiteConfigUpdated();
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to update website setting.');
    }
  };

  const handleSaveMaintenanceMessage = async () => {
    setFeedback(null);
    try {
      await updateSiteSettings({
        maintenanceMessage: maintenanceDraft.trim() || null,
      });
      notifySuccess('Maintenance message updated.');
      onSiteConfigUpdated();
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to update maintenance message.');
    }
  };

  const handleCreateAdmin = async (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    try {
      await createAdminAccount({
        name: newAdminName,
        username: newAdminUsername,
        password: newAdminPassword,
      });
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminPassword('');
      notifySuccess('New admin account created.');
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to create admin account.');
    }
  };

  const handleToggleAdminActive = async (admin: PublicAdminAccount) => {
    setFeedback(null);
    try {
      await updateAdminAccount(admin.id, { active: !admin.active });
      notifySuccess(
        `${admin.name} ${admin.active ? 'disabled' : 'enabled'} successfully.`,
      );
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not update admin status.');
    }
  };

  const handleResetAdminPassword = async (admin: PublicAdminAccount) => {
    const nextPassword = resetPasswords[admin.id]?.trim() ?? '';
    if (nextPassword.length < 4) {
      setFeedback({
        type: 'error',
        text: 'New password must be at least 4 characters.',
      });
      return;
    }
    setFeedback(null);
    try {
      await updateAdminAccount(admin.id, { password: nextPassword });
      setResetPasswords((prev) => ({ ...prev, [admin.id]: '' }));
      notifySuccess(`Password updated for ${admin.name}.`);
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not update password.');
    }
  };

  const handleDeleteAdmin = async (admin: PublicAdminAccount) => {
    setFeedback(null);
    try {
      await deleteAdminAccount(admin.id);
      notifySuccess(`Admin "${admin.name}" removed.`);
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not delete admin.');
    }
  };

  const handleSaveSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!settingsDraft) return;
    setFeedback(null);
    try {
      await updateSiteSettings(settingsDraft);
      notifySuccess('Website settings saved and published live.');
      onSiteConfigUpdated();
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to save website settings.');
    }
  };

  const handleSaveMenuItem = async (id: string) => {
    const draft = editingItems[id];
    if (!draft) return;
    setFeedback(null);
    try {
      await upsertSiteMenuItem(draft);
      notifySuccess(`Saved "${draft.name}" on the live menu.`);
      onSiteConfigUpdated();
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to update menu item.');
    }
  };

  const handleAddMenuItem = async (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    try {
      await upsertSiteMenuItem({
        name: newDishName,
        price: newDishPrice || null,
        description: newDishDesc || null,
        featured: false,
        available: true,
      });
      setNewDishName('');
      setNewDishPrice('');
      setNewDishDesc('');
      notifySuccess('New dish added to the live website menu.');
      onSiteConfigUpdated();
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to add dish.');
    }
  };

  const handleDeleteMenuItem = async (item: SiteMenuItemConfig) => {
    setFeedback(null);
    try {
      await deleteSiteMenuItem(item.id);
      notifySuccess(`Removed "${item.name}" from menu.`);
      onSiteConfigUpdated();
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Failed to delete menu item.');
    }
  };

  const handleClearData = async (target: 'visits' | 'orders' | 'bookings') => {
    setFeedback(null);
    try {
      if (target === 'visits') await clearSiteVisits();
      if (target === 'orders') await clearSiteOrders();
      if (target === 'bookings') await clearSiteBookings();
      notifySuccess(`Cleared all ${target}.`);
      await loadDashboard();
    } catch (err) {
      notifyError(err, `Failed to clear ${target}.`);
    }
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    setFeedback(null);
    try {
      await updateOrderStatus(id, status);
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not update order.');
    }
  };

  const handleDeleteOrder = async (id: string) => {
    setFeedback(null);
    try {
      await deleteOrder(id);
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not delete order.');
    }
  };

  const handleBookingStatus = async (id: string, status: BookingStatus) => {
    setFeedback(null);
    try {
      await updateBookingStatus(id, status);
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not update booking.');
    }
  };

  const handleDeleteBooking = async (id: string) => {
    setFeedback(null);
    try {
      await deleteBooking(id);
      await loadDashboard();
    } catch (err) {
      notifyError(err, 'Could not delete booking.');
    }
  };

  if (!authenticated) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#181412] via-[#251f1b] to-[#120f0d] px-4 py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-1/4 h-96 w-96 rounded-full bg-[#f59e0b]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/4 h-96 w-96 rounded-full bg-[#9a4306]/25 blur-3xl"
        />

        <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#44403c] bg-white shadow-2xl">
          <div className="border-b border-[#292524] bg-gradient-to-r from-[#1c1917] to-[#2d231b] px-6 py-6 text-white sm:px-8">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f59e0b] to-[#b45309] text-[#1c1917] shadow-lg">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#fbbf24]">
                  Master Website Control
                </p>
                <h1 className="font-display text-2xl font-semibold text-white">
                  Super Admin Panel
                </h1>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-sm leading-relaxed text-[#57534e]">
              Sign in with your Super Admin ID and password to turn the website ON/OFF,
              manage admins, and edit all menus and settings.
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

              <div>
                <label
                  htmlFor="super-admin-id"
                  className="block text-xs font-semibold text-[#1c1917]"
                >
                  Super Admin ID
                </label>
                <input
                  id="super-admin-id"
                  type="text"
                  required
                  autoFocus
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Enter Super Admin ID"
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#9a4306]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="super-admin-password"
                  className="block text-xs font-semibold text-[#1c1917]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="super-admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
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

              <button
                type="submit"
                disabled={loggingIn}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1c1917] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#9a4306] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-[#fbbf24]" aria-hidden="true" />
                <span>{loggingIn ? 'Verifying...' : 'Sign In as Super Admin'}</span>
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
              <a
                href="/1111"
                className="text-xs font-semibold text-[#9a4306] hover:underline"
              >
                Staff Admin (/1111)
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats;
  const admins = dashboard?.admins ?? [];
  const siteSettings = dashboard?.siteConfig.settings;
  const isWebsiteOnline = siteSettings?.websiteEnabled ?? true;

  return (
    <div className="min-h-screen bg-[#f6f3ed] text-[#1c1917]">
      {/* Executive Header */}
      <header className="sticky top-0 z-30 border-b border-[#292524] bg-gradient-to-r from-[#181412] via-[#211b17] to-[#181412] text-white shadow-md">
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
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#f59e0b] to-[#b45309] text-[#1c1917]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-lg font-semibold leading-tight text-white sm:text-xl">
                  Super Admin · Master Control
                </h1>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  isWebsiteOnline
                    ? 'border-[#14532d] bg-[#052e16] text-[#86efac]'
                    : 'border-[#7f1d1d] bg-[#450a0a] text-[#fca5a5]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isWebsiteOnline ? 'animate-pulse bg-[#22c55e]' : 'bg-[#ef4444]'
                  }`}
                />
                {isWebsiteOnline ? 'Website ON' : 'Website OFF'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/1111"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#44403c] bg-[#292524] px-3 py-1.5 text-xs font-semibold text-[#fbbf24] hover:bg-[#44403c] transition-colors"
            >
              <span>Admin Panel (/1111)</span>
            </a>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#44403c] bg-[#292524] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#44403c] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#fbbf24] ${loading ? 'animate-spin' : ''}`}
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

        {/* Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6 lg:px-8">
          {(
            [
              { id: 'overview', label: 'Website Power & Controls', Icon: Power },
              {
                id: 'operations',
                label: `Orders & Bookings (${(stats?.totalOrders ?? 0) + (stats?.totalBookings ?? 0)})`,
                Icon: ShoppingBag,
              },
              { id: 'admins', label: `Admins (${admins.length})`, Icon: UserCog },
              {
                id: 'menu',
                label: `Menu & Rates (${dashboard?.siteConfig.menuItems.length ?? 0})`,
                Icon: UtensilsCrossed,
              },
              { id: 'settings', label: 'Site & Brand', Icon: Globe },
            ] as const
          ).map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  tab === item.id
                    ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-[#1c1917] shadow-sm'
                    : 'text-[#d6d3d1] hover:bg-[#292524] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
              feedback.type === 'success'
                ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
                : 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: WEBSITE POWER & MASTER CONTROLS */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Summary Row */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#57534e]">
                  <span>Total Visitors</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-display mt-3 text-3xl font-semibold tabular-nums">
                  {stats?.totalVisits ?? 0}
                </p>
                <p className="mt-1 text-xs text-[#57534e] tabular-nums">
                  {stats?.uniqueVisitors ?? 0} unique visitors
                </p>
              </div>

              <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#57534e]">
                  <span>Orders &amp; Revenue</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-display mt-3 text-3xl font-semibold tabular-nums">
                  {stats?.totalOrders ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#9a4306] tabular-nums">
                  {formatInr(stats?.totalRevenue ?? 0)} total value
                </p>
              </div>

              <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#57534e]">
                  <span>Table Bookings</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                    <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-display mt-3 text-3xl font-semibold tabular-nums">
                  {stats?.totalBookings ?? 0}
                </p>
                <p className="mt-1 text-xs text-[#57534e] tabular-nums">
                  {stats?.bookingCounts.pending ?? 0} pending ·{' '}
                  {stats?.bookingCounts.confirmed ?? 0} confirmed
                </p>
              </div>

              <div className="rounded-2xl border border-[#e4e0d8] bg-gradient-to-br from-[#1c1917] to-[#292524] p-5 text-white shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#d6d3d1]">
                  <span>Active Admins</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#9a4306] text-[#fef3c7]">
                    <UserCog className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-display mt-3 text-3xl font-semibold text-[#fbbf24] tabular-nums">
                  {admins.filter((a) => a.active).length} / {admins.length}
                </p>
                <p className="mt-1 text-xs text-[#d6d3d1]">
                  Route: <code className="font-mono">/1111</code>
                </p>
              </div>
            </section>

            {/* Giant Master Website ON/OFF Switch */}
            <section
              className={`rounded-2xl border p-6 shadow-xs transition-colors ${
                isWebsiteOnline
                  ? 'border-[#bbf7d0] bg-white'
                  : 'border-[#fecaca] bg-[#fef2f2]'
              }`}
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      isWebsiteOnline
                        ? 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0]'
                        : 'bg-[#fee2e2] text-[#991b1b] border border-[#fecaca]'
                    }`}
                  >
                    <Power className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-2xl font-semibold text-[#1c1917]">
                        Master Website Power
                      </h2>
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                          isWebsiteOnline
                            ? 'bg-[#166534] text-white'
                            : 'bg-[#991b1b] text-white'
                        }`}
                      >
                        {isWebsiteOnline ? 'ONLINE (LIVE)' : 'OFFLINE (CLOSED)'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#57534e]">
                      {isWebsiteOnline
                        ? 'The public website is currently live and accepting orders & bookings. Turn OFF to show a maintenance screen.'
                        : 'The public website is currently turned OFF. Visitors see your offline notice; /1111 and /super-admin stay accessible.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void handleToggleBooleanSetting(
                        'websiteEnabled',
                        !isWebsiteOnline,
                        'Website power status',
                      )
                    }
                    className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer ${
                      isWebsiteOnline
                        ? 'bg-[#991b1b] hover:bg-[#7f1d1d]'
                        : 'bg-[#15803d] hover:bg-[#166534]'
                    }`}
                  >
                    <Power className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isWebsiteOnline ? 'Turn Website OFF' : 'Turn Website ON'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Offline Message Editor */}
              <div className="mt-5 flex flex-col gap-2 border-t border-[#e4e0d8] pt-4 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={maintenanceDraft}
                  onChange={(e) => setMaintenanceDraft(e.target.value)}
                  placeholder="Custom offline message shown when website is OFF (e.g. Closed for kitchen upgrade, call us for orders)..."
                  className="flex-1 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveMaintenanceMessage()}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#1c1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a4306] transition-colors cursor-pointer"
                >
                  Save Offline Notice
                </button>
              </div>
            </section>

            {/* Feature Controls Grid */}
            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                Feature &amp; Display Controls
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Toggle individual website features and visibility instantly.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    key: 'orderingEnabled' as const,
                    title: 'Online Ordering',
                    onLabel: 'Accepting Orders',
                    offLabel: 'Orders Paused',
                    enabled: siteSettings?.orderingEnabled ?? true,
                  },
                  {
                    key: 'bookingEnabled' as const,
                    title: 'Table Bookings',
                    onLabel: 'Accepting Bookings',
                    offLabel: 'Bookings Paused',
                    enabled: siteSettings?.bookingEnabled ?? true,
                  },
                  {
                    key: 'showPrices' as const,
                    title: 'Menu Prices (₹)',
                    onLabel: 'Prices Visible',
                    offLabel: 'Prices Hidden',
                    enabled: siteSettings?.showPrices ?? true,
                  },
                  {
                    key: 'reviewsEnabled' as const,
                    title: 'Reviews Section',
                    onLabel: 'Section Visible',
                    offLabel: 'Section Hidden',
                    enabled: siteSettings?.reviewsEnabled ?? true,
                  },
                ].map((ctrl) => (
                  <div
                    key={ctrl.key}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1c1917]">{ctrl.title}</p>
                      <p className="mt-0.5 text-xs text-[#57534e]">
                        {ctrl.enabled ? ctrl.onLabel : ctrl.offLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleBooleanSetting(
                          ctrl.key,
                          !ctrl.enabled,
                          ctrl.title,
                        )
                      }
                      className={`w-full rounded-lg px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer ${
                        ctrl.enabled
                          ? 'bg-[#166534] hover:bg-[#14532d]'
                          : 'bg-[#991b1b] hover:bg-[#7f1d1d]'
                      }`}
                    >
                      {ctrl.enabled ? 'ON — Click to Turn OFF' : 'OFF — Click to Turn ON'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Data Cleanup Controls */}
            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                Database &amp; Reset Controls
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Clear test records or reset counters anytime.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void handleClearData('visits')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-xs font-semibold text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Clear Visitor Logs ({stats?.totalVisits ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearData('orders')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-xs font-semibold text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Clear All Orders ({stats?.totalOrders ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearData('bookings')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-xs font-semibold text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Clear All Bookings ({stats?.totalBookings ?? 0})</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: ORDERS & BOOKINGS DIRECT CONTROL */}
        {tab === 'operations' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                All Customer Orders ({stats?.orders.length ?? 0})
              </h2>
              {(stats?.orders.length ?? 0) === 0 ? (
                <p className="mt-4 text-sm text-[#57534e]">No orders recorded yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {stats?.orders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#9a4306]">
                            {order.id}
                          </span>
                          <span className="font-semibold text-[#1c1917]">
                            {order.customerName}
                          </span>
                          <span className="text-xs text-[#57534e] tabular-nums">
                            {order.phone}
                          </span>
                          <span className="rounded-full border border-[#e4e0d8] bg-white px-2 py-0.5 text-[11px] font-semibold capitalize">
                            {order.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#57534e]">
                          {order.items
                            .map((i) => `${i.quantity}× ${i.name}`)
                            .join(', ')}{' '}
                          {order.totalAmount > 0
                            ? `· ${formatInr(order.totalAmount)}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => void handleOrderStatus(order.id, 'preparing')}
                            className="rounded-lg bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-1.5 text-xs font-semibold text-[#1e40af] cursor-pointer"
                          >
                            Prepare
                          </button>
                        )}
                        {(order.status === 'pending' ||
                          order.status === 'preparing') && (
                          <button
                            type="button"
                            onClick={() => void handleOrderStatus(order.id, 'completed')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] px-2.5 py-1.5 text-xs font-semibold text-[#166534] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Complete</span>
                          </button>
                        )}
                        {order.status !== 'cancelled' &&
                          order.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleOrderStatus(order.id, 'cancelled')
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#57534e] cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteOrder(order.id)}
                          aria-label={`Delete order ${order.id}`}
                          className="rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#991b1b] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                All Table Bookings ({stats?.bookings.length ?? 0})
              </h2>
              {(stats?.bookings.length ?? 0) === 0 ? (
                <p className="mt-4 text-sm text-[#57534e]">No bookings recorded yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {stats?.bookings.map((booking) => (
                    <div
                      key={booking.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#9a4306]">
                            {booking.id}
                          </span>
                          <span className="font-semibold text-[#1c1917]">
                            {booking.name}
                          </span>
                          <span className="text-xs text-[#57534e] tabular-nums">
                            {booking.phone}
                          </span>
                          <span className="rounded-full border border-[#e4e0d8] bg-white px-2 py-0.5 text-[11px] font-semibold capitalize">
                            {booking.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#57534e] tabular-nums">
                          {booking.date} at {booking.time} · {booking.guests} guests
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {booking.status !== 'confirmed' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleBookingStatus(booking.id, 'confirmed')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1.5 text-xs font-semibold text-[#166534] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Confirm</span>
                          </button>
                        )}
                        {booking.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleBookingStatus(booking.id, 'cancelled')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#57534e] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteBooking(booking.id)}
                          aria-label={`Delete booking ${booking.id}`}
                          className="rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#991b1b] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: ADMIN ACCOUNTS MANAGEMENT */}
        {tab === 'admins' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                Create New Admin (/1111)
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Add staff admins who can sign in at{' '}
                <code className="font-mono">/1111</code> to manage orders, bookings, and
                visitor stats.
              </p>

              <form
                onSubmit={handleCreateAdmin}
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Admin Name (e.g. Manager)"
                  className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  placeholder="Username (e.g. manager1)"
                  className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Password (min 4 chars)"
                  className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9a4306] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7c3504] cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Admin</span>
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                All Admin Accounts ({admins.length})
              </h2>

              <div className="mt-4 space-y-3">
                {admins.map((admin) => (
                  <div
                    key={admin.id}
                    className="flex flex-col gap-4 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#1c1917]">
                          {admin.name}
                        </span>
                        <span className="rounded border border-[#e4e0d8] bg-white px-2 py-0.5 font-mono text-xs text-[#57534e]">
                          @{admin.username}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            admin.active
                              ? 'border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
                              : 'border border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
                          }`}
                        >
                          {admin.active ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#57534e]">
                        ID: <span className="font-mono">{admin.id}</span>
                        {admin.lastLoginAt
                          ? ` · Last login: ${new Date(admin.lastLoginAt).toLocaleString()}`
                          : ' · Never logged in'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="password"
                          value={resetPasswords[admin.id] ?? ''}
                          onChange={(e) =>
                            setResetPasswords((prev) => ({
                              ...prev,
                              [admin.id]: e.target.value,
                            }))
                          }
                          placeholder="New password..."
                          className="w-36 rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs focus:border-[#9a4306] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleResetAdminPassword(admin)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c1917] hover:bg-[#f3f1ec] cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5 text-[#9a4306]" aria-hidden="true" />
                          <span>Set Password</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleToggleAdminActive(admin)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          admin.active
                            ? 'border border-[#fde68a] bg-[#fef3c7] text-[#92400e]'
                            : 'border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
                        }`}
                      >
                        {admin.active ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteAdmin(admin)}
                        aria-label={`Delete admin ${admin.name}`}
                        className="inline-flex items-center justify-center rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#991b1b] hover:bg-[#fef2f2] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: MENU & RATES MANAGEMENT */}
        {tab === 'menu' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">Add New Dish</h2>
              <form
                onSubmit={handleAddMenuItem}
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newDishName}
                  onChange={(e) => setNewDishName(e.target.value)}
                  placeholder="Dish Name"
                  className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={newDishPrice}
                  onChange={(e) => setNewDishPrice(e.target.value)}
                  placeholder="Rate (e.g. ₹199)"
                  className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={newDishDesc}
                  onChange={(e) => setNewDishDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9a4306] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7c3504] cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Dish</span>
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold">
                Live Menu Items &amp; Market Rates
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Changes saved here update the public menu and ordering modal immediately.
              </p>

              <div className="mt-4 space-y-3">
                {(dashboard?.siteConfig.menuItems ?? []).map((item) => {
                  const draft = editingItems[item.id] ?? item;
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 gap-3 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4 lg:grid-cols-12 lg:items-center"
                    >
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold text-[#57534e]">
                          Dish Name
                        </label>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setEditingItems((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, name: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 py-1.5 text-sm font-medium focus:border-[#9a4306] focus:outline-none"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#57534e]">
                          Rate (₹)
                        </label>
                        <input
                          type="text"
                          value={draft.price ?? ''}
                          onChange={(e) =>
                            setEditingItems((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, price: e.target.value || null },
                            }))
                          }
                          placeholder="₹199"
                          className="mt-1 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 py-1.5 text-sm font-semibold tabular-nums focus:border-[#9a4306] focus:outline-none"
                        />
                      </div>

                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold text-[#57534e]">
                          Description
                        </label>
                        <input
                          type="text"
                          value={draft.description ?? ''}
                          onChange={(e) =>
                            setEditingItems((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...draft,
                                description: e.target.value || null,
                              },
                            }))
                          }
                          placeholder="Optional description"
                          className="mt-1 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 py-1.5 text-xs focus:border-[#9a4306] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.available}
                            onChange={(e) =>
                              setEditingItems((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, available: e.target.checked },
                              }))
                            }
                          />
                          <span>Available</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.featured}
                            onChange={(e) =>
                              setEditingItems((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, featured: e.target.checked },
                              }))
                            }
                          />
                          <span>Featured</span>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-2 lg:col-span-2">
                        <button
                          type="button"
                          onClick={() => void handleSaveMenuItem(item.id)}
                          className="rounded-lg bg-[#1c1917] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9a4306] cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMenuItem(item)}
                          aria-label={`Delete ${item.name}`}
                          className="rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#991b1b] hover:bg-[#fef2f2] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: WEBSITE SETTINGS */}
        {tab === 'settings' && settingsDraft && (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xs space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-semibold">
                Website Content &amp; Contact Settings
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Control restaurant info, announcement banner, opening hours, and contact
                details across the whole website.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#1c1917]">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsDraft.name}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, name: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1c1917]">
                  Phone Number
                </label>
                <input
                  type="text"
                  required
                  value={settingsDraft.phoneDisplay}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, phoneDisplay: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1c1917]">
                  Short Location
                </label>
                <input
                  type="text"
                  required
                  value={settingsDraft.shortLocation}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, shortLocation: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1c1917]">
                  Listed Price Range
                </label>
                <input
                  type="text"
                  required
                  value={settingsDraft.priceRange}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, priceRange: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1c1917]">
                Full Address
              </label>
              <input
                type="text"
                required
                value={settingsDraft.address}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, address: e.target.value })
                }
                className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#1c1917]">
                  Opening Hours
                </label>
                <input
                  type="text"
                  value={settingsDraft.openingHours ?? ''}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      openingHours: e.target.value || null,
                    })
                  }
                  placeholder="e.g. Daily: 11:00 AM – 11:00 PM"
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1c1917]">
                  Top Announcement Banner (optional)
                </label>
                <input
                  type="text"
                  value={settingsDraft.announcementBanner ?? ''}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      announcementBanner: e.target.value || null,
                    })
                  }
                  placeholder="e.g. Fresh Wood-Fired Pizzas & Shakes Open Daily!"
                  className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1c1917]">
                About Introduction (optional)
              </label>
              <textarea
                rows={3}
                value={settingsDraft.aboutIntroduction ?? ''}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    aboutIntroduction: e.target.value || null,
                  })
                }
                placeholder="Write a warm restaurant introduction..."
                className="mt-1.5 w-full rounded-xl border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm focus:border-[#9a4306] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end border-t border-[#e4e0d8] pt-4">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#9a4306] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#7c3504] cursor-pointer"
              >
                Save Website Settings
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
