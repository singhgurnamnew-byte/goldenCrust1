export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';
export type OrderStatus = 'pending' | 'preparing' | 'completed' | 'cancelled';
export type OrderType = 'pickup' | 'dine-in' | 'delivery';

export interface OrderItemRecord {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice?: number;
}

export interface OrderRecord {
  id: string;
  visitorId?: string;
  customerName: string;
  phone: string;
  orderType: OrderType;
  address: string;
  notes: string;
  items: OrderItemRecord[];
  totalItems: number;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderStreamEvent {
  type: 'connected' | 'created' | 'updated' | 'deleted';
  orderId?: string;
  order?: OrderRecord;
}

export interface BookingRecord {
  id: string;
  name: string;
  phone: string;
  guests: number;
  date: string;
  time: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
}

export interface VisitorRecord {
  id: string;
  visitorId: string;
  path: string;
  userAgent: string;
  referrer: string;
  timestamp: string;
}

export interface DailyStat {
  date: string;
  visits: number;
  uniqueVisitors: number;
  bookings: number;
  orders: number;
}

export interface AdminStats {
  totalVisits: number;
  uniqueVisitors: number;
  todayVisits: number;
  todayUniqueVisitors: number;
  totalBookings: number;
  todayBookings: number;
  bookingCounts: Record<BookingStatus, number>;
  totalOrders: number;
  todayOrders: number;
  orderCounts: Record<OrderStatus, number>;
  totalRevenue: number;
  conversionRate: number;
  dailyBreakdown: DailyStat[];
  bookings: BookingRecord[];
  orders: OrderRecord[];
  recentVisits: VisitorRecord[];
}

export interface PublicAdminAccount {
  id: string;
  name: string;
  username: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface SiteMenuItemConfig {
  id: string;
  name: string;
  price: string | null;
  description: string | null;
  featured: boolean;
  available: boolean;
  illustrativeImageUrl: string | null;
  illustrativeImageAlt: string | null;
}

export interface SiteSettingsConfig {
  name: string;
  type: string;
  shortLocation: string;
  address: string;
  phoneDisplay: string;
  priceRange: string;
  openingHours: string | null;
  aboutIntroduction: string | null;
  orderOnlineUrl: string | null;
  officialMenuUrl: string | null;
  verifiedMapUrl: string | null;
  googleReviewsUrl: string | null;
  websiteEnabled: boolean;
  maintenanceMessage: string | null;
  orderingEnabled: boolean;
  bookingEnabled: boolean;
  reviewsEnabled: boolean;
  showPrices: boolean;
  announcementBanner: string | null;
}

export interface SiteConfigData {
  settings: SiteSettingsConfig;
  menuItems: SiteMenuItemConfig[];
}

export interface SuperAdminDashboardData {
  stats: AdminStats;
  admins: PublicAdminAccount[];
  siteConfig: SiteConfigData;
}

export interface OrderPayload {
  customerName: string;
  phone: string;
  orderType: OrderType;
  address: string;
  notes: string;
  items: OrderItemRecord[];
}

export interface BookingPayload {
  name: string;
  phone: string;
  guests: number;
  date: string;
  time: string;
  notes: string;
}

const VISITOR_STORAGE_KEY = 'gc_visitor_id';
const TRACKED_ORDERS_STORAGE_KEY = 'gc_customer_order_ids';
const trackedSessionPaths = new Set<string>();

export function getTrackedOrderIds(): string[] {
  try {
    const raw = window.localStorage.getItem(TRACKED_ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function addTrackedOrderId(orderId: string): void {
  try {
    const existing = getTrackedOrderIds();
    if (existing.includes(orderId)) return;
    const next = [orderId, ...existing].slice(0, 50);
    window.localStorage.setItem(TRACKED_ORDERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
}

export function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function trackPageVisit(path: string): Promise<void> {
  if (path.startsWith('/admin') || trackedSessionPaths.has(path)) {
    return;
  }
  trackedSessionPaths.add(path);

  try {
    await fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId: getOrCreateVisitorId(),
        path,
        referrer: document.referrer || '',
      }),
    });
  } catch {
    // Non-blocking analytics call
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function submitTableBooking(
  payload: BookingPayload,
): Promise<BookingRecord> {
  const response = await fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ booking: BookingRecord }>(response);
  return data.booking;
}

export async function fetchSiteConfig(): Promise<SiteConfigData> {
  const response = await fetch('/api/site-config');
  return parseJsonOrThrow<SiteConfigData>(response);
}

export async function fetchAdminSession(): Promise<{
  authenticated: boolean;
  adminName: string | null;
}> {
  const response = await fetch('/api/admin/session', { credentials: 'include' });
  return parseJsonOrThrow<{ authenticated: boolean; adminName: string | null }>(
    response,
  );
}

export async function loginAdmin(
  password: string,
  username?: string,
): Promise<{ authenticated: boolean; adminName: string | null }> {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ username, password }),
  });
  return parseJsonOrThrow<{ authenticated: boolean; adminName: string | null }>(
    response,
  );
}

export async function fetchSuperAdminSession(): Promise<boolean> {
  const response = await fetch('/api/super-admin/session', {
    credentials: 'include',
  });
  const data = await parseJsonOrThrow<{ authenticated: boolean }>(response);
  return data.authenticated;
}

export async function loginSuperAdmin(
  id: string,
  password: string,
): Promise<boolean> {
  const response = await fetch('/api/super-admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id, password }),
  });
  const data = await parseJsonOrThrow<{ authenticated: boolean }>(response);
  return data.authenticated;
}

export async function logoutSuperAdmin(): Promise<void> {
  await fetch('/api/super-admin/logout', {
    method: 'POST',
    credentials: 'include',
  });
}

export async function fetchSuperAdminDashboard(): Promise<SuperAdminDashboardData> {
  const response = await fetch('/api/super-admin/dashboard', {
    credentials: 'include',
  });
  return parseJsonOrThrow<SuperAdminDashboardData>(response);
}

export async function createAdminAccount(input: {
  name: string;
  username: string;
  password: string;
}): Promise<PublicAdminAccount> {
  const response = await fetch('/api/super-admin/admins', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ admin: PublicAdminAccount }>(response);
  return data.admin;
}

export async function updateAdminAccount(
  id: string,
  patch: {
    name?: string;
    username?: string;
    password?: string;
    active?: boolean;
  },
): Promise<PublicAdminAccount> {
  const response = await fetch(`/api/super-admin/admins/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(patch),
  });
  const data = await parseJsonOrThrow<{ admin: PublicAdminAccount }>(response);
  return data.admin;
}

export async function deleteAdminAccount(id: string): Promise<void> {
  const response = await fetch(`/api/super-admin/admins/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJsonOrThrow<{ deleted: boolean }>(response);
}

export async function updateSiteSettings(
  patch: Partial<SiteSettingsConfig>,
): Promise<SiteConfigData> {
  const response = await fetch('/api/super-admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(patch),
  });
  const data = await parseJsonOrThrow<{ siteConfig: SiteConfigData }>(response);
  return data.siteConfig;
}

export async function upsertSiteMenuItem(
  item: Partial<SiteMenuItemConfig> & { name: string },
): Promise<SiteConfigData> {
  const response = await fetch('/api/super-admin/menu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(item),
  });
  const data = await parseJsonOrThrow<{ siteConfig: SiteConfigData }>(response);
  return data.siteConfig;
}

export async function deleteSiteMenuItem(id: string): Promise<SiteConfigData> {
  const response = await fetch(`/api/super-admin/menu/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  const data = await parseJsonOrThrow<{ siteConfig: SiteConfigData }>(response);
  return data.siteConfig;
}

export async function clearSiteVisits(): Promise<void> {
  const response = await fetch('/api/super-admin/analytics/clear-visits', {
    method: 'POST',
    credentials: 'include',
  });
  await parseJsonOrThrow<{ cleared: boolean }>(response);
}

export async function clearSiteBookings(): Promise<void> {
  const response = await fetch('/api/super-admin/analytics/clear-bookings', {
    method: 'POST',
    credentials: 'include',
  });
  await parseJsonOrThrow<{ cleared: boolean }>(response);
}

export async function clearSiteOrders(): Promise<void> {
  const response = await fetch('/api/super-admin/analytics/clear-orders', {
    method: 'POST',
    credentials: 'include',
  });
  await parseJsonOrThrow<{ cleared: boolean }>(response);
}

export async function logoutAdmin(): Promise<void> {
  await fetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'include',
  });
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const response = await fetch('/api/admin/stats', { credentials: 'include' });
  return parseJsonOrThrow<AdminStats>(response);
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus,
): Promise<BookingRecord> {
  const response = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ status }),
  });
  const data = await parseJsonOrThrow<{ booking: BookingRecord }>(response);
  return data.booking;
}

export async function submitFoodOrder(payload: OrderPayload): Promise<OrderRecord> {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      visitorId: getOrCreateVisitorId(),
    }),
  });
  const data = await parseJsonOrThrow<{ order: OrderRecord }>(response);
  addTrackedOrderId(data.order.id);
  return data.order;
}

export async function fetchCustomerOrders(lookup?: string): Promise<OrderRecord[]> {
  const params = new URLSearchParams();
  params.set('visitorId', getOrCreateVisitorId());
  const trackedIds = getTrackedOrderIds();
  if (trackedIds.length > 0) {
    params.set('orderIds', trackedIds.join(','));
  }
  if (lookup?.trim()) {
    params.set('lookup', lookup.trim());
  }
  const response = await fetch(`/api/orders?${params.toString()}`);
  const data = await parseJsonOrThrow<{ orders: OrderRecord[] }>(response);
  return data.orders;
}

export function subscribeCustomerOrders(options: {
  lookup?: string;
  onEvent: (event: OrderStreamEvent) => void;
}): () => void {
  if (typeof EventSource === 'undefined') {
    return () => {};
  }
  const params = new URLSearchParams();
  params.set('visitorId', getOrCreateVisitorId());
  const trackedIds = getTrackedOrderIds();
  if (trackedIds.length > 0) {
    params.set('orderIds', trackedIds.join(','));
  }
  if (options.lookup?.trim()) {
    params.set('lookup', options.lookup.trim());
  }
  const source = new EventSource(`/api/orders/stream?${params.toString()}`);
  source.onmessage = (msg) => {
    try {
      const event = JSON.parse(msg.data) as OrderStreamEvent;
      options.onEvent(event);
    } catch {
      // Ignore malformed event
    }
  };
  return () => {
    source.close();
  };
}

export function subscribeAdminOrders(
  onEvent: (event: OrderStreamEvent) => void,
): () => void {
  if (typeof EventSource === 'undefined') {
    return () => {};
  }
  const source = new EventSource('/api/admin/stream', { withCredentials: true });
  source.onmessage = (msg) => {
    try {
      const event = JSON.parse(msg.data) as OrderStreamEvent;
      onEvent(event);
    } catch {
      // Ignore malformed event
    }
  };
  return () => {
    source.close();
  };
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<OrderRecord> {
  const response = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ status }),
  });
  const data = await parseJsonOrThrow<{ order: OrderRecord }>(response);
  return data.order;
}

export async function deleteOrder(id: string): Promise<void> {
  const response = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJsonOrThrow<{ deleted: boolean }>(response);
}

export async function deleteBooking(id: string): Promise<void> {
  const response = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJsonOrThrow<{ deleted: boolean }>(response);
}
