import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { RESTAURANT_CONFIG } from '../src/config/restaurant';
import { MENU_ITEMS } from '../src/data/menu';

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';
export type OrderStatus = 'pending' | 'preparing' | 'completed' | 'cancelled';
export type OrderType = 'pickup' | 'dine-in' | 'delivery';
export type SessionRole = 'admin' | 'superadmin';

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

export interface OrderChangeEvent {
  type: 'created' | 'updated' | 'deleted';
  orderId: string;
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

export interface AdminAccountRecord {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export type PublicAdminAccount = Omit<AdminAccountRecord, 'passwordHash'>;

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

export interface SessionRecord {
  token: string;
  role: SessionRole;
  adminId?: string;
  adminName?: string;
  expiresAt: number;
}

export interface AnalyticsDatabase {
  visits: VisitorRecord[];
  bookings: BookingRecord[];
  orders: OrderRecord[];
  admins: AdminAccountRecord[];
  siteConfig?: SiteConfigData;
  sessions: SessionRecord[];
}

export interface DailyStat {
  date: string;
  visits: number;
  uniqueVisitors: number;
  bookings: number;
  orders: number;
}

export interface AdminStatsResponse {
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

const MAX_STORED_VISITS = 5000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const VISIT_DEDUP_WINDOW_MS = 2000;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function getDefaultSiteConfig(): SiteConfigData {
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
    menuItems: MENU_ITEMS.map((item) => ({
      ...item,
      available: true,
    })),
  };
}

function createDefaultAdmin(defaultPassword: string): AdminAccountRecord {
  return {
    id: 'ADM-MAIN',
    name: 'Main Admin',
    username: 'admin',
    passwordHash: hashPassword(defaultPassword),
    active: true,
    createdAt: new Date().toISOString(),
  };
}

export class AnalyticsStore {
  private readonly filePath: string;
  private readonly defaultAdminPassword: string;
  private readonly emitter = new EventEmitter();

  constructor(
    filePath = path.resolve(process.cwd(), 'data', 'site-analytics.json'),
    defaultAdminPassword = process.env.ADMIN_PASSWORD ?? '12345678',
  ) {
    this.filePath = filePath;
    this.defaultAdminPassword = defaultAdminPassword;
    this.emitter.setMaxListeners(100);
  }

  onOrderChange(listener: (event: OrderChangeEvent) => void): () => void {
    this.emitter.on('order', listener);
    return () => {
      this.emitter.off('order', listener);
    };
  }

  private readDb(): AnalyticsDatabase {
    const defaults = getDefaultSiteConfig();
    if (!fs.existsSync(this.filePath)) {
      const seeded: AnalyticsDatabase = {
        visits: [],
        bookings: [],
        orders: [],
        admins: [createDefaultAdmin(this.defaultAdminPassword)],
        siteConfig: defaults,
        sessions: [],
      };
      this.writeDb(seeded);
      return seeded;
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AnalyticsDatabase>;
      let needsSave = false;

      const admins = Array.isArray(parsed.admins) && parsed.admins.length > 0
        ? parsed.admins
        : (() => {
            needsSave = true;
            return [createDefaultAdmin(this.defaultAdminPassword)];
          })();

      const siteConfig: SiteConfigData = parsed.siteConfig
        ? {
            settings: { ...defaults.settings, ...(parsed.siteConfig.settings ?? {}) },
            menuItems: Array.isArray(parsed.siteConfig.menuItems)
              ? parsed.siteConfig.menuItems.map((item) => ({
                  ...item,
                  available: item.available ?? true,
                }))
              : defaults.menuItems,
          }
        : (() => {
            needsSave = true;
            return defaults;
          })();

      const sessions = Array.isArray(parsed.sessions)
        ? parsed.sessions.map((s) => ({
            ...s,
            role: (s.role ?? 'admin') as SessionRole,
          }))
        : [];

      const db: AnalyticsDatabase = {
        visits: Array.isArray(parsed.visits) ? parsed.visits : [],
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        admins,
        siteConfig,
        sessions,
      };

      if (needsSave) {
        this.writeDb(db);
      }

      return db;
    } catch {
      return {
        visits: [],
        bookings: [],
        orders: [],
        admins: [createDefaultAdmin(this.defaultAdminPassword)],
        siteConfig: defaults,
        sessions: [],
      };
    }
  }

  private writeDb(db: AnalyticsDatabase): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tempPath, this.filePath);
  }

  recordVisit(input: {
    visitorId: string;
    path: string;
    userAgent: string;
    referrer: string;
  }): { recorded: boolean; totalVisits: number; uniqueVisitors: number } {
    const db = this.readDb();
    const now = Date.now();
    const cleanVisitorId = input.visitorId.trim().slice(0, 120) || crypto.randomUUID();
    const cleanPath = input.path.trim().slice(0, 200) || '/';

    const lastSameVisit = [...db.visits]
      .reverse()
      .find((v) => v.visitorId === cleanVisitorId && v.path === cleanPath);

    if (
      lastSameVisit &&
      now - new Date(lastSameVisit.timestamp).getTime() < VISIT_DEDUP_WINDOW_MS
    ) {
      return {
        recorded: false,
        totalVisits: db.visits.length,
        uniqueVisitors: new Set(db.visits.map((v) => v.visitorId)).size,
      };
    }

    const record: VisitorRecord = {
      id: `vis_${crypto.randomBytes(6).toString('hex')}`,
      visitorId: cleanVisitorId,
      path: cleanPath,
      userAgent: input.userAgent.trim().slice(0, 240),
      referrer: input.referrer.trim().slice(0, 240),
      timestamp: new Date(now).toISOString(),
    };

    db.visits.push(record);
    if (db.visits.length > MAX_STORED_VISITS) {
      db.visits = db.visits.slice(db.visits.length - MAX_STORED_VISITS);
    }

    this.writeDb(db);

    return {
      recorded: true,
      totalVisits: db.visits.length,
      uniqueVisitors: new Set(db.visits.map((v) => v.visitorId)).size,
    };
  }

  clearVisits(): void {
    const db = this.readDb();
    db.visits = [];
    this.writeDb(db);
  }

  clearBookings(): void {
    const db = this.readDb();
    db.bookings = [];
    this.writeDb(db);
  }

  clearOrders(): void {
    const db = this.readDb();
    const removedIds = db.orders.map((o) => o.id);
    db.orders = [];
    this.writeDb(db);
    for (const orderId of removedIds) {
      this.emitter.emit('order', {
        type: 'deleted',
        orderId,
      } satisfies OrderChangeEvent);
    }
  }

  createBooking(input: {
    name: string;
    phone: string;
    guests: number;
    date: string;
    time: string;
    notes?: string;
  }): BookingRecord {
    const db = this.readDb();
    const record: BookingRecord = {
      id: `BK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      name: input.name.trim(),
      phone: input.phone.trim(),
      guests: input.guests,
      date: input.date.trim(),
      time: input.time.trim(),
      notes: (input.notes ?? '').trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    db.bookings.unshift(record);
    this.writeDb(db);
    return record;
  }

  updateBookingStatus(id: string, status: BookingStatus): BookingRecord | null {
    const db = this.readDb();
    const target = db.bookings.find((b) => b.id === id);
    if (!target) return null;
    target.status = status;
    this.writeDb(db);
    return target;
  }

  deleteBooking(id: string): boolean {
    const db = this.readDb();
    const nextBookings = db.bookings.filter((b) => b.id !== id);
    if (nextBookings.length === db.bookings.length) return false;
    db.bookings = nextBookings;
    this.writeDb(db);
    return true;
  }

  createOrder(input: {
    visitorId?: string;
    customerName: string;
    phone: string;
    orderType: OrderType;
    address?: string;
    notes?: string;
    items: OrderItemRecord[];
  }): OrderRecord {
    const db = this.readDb();
    const cleanItems = input.items.map((item) => ({
      itemId: item.itemId.trim(),
      name: item.name.trim(),
      quantity: item.quantity,
      unitPrice:
        typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
          ? Math.max(0, Math.round(item.unitPrice))
          : 0,
    }));
    const totalItems = cleanItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = cleanItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    );
    const nowIso = new Date().toISOString();

    const record: OrderRecord = {
      id: `ORD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      visitorId: input.visitorId?.trim().slice(0, 120) || undefined,
      customerName: input.customerName.trim(),
      phone: input.phone.trim(),
      orderType: input.orderType,
      address: (input.address ?? '').trim(),
      notes: (input.notes ?? '').trim(),
      items: cleanItems,
      totalItems,
      totalAmount,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.orders.unshift(record);
    this.writeDb(db);
    this.emitter.emit('order', {
      type: 'created',
      orderId: record.id,
      order: record,
    } satisfies OrderChangeEvent);
    return record;
  }

  getCustomerOrders(filter: {
    visitorId?: string;
    orderIds?: string[];
    lookup?: string;
  }): OrderRecord[] {
    const db = this.readDb();
    const visitorId = filter.visitorId?.trim();
    const orderIdSet = new Set(
      (filter.orderIds ?? []).map((id) => id.trim().toUpperCase()).filter(Boolean),
    );
    const lookup = filter.lookup?.trim() ?? '';
    const lookupUpper = lookup.toUpperCase();
    const lookupDigits = lookup.replace(/\D/g, '');

    if (!visitorId && orderIdSet.size === 0 && !lookup) {
      return [];
    }

    return db.orders
      .filter((order) => {
        if (visitorId && order.visitorId === visitorId) return true;
        if (orderIdSet.has(order.id.toUpperCase())) return true;
        if (lookupUpper && order.id.toUpperCase() === lookupUpper) return true;
        if (lookupDigits.length >= 7) {
          const orderDigits = order.phone.replace(/\D/g, '');
          if (orderDigits === lookupDigits || orderDigits.endsWith(lookupDigits)) {
            return true;
          }
        }
        return false;
      })
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  updateOrderStatus(id: string, status: OrderStatus): OrderRecord | null {
    const db = this.readDb();
    const target = db.orders.find((o) => o.id === id);
    if (!target) return null;
    target.status = status;
    target.updatedAt = new Date().toISOString();
    this.writeDb(db);
    this.emitter.emit('order', {
      type: 'updated',
      orderId: target.id,
      order: target,
    } satisfies OrderChangeEvent);
    return target;
  }

  deleteOrder(id: string): boolean {
    const db = this.readDb();
    const nextOrders = db.orders.filter((o) => o.id !== id);
    if (nextOrders.length === db.orders.length) return false;
    db.orders = nextOrders;
    this.writeDb(db);
    this.emitter.emit('order', {
      type: 'deleted',
      orderId: id,
    } satisfies OrderChangeEvent);
    return true;
  }

  // --- Admin Accounts Management (controlled by Super Admin) ---
  authenticateAdmin(
    password: string,
    username?: string,
  ): PublicAdminAccount | null {
    const db = this.readDb();
    const normalizedUsername = username?.trim().toLowerCase();

    const matched = db.admins.find((admin) => {
      if (!admin.active) return false;
      if (normalizedUsername && admin.username.toLowerCase() !== normalizedUsername) {
        return false;
      }
      return verifyPasswordHash(password, admin.passwordHash);
    });

    if (!matched) return null;

    matched.lastLoginAt = new Date().toISOString();
    this.writeDb(db);
    return toPublicAdmin(matched);
  }

  listAdmins(): PublicAdminAccount[] {
    const db = this.readDb();
    return db.admins.map(toPublicAdmin);
  }

  createAdmin(input: {
    name: string;
    username: string;
    password: string;
  }): PublicAdminAccount {
    const db = this.readDb();
    const cleanUsername = input.username.trim().toLowerCase();
    if (db.admins.some((a) => a.username.toLowerCase() === cleanUsername)) {
      throw new Error('An admin with this username already exists.');
    }

    const record: AdminAccountRecord = {
      id: `ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      name: input.name.trim(),
      username: cleanUsername,
      passwordHash: hashPassword(input.password),
      active: true,
      createdAt: new Date().toISOString(),
    };

    db.admins.push(record);
    this.writeDb(db);
    return toPublicAdmin(record);
  }

  updateAdmin(
    id: string,
    patch: {
      name?: string;
      username?: string;
      password?: string;
      active?: boolean;
    },
  ): PublicAdminAccount | null {
    const db = this.readDb();
    const target = db.admins.find((a) => a.id === id);
    if (!target) return null;

    if (typeof patch.username === 'string') {
      const cleanUsername = patch.username.trim().toLowerCase();
      const conflict = db.admins.some(
        (a) => a.id !== id && a.username.toLowerCase() === cleanUsername,
      );
      if (conflict) {
        throw new Error('Another admin already uses this username.');
      }
      target.username = cleanUsername;
    }

    if (typeof patch.name === 'string' && patch.name.trim()) {
      target.name = patch.name.trim();
    }

    if (typeof patch.password === 'string' && patch.password.length > 0) {
      target.passwordHash = hashPassword(patch.password);
      db.sessions = db.sessions.filter((s) => s.adminId !== id);
    }

    if (typeof patch.active === 'boolean') {
      target.active = patch.active;
      if (!patch.active) {
        db.sessions = db.sessions.filter((s) => s.adminId !== id);
      }
    }

    this.writeDb(db);
    return toPublicAdmin(target);
  }

  deleteAdmin(id: string): boolean {
    const db = this.readDb();
    const nextAdmins = db.admins.filter((a) => a.id !== id);
    if (nextAdmins.length === db.admins.length) return false;
    db.admins = nextAdmins;
    db.sessions = db.sessions.filter((s) => s.adminId !== id);
    this.writeDb(db);
    return true;
  }

  // --- Website Config (controlled by Super Admin) ---
  getSiteConfig(): SiteConfigData {
    const db = this.readDb();
    return db.siteConfig ?? getDefaultSiteConfig();
  }

  updateSiteSettings(patch: Partial<SiteSettingsConfig>): SiteConfigData {
    const db = this.readDb();
    const current = db.siteConfig ?? getDefaultSiteConfig();
    db.siteConfig = {
      ...current,
      settings: {
        ...current.settings,
        ...patch,
      },
    };
    this.writeDb(db);
    return db.siteConfig;
  }

  upsertMenuItem(item: SiteMenuItemConfig): SiteConfigData {
    const db = this.readDb();
    const current = db.siteConfig ?? getDefaultSiteConfig();
    const index = current.menuItems.findIndex((m) => m.id === item.id);
    const nextItems = [...current.menuItems];
    if (index >= 0) {
      nextItems[index] = item;
    } else {
      nextItems.push(item);
    }
    db.siteConfig = {
      ...current,
      menuItems: nextItems,
    };
    this.writeDb(db);
    return db.siteConfig;
  }

  deleteMenuItem(id: string): SiteConfigData | null {
    const db = this.readDb();
    const current = db.siteConfig ?? getDefaultSiteConfig();
    const nextItems = current.menuItems.filter((m) => m.id !== id);
    if (nextItems.length === current.menuItems.length) return null;
    db.siteConfig = {
      ...current,
      menuItems: nextItems,
    };
    this.writeDb(db);
    return db.siteConfig;
  }

  // --- Sessions ---
  createSession(
    role: SessionRole,
    meta?: { adminId?: string; adminName?: string },
  ): string {
    const db = this.readDb();
    const now = Date.now();
    const token = crypto.randomBytes(32).toString('hex');
    db.sessions = db.sessions.filter((s) => s.expiresAt > now);
    db.sessions.push({
      token,
      role,
      adminId: meta?.adminId,
      adminName: meta?.adminName,
      expiresAt: now + SESSION_TTL_MS,
    });
    this.writeDb(db);
    return token;
  }

  getValidSession(
    token: string | undefined,
    expectedRole: SessionRole,
  ): SessionRecord | null {
    if (!token) return null;
    const db = this.readDb();
    const now = Date.now();
    const activeSessions = db.sessions.filter((s) => s.expiresAt > now);
    if (activeSessions.length !== db.sessions.length) {
      db.sessions = activeSessions;
      this.writeDb(db);
    }

    const session = activeSessions.find(
      (s) => s.token === token && s.role === expectedRole,
    );
    if (!session) return null;

    if (expectedRole === 'admin' && session.adminId) {
      const admin = db.admins.find((a) => a.id === session.adminId);
      if (!admin || !admin.active) {
        return null;
      }
    }

    return session;
  }

  isValidSession(
    token: string | undefined,
    expectedRole: SessionRole = 'admin',
  ): boolean {
    return this.getValidSession(token, expectedRole) !== null;
  }

  revokeSession(token: string | undefined): void {
    if (!token) return;
    const db = this.readDb();
    db.sessions = db.sessions.filter((s) => s.token !== token);
    this.writeDb(db);
  }

  getStats(nowDate = new Date()): AdminStatsResponse {
    const db = this.readDb();
    const todayKey = toLocalDateKey(nowDate);

    const uniqueVisitorIds = new Set<string>();
    const todayUniqueIds = new Set<string>();
    let todayVisits = 0;

    for (const visit of db.visits) {
      uniqueVisitorIds.add(visit.visitorId);
      if (toLocalDateKey(new Date(visit.timestamp)) === todayKey) {
        todayVisits += 1;
        todayUniqueIds.add(visit.visitorId);
      }
    }

    const bookingCounts: Record<BookingStatus, number> = {
      pending: 0,
      confirmed: 0,
      cancelled: 0,
    };
    let todayBookings = 0;

    for (const booking of db.bookings) {
      bookingCounts[booking.status] += 1;
      if (toLocalDateKey(new Date(booking.createdAt)) === todayKey) {
        todayBookings += 1;
      }
    }

    const orderCounts: Record<OrderStatus, number> = {
      pending: 0,
      preparing: 0,
      completed: 0,
      cancelled: 0,
    };
    let todayOrders = 0;
    let totalRevenue = 0;

    for (const order of db.orders) {
      orderCounts[order.status] += 1;
      if (order.status !== 'cancelled') {
        totalRevenue += order.totalAmount ?? 0;
      }
      if (toLocalDateKey(new Date(order.createdAt)) === todayKey) {
        todayOrders += 1;
      }
    }

    const totalVisits = db.visits.length;
    const uniqueVisitors = uniqueVisitorIds.size;
    const totalBookings = db.bookings.length;
    const totalOrders = db.orders.length;
    const conversionRate =
      uniqueVisitors > 0
        ? Number((((totalBookings + totalOrders) / uniqueVisitors) * 100).toFixed(1))
        : 0;

    const dailyBreakdown = buildDailyBreakdown(
      db.visits,
      db.bookings,
      db.orders,
      nowDate,
      7,
    );
    const bookings = [...db.bookings].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const orders = [...db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const recentVisits = [...db.visits]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);

    return {
      totalVisits,
      uniqueVisitors,
      todayVisits,
      todayUniqueVisitors: todayUniqueIds.size,
      totalBookings,
      todayBookings,
      bookingCounts,
      totalOrders,
      todayOrders,
      orderCounts,
      totalRevenue,
      conversionRate,
      dailyBreakdown,
      bookings,
      orders,
      recentVisits,
    };
  }
}

function toPublicAdmin(admin: AdminAccountRecord): PublicAdminAccount {
  return {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    active: admin.active,
    createdAt: admin.createdAt,
    lastLoginAt: admin.lastLoginAt,
  };
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildDailyBreakdown(
  visits: VisitorRecord[],
  bookings: BookingRecord[],
  orders: OrderRecord[],
  nowDate: Date,
  days: number,
): DailyStat[] {
  const buckets = new Map<
    string,
    { visits: number; uniqueIds: Set<string>; bookings: number; orders: number }
  >();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(nowDate);
    d.setDate(nowDate.getDate() - offset);
    buckets.set(toLocalDateKey(d), {
      visits: 0,
      uniqueIds: new Set<string>(),
      bookings: 0,
      orders: 0,
    });
  }

  for (const visit of visits) {
    const key = toLocalDateKey(new Date(visit.timestamp));
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.visits += 1;
      bucket.uniqueIds.add(visit.visitorId);
    }
  }

  for (const booking of bookings) {
    const key = toLocalDateKey(new Date(booking.createdAt));
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.bookings += 1;
    }
  }

  for (const order of orders) {
    const key = toLocalDateKey(new Date(order.createdAt));
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.orders += 1;
    }
  }

  return Array.from(buckets.entries()).map(([date, data]) => ({
    date,
    visits: data.visits,
    uniqueVisitors: data.uniqueIds.size,
    bookings: data.bookings,
    orders: data.orders,
  }));
}
