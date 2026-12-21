import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Lock, Phone, PowerOff, ReceiptText, ShieldCheck } from 'lucide-react';
import { RESTAURANT_CONFIG } from './config/restaurant';
import { MENU_ITEMS } from './data/menu';
import { AboutSection } from './components/AboutSection';
import { AdminPanel } from './components/AdminPanel';
import { BookingModal } from './components/BookingModal';
import { CustomerOrdersModal } from './components/CustomerOrdersModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { OrderModal } from './components/OrderModal';
import {
  ORDER_STATUS_BADGE_STYLES,
  ORDER_STATUS_LABELS,
  OrderStatusTracker,
} from './components/OrderStatusTracker';
import {
  PlaceholderLinkModal,
  type PlaceholderModalKind,
} from './components/PlaceholderLinkModal';
import { ReviewsSection } from './components/ReviewsSection';
import { SuperAdminPanel } from './components/SuperAdminPanel';
import { VisitContactSection } from './components/VisitContactSection';
import {
  fetchCustomerOrders,
  fetchSiteConfig,
  subscribeCustomerOrders,
  trackPageVisit,
  type OrderRecord,
  type SiteConfigData,
} from './utils/analytics';
import { formatTelHref } from './utils/menu';

function isAdminRoute(pathname: string): boolean {
  return pathname === '/1111' || pathname.startsWith('/1111/');
}

function isSuperAdminRoute(pathname: string): boolean {
  return pathname === '/super-admin' || pathname.startsWith('/super-admin/');
}

function getInitialSiteConfig(): SiteConfigData {
  return {
    settings: {
      name: RESTAURANT_CONFIG.name,
      type: RESTAURANT_CONFIG.type,
      shortLocation: RESTAURANT_CONFIG.shortLocation,
      address: RESTAURANT_CONFIG.address,
      phoneDisplay: RESTAURANT_CONFIG.phoneDisplay,
      priceRange: RESTAURANT_CONFIG.priceRange,
      openingHours: RESTAURANT_CONFIG.openingHours,
      aboutIntroduction: RESTAURANT_CONFIG.aboutIntroduction,
      orderOnlineUrl: RESTAURANT_CONFIG.orderOnlineUrl,
      officialMenuUrl: RESTAURANT_CONFIG.officialMenuUrl,
      verifiedMapUrl: RESTAURANT_CONFIG.verifiedMapUrl,
      googleReviewsUrl: RESTAURANT_CONFIG.googleReviewsUrl,
      websiteEnabled: true,
      maintenanceMessage: null,
      orderingEnabled: true,
      bookingEnabled: true,
      reviewsEnabled: true,
      showPrices: true,
      announcementBanner: null,
    },
    menuItems: MENU_ITEMS.map((item) => ({ ...item, available: true })),
  };
}

export default function App() {
  const [modalKind, setModalKind] = useState<PlaceholderModalKind>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [orderInitialDishId, setOrderInitialDishId] = useState<string | null>(null);
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [superAdminPreAuthed, setSuperAdminPreAuthed] = useState(false);

  const [siteConfig, setSiteConfig] = useState<SiteConfigData>(getInitialSiteConfig);
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersLiveConnected, setOrdersLiveConnected] = useState(false);
  const [orderLookup, setOrderLookup] = useState('');

  const openOrderModal = (dishId: string | null = null) => {
    setOrderInitialDishId(dishId);
    setOrderOpen(true);
  };

  const navigate = (to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
      setPathname(to);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const loadSiteConfig = useCallback(async () => {
    try {
      const next = await fetchSiteConfig();
      setSiteConfig(next);
    } catch {
      // Fall back to default local config
    }
  }, []);

  const loadCustomerOrders = useCallback(async (lookupValue: string) => {
    setOrdersLoading(true);
    try {
      const orders = await fetchCustomerOrders(lookupValue);
      setCustomerOrders(orders);
    } catch {
      // Keep existing orders if transient error
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    void loadSiteConfig();
  }, [loadSiteConfig]);

  useEffect(() => {
    if (!isAdminRoute(pathname) && !isSuperAdminRoute(pathname)) {
      void trackPageVisit(pathname || '/');
      void loadSiteConfig();
    }
  }, [pathname, loadSiteConfig]);

  useEffect(() => {
    if (isAdminRoute(pathname) || isSuperAdminRoute(pathname)) return;
    void loadCustomerOrders(orderLookup);

    const unsubscribe = subscribeCustomerOrders({
      lookup: orderLookup,
      onEvent: (event) => {
        if (event.type === 'connected') {
          setOrdersLiveConnected(true);
          return;
        }
        if (event.type === 'deleted' && event.orderId) {
          setCustomerOrders((prev) => prev.filter((o) => o.id !== event.orderId));
          return;
        }
        if ((event.type === 'created' || event.type === 'updated') && event.order) {
          const incoming = event.order;
          setCustomerOrders((prev) => {
            const exists = prev.some((o) => o.id === incoming.id);
            if (!exists) {
              return [incoming, ...prev];
            }
            return prev.map((o) => (o.id === incoming.id ? incoming : o));
          });
        }
      },
    });

    return () => {
      setOrdersLiveConnected(false);
      unsubscribe();
    };
  }, [pathname, orderLookup, loadCustomerOrders]);

  const activeOrders = useMemo(
    () =>
      customerOrders.filter(
        (order) => order.status === 'pending' || order.status === 'preparing',
      ),
    [customerOrders],
  );

  const latestActiveOrder = activeOrders[0] ?? null;

  if (isSuperAdminRoute(pathname)) {
    return (
      <SuperAdminPanel
        initialAuthenticated={superAdminPreAuthed}
        onConsumeInitialAuth={() => setSuperAdminPreAuthed(false)}
        onBackToSite={() => navigate('/')}
        onSiteConfigUpdated={() => void loadSiteConfig()}
      />
    );
  }

  if (isAdminRoute(pathname)) {
    return (
      <AdminPanel
        onBackToSite={() => navigate('/')}
        onSuperAdminAuthenticated={() => {
          setSuperAdminPreAuthed(true);
          navigate('/super-admin');
        }}
      />
    );
  }

  // Master Website OFF Screen (controlled by Super Admin)
  if (!siteConfig.settings.websiteEnabled) {
    const telHref = formatTelHref(siteConfig.settings.phoneDisplay);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] px-4 py-12 text-[#1c1917]">
        <div className="w-full max-w-lg rounded-3xl border border-[#e4e0d8] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]">
            <PowerOff className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-[#9a4306]">
            {siteConfig.settings.name} · {siteConfig.settings.shortLocation}
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold text-[#1c1917]">
            Website Temporarily Offline
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534e]">
            {siteConfig.settings.maintenanceMessage ??
              'Our online menu and ordering portal is currently paused. Please call us directly for orders or table inquiries.'}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <a
              href={telHref}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#9a4306] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7c3504] transition-colors"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">Call {siteConfig.settings.phoneDisplay}</span>
            </a>
          </div>

          <p className="mt-4 text-xs text-[#57534e]">{siteConfig.settings.address}</p>

          <div className="mt-8 flex items-center justify-center gap-5 border-t border-[#e4e0d8] pt-5 text-xs">
            <a
              href="/1111"
              onClick={(e) => {
                e.preventDefault();
                navigate('/1111');
              }}
              className="inline-flex items-center gap-1.5 font-medium text-[#57534e] hover:text-[#1c1917]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Panel</span>
            </a>
            <a
              href="/super-admin"
              onClick={(e) => {
                e.preventDefault();
                navigate('/super-admin');
              }}
              className="inline-flex items-center gap-1.5 font-medium text-[#9a4306] hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Super Admin</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#1c1917]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#1c1917] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {siteConfig.settings.announcementBanner && (
        <div className="bg-[#9a4306] px-4 py-2 text-center text-xs font-semibold text-white">
          {siteConfig.settings.announcementBanner}
        </div>
      )}

      <Header
        onOpenOrderPlaceholder={() => openOrderModal(null)}
        onOpenBooking={() => setBookingOpen(true)}
        onOpenMyOrders={() => setMyOrdersOpen(true)}
        orderCount={customerOrders.length}
        hasActiveOrder={activeOrders.length > 0}
      />

      <main id="main-content">
        <HeroSection
          settings={siteConfig.settings}
          onOpenOrderPlaceholder={() => openOrderModal(null)}
          onOpenBooking={() => setBookingOpen(true)}
        />
        <MenuSection
          menuItems={siteConfig.menuItems}
          priceRange={siteConfig.settings.priceRange}
          orderingEnabled={siteConfig.settings.orderingEnabled}
          showPrices={siteConfig.settings.showPrices}
          onOpenOrderPlaceholder={(dishId) => openOrderModal(dishId ?? null)}
          onOpenMenuLinkPlaceholder={() => setModalKind('menu-link')}
        />
        <AboutSection settings={siteConfig.settings} />
        <VisitContactSection
          settings={siteConfig.settings}
          onOpenOrderPlaceholder={() => openOrderModal(null)}
          onOpenBooking={() => setBookingOpen(true)}
        />
        {siteConfig.settings.reviewsEnabled && (
          <ReviewsSection onOpenReviewsPlaceholder={() => setModalKind('reviews')} />
        )}
      </main>

      <Footer
        onOpenOrderPlaceholder={() => openOrderModal(null)}
        onOpenBooking={() => setBookingOpen(true)}
        onOpenMyOrders={() => setMyOrdersOpen(true)}
        onOpenAdmin={() => navigate('/1111')}
        onOpenSuperAdmin={() => navigate('/super-admin')}
      />

      {/* Floating Live Order Status Card when an active order is in progress */}
      {latestActiveOrder && !myOrdersOpen && !orderOpen && (
        <aside
          aria-label="Live active order status"
          className="fixed right-4 bottom-4 z-40 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fef3c7] text-[#9a4306]">
                <ReceiptText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-xs font-semibold text-[#1c1917]">
                  {latestActiveOrder.id}
                </p>
                <p className="text-[11px] text-[#57534e]">
                  {latestActiveOrder.totalItems}{' '}
                  {latestActiveOrder.totalItems === 1 ? 'item' : 'items'}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                ORDER_STATUS_BADGE_STYLES[latestActiveOrder.status]
              }`}
            >
              {ORDER_STATUS_LABELS[latestActiveOrder.status]}
            </span>
          </div>

          <OrderStatusTracker status={latestActiveOrder.status} compact />

          <button
            type="button"
            onClick={() => setMyOrdersOpen(true)}
            className="mt-3 inline-flex w-full items-center justify-between rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-xs font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors cursor-pointer"
          >
            <span>View Order History &amp; Live Status</span>
            <ChevronRight className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
          </button>
        </aside>
      )}

      <PlaceholderLinkModal kind={modalKind} onClose={() => setModalKind(null)} />
      <BookingModal
        open={bookingOpen}
        restaurantName={siteConfig.settings.name}
        bookingEnabled={siteConfig.settings.bookingEnabled}
        onClose={() => setBookingOpen(false)}
      />
      <OrderModal
        open={orderOpen}
        initialDishId={orderInitialDishId}
        menuItems={siteConfig.menuItems}
        restaurantName={siteConfig.settings.name}
        orderingEnabled={siteConfig.settings.orderingEnabled}
        liveOrders={customerOrders}
        onOrderCreated={(newOrder) => {
          setCustomerOrders((prev) =>
            prev.some((o) => o.id === newOrder.id) ? prev : [newOrder, ...prev],
          );
        }}
        onViewMyOrders={() => setMyOrdersOpen(true)}
        onClose={() => {
          setOrderOpen(false);
          setOrderInitialDishId(null);
        }}
      />
      <CustomerOrdersModal
        open={myOrdersOpen}
        orders={customerOrders}
        loading={ordersLoading}
        liveConnected={ordersLiveConnected}
        activeLookup={orderLookup}
        onApplyLookup={(nextLookup) => setOrderLookup(nextLookup)}
        onRefresh={() => void loadCustomerOrders(orderLookup)}
        onNewOrder={() => openOrderModal(null)}
        onClose={() => setMyOrdersOpen(false)}
      />
    </div>
  );
}
