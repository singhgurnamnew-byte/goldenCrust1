import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { validateCustomerPhone } from '../src/utils/phone';
import {
  AnalyticsStore,
  type BookingStatus,
  type OrderItemRecord,
  type OrderStatus,
  type OrderType,
  type SessionRole,
} from './store';

const ADMIN_COOKIE_NAME = 'gc_admin_session';
const SUPER_COOKIE_NAME = 'gc_super_admin_session';

const VALID_BOOKING_STATUSES = new Set<BookingStatus>([
  'pending',
  'confirmed',
  'cancelled',
]);
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'pending',
  'preparing',
  'completed',
  'cancelled',
]);
const VALID_ORDER_TYPES = new Set<OrderType>(['pickup', 'dine-in', 'delivery']);

export interface ApiOptions {
  store?: AnalyticsStore;
  adminPassword?: string;
  superAdminId?: string;
  superAdminPassword?: string;
}

export function createApiApp(options: ApiOptions = {}) {
  const store = options.store ?? new AnalyticsStore(undefined, options.adminPassword);
  const superAdminId =
    options.superAdminId ?? process.env.SUPER_ADMIN_ID ?? 'super';
  const superAdminPassword =
    options.superAdminPassword ?? process.env.SUPER_ADMIN_PASSWORD ?? '1234567';

  const app = express();
  app.use(express.json({ limit: '128kb' }));

  const extractCookie = (req: Request, cookieName: string): string | undefined => {
    const cookieHeader = req.headers.cookie;
    if (!cookieHeader) return undefined;
    for (const pair of cookieHeader.split(';')) {
      const [rawKey, ...rawVal] = pair.trim().split('=');
      if (rawKey === cookieName) {
        return decodeURIComponent(rawVal.join('='));
      }
    }
    return undefined;
  };

  const requireRole =
    (role: SessionRole) => (req: Request, res: Response, next: NextFunction) => {
      const cookieName =
        role === 'superadmin' ? SUPER_COOKIE_NAME : ADMIN_COOKIE_NAME;
      const token = extractCookie(req, cookieName);
      if (!store.isValidSession(token, role)) {
        res.status(401).json({ error: 'Unauthorized. Please log in.' });
        return;
      }
      next();
    };

  const requireAdminOrSuper = (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    const adminToken = extractCookie(req, ADMIN_COOKIE_NAME);
    const superToken = extractCookie(req, SUPER_COOKIE_NAME);
    if (
      store.isValidSession(adminToken, 'admin') ||
      store.isValidSession(superToken, 'superadmin')
    ) {
      next();
      return;
    }
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
  };

  // Public: live website configuration (settings + menu catalog)
  app.get('/api/site-config', (_req: Request, res: Response) => {
    res.json(store.getSiteConfig());
  });

  // Public: record a website visit
  app.post('/api/analytics/visit', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const visitorId =
      typeof body.visitorId === 'string' && body.visitorId.trim()
        ? body.visitorId
        : crypto.randomUUID();
    const visitPath = typeof body.path === 'string' ? body.path : '/';
    const referrer = typeof body.referrer === 'string' ? body.referrer : '';
    const userAgent =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    // Do not count admin / super-admin panel visits as customer site visits
    if (
      visitPath.startsWith('/1111') ||
      visitPath.startsWith('/super-admin') ||
      visitPath.startsWith('/admin')
    ) {
      res.json({ recorded: false });
      return;
    }

    const result = store.recordVisit({
      visitorId,
      path: visitPath,
      userAgent,
      referrer,
    });
    res.status(201).json(result);
  });

  // Public: submit a table booking (with strict phone validation)
  app.post('/api/bookings', (req: Request, res: Response) => {
    const siteConfig = store.getSiteConfig();
    if (!siteConfig.settings.websiteEnabled) {
      res.status(503).json({
        error: 'The website is currently offline. Please call us directly.',
      });
      return;
    }
    if (!siteConfig.settings.bookingEnabled) {
      res.status(403).json({
        error: 'Table bookings are currently paused. Please call us directly.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const date = typeof body.date === 'string' ? body.date.trim() : '';
    const time = typeof body.time === 'string' ? body.time.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const guestsNum = Number(body.guests);

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your name (2–80 characters).' });
      return;
    }

    const phoneCheck = validateCustomerPhone(rawPhone);
    if (!phoneCheck.valid) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }

    if (!Number.isInteger(guestsNum) || guestsNum < 1 || guestsNum > 20) {
      res.status(400).json({ error: 'Number of guests must be between 1 and 20.' });
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Please choose a valid booking date.' });
      return;
    }

    if (!/^\d{2}:\d{2}$/.test(time)) {
      res.status(400).json({ error: 'Please choose a valid booking time.' });
      return;
    }

    if (notes.length > 300) {
      res.status(400).json({ error: 'Notes must be under 300 characters.' });
      return;
    }

    const booking = store.createBooking({
      name,
      phone: phoneCheck.normalized,
      guests: guestsNum,
      date,
      time,
      notes,
    });

    res.status(201).json({ booking });
  });

  // Public: submit a customer food order (with strict phone validation)
  app.post('/api/orders', (req: Request, res: Response) => {
    const siteConfig = store.getSiteConfig();
    if (!siteConfig.settings.websiteEnabled) {
      res.status(503).json({
        error: 'The website is currently offline. Please call us directly.',
      });
      return;
    }
    if (!siteConfig.settings.orderingEnabled) {
      res.status(403).json({
        error: 'Online ordering is currently paused. Please call us directly.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const visitorId =
      typeof body.visitorId === 'string' ? body.visitorId.trim() : undefined;
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const orderType = body.orderType as OrderType;
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (customerName.length < 2 || customerName.length > 80) {
      res.status(400).json({ error: 'Please enter your name (2–80 characters).' });
      return;
    }

    const phoneCheck = validateCustomerPhone(rawPhone);
    if (!phoneCheck.valid) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }

    if (!VALID_ORDER_TYPES.has(orderType)) {
      res.status(400).json({ error: 'Please select Pickup, Dine-in, or Delivery.' });
      return;
    }

    if (orderType === 'delivery' && address.length < 5) {
      res.status(400).json({ error: 'Please enter a delivery address.' });
      return;
    }

    if (notes.length > 300) {
      res.status(400).json({ error: 'Notes must be under 300 characters.' });
      return;
    }

    const validItems: OrderItemRecord[] = [];
    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as Record<string, unknown>;
      const itemId = typeof candidate.itemId === 'string' ? candidate.itemId.trim() : '';
      const name = typeof candidate.name === 'string' ? candidate.name.trim() : '';
      const quantity = Number(candidate.quantity);
      const rawUnitPrice = Number(candidate.unitPrice ?? 0);
      const unitPrice =
        Number.isFinite(rawUnitPrice) && rawUnitPrice >= 0
          ? Math.round(rawUnitPrice)
          : 0;
      if (
        itemId &&
        name &&
        Number.isInteger(quantity) &&
        quantity >= 1 &&
        quantity <= 50
      ) {
        validItems.push({ itemId, name, quantity, unitPrice });
      }
    }

    if (validItems.length === 0) {
      res.status(400).json({ error: 'Please select at least one dish to order.' });
      return;
    }

    const order = store.createOrder({
      visitorId,
      customerName,
      phone: phoneCheck.normalized,
      orderType,
      address,
      notes,
      items: validItems,
    });

    res.status(201).json({ order });
  });

  // Public: fetch customer's own orders
  app.get('/api/orders', (req: Request, res: Response) => {
    const visitorId =
      typeof req.query.visitorId === 'string' ? req.query.visitorId : undefined;
    const orderIdsRaw =
      typeof req.query.orderIds === 'string' ? req.query.orderIds : '';
    const lookup = typeof req.query.lookup === 'string' ? req.query.lookup : undefined;
    const orderIds = orderIdsRaw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    const orders = store.getCustomerOrders({ visitorId, orderIds, lookup });
    res.json({ orders });
  });

  // Public: SSE stream for customer order updates
  app.get('/api/orders/stream', (req: Request, res: Response) => {
    const visitorId =
      typeof req.query.visitorId === 'string' ? req.query.visitorId.trim() : '';
    const orderIdsRaw =
      typeof req.query.orderIds === 'string' ? req.query.orderIds : '';
    const lookup = typeof req.query.lookup === 'string' ? req.query.lookup.trim() : '';
    const orderIdSet = new Set(
      orderIdsRaw
        .split(',')
        .map((id) => id.trim().toUpperCase())
        .filter(Boolean),
    );
    const lookupUpper = lookup.toUpperCase();
    const lookupDigits = lookup.replace(/\D/g, '');

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    writeEvent({ type: 'connected' });

    const unsubscribe = store.onOrderChange((event) => {
      const order = event.order;
      const matchesVisitor = Boolean(visitorId && order?.visitorId === visitorId);
      const matchesTrackedId = orderIdSet.has(event.orderId.toUpperCase());
      const matchesLookupId = Boolean(
        lookupUpper && event.orderId.toUpperCase() === lookupUpper,
      );
      const matchesLookupPhone = Boolean(
        lookupDigits.length >= 7 &&
          order &&
          (order.phone.replace(/\D/g, '') === lookupDigits ||
            order.phone.replace(/\D/g, '').endsWith(lookupDigits)),
      );

      if (matchesVisitor || matchesTrackedId || matchesLookupId || matchesLookupPhone) {
        if (event.type === 'created' && order) {
          orderIdSet.add(order.id.toUpperCase());
        }
        writeEvent(event);
      }
    });

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  });

  // --- Admin Panel (/1111) Auth & Operations ---
  app.get('/api/admin/session', (req: Request, res: Response) => {
    const token = extractCookie(req, ADMIN_COOKIE_NAME);
    const session = store.getValidSession(token, 'admin');
    res.json({
      authenticated: session !== null,
      adminName: session?.adminName ?? null,
    });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username : undefined;
    const password = typeof body.password === 'string' ? body.password : '';

    const matchedAdmin = store.authenticateAdmin(password, username);
    if (!matchedAdmin) {
      res.status(401).json({ error: 'Invalid admin credentials or account disabled.' });
      return;
    }

    const token = store.createSession('admin', {
      adminId: matchedAdmin.id,
      adminName: matchedAdmin.name,
    });
    res.setHeader(
      'Set-Cookie',
      `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`,
    );
    res.json({ authenticated: true, adminName: matchedAdmin.name });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractCookie(req, ADMIN_COOKIE_NAME);
    store.revokeSession(token);
    res.setHeader(
      'Set-Cookie',
      `${ADMIN_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.json({ authenticated: false });
  });

  app.get('/api/admin/stats', requireAdminOrSuper, (_req: Request, res: Response) => {
    res.json(store.getStats());
  });

  app.get('/api/admin/stream', requireAdminOrSuper, (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

    const unsubscribe = store.onOrderChange((event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  });

  app.patch(
    '/api/admin/bookings/:id',
    requireAdminOrSuper,
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const body = (req.body ?? {}) as Record<string, unknown>;
      const status = body.status as BookingStatus;

      if (!VALID_BOOKING_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid booking status.' });
        return;
      }

      const updated = store.updateBookingStatus(id, status);
      if (!updated) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }
      res.json({ booking: updated });
    },
  );

  app.delete(
    '/api/admin/bookings/:id',
    requireAdminOrSuper,
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const deleted = store.deleteBooking(id);
      if (!deleted) {
        res.status(404).json({ error: 'Booking not found.' });
        return;
      }
      res.json({ deleted: true });
    },
  );

  app.patch(
    '/api/admin/orders/:id',
    requireAdminOrSuper,
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const body = (req.body ?? {}) as Record<string, unknown>;
      const status = body.status as OrderStatus;

      if (!VALID_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      const updated = store.updateOrderStatus(id, status);
      if (!updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order: updated });
    },
  );

  app.delete(
    '/api/admin/orders/:id',
    requireAdminOrSuper,
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const deleted = store.deleteOrder(id);
      if (!deleted) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ deleted: true });
    },
  );

  // --- Super Admin Panel (/super-admin) Auth & Full Website Control ---
  app.get('/api/super-admin/session', (req: Request, res: Response) => {
    const token = extractCookie(req, SUPER_COOKIE_NAME);
    res.json({ authenticated: store.isValidSession(token, 'superadmin') });
  });

  app.post('/api/super-admin/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (
      !constantTimeEquals(id, superAdminId) ||
      !constantTimeEquals(password, superAdminPassword)
    ) {
      res.status(401).json({ error: 'Invalid Super Admin ID or password.' });
      return;
    }

    const token = store.createSession('superadmin', { adminName: 'Super Admin' });
    res.setHeader(
      'Set-Cookie',
      `${SUPER_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`,
    );
    res.json({ authenticated: true });
  });

  app.post('/api/super-admin/logout', (req: Request, res: Response) => {
    const token = extractCookie(req, SUPER_COOKIE_NAME);
    store.revokeSession(token);
    res.setHeader(
      'Set-Cookie',
      `${SUPER_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.json({ authenticated: false });
  });

  app.get(
    '/api/super-admin/dashboard',
    requireRole('superadmin'),
    (_req: Request, res: Response) => {
      res.json({
        stats: store.getStats(),
        admins: store.listAdmins(),
        siteConfig: store.getSiteConfig(),
      });
    },
  );

  app.post(
    '/api/super-admin/admins',
    requireRole('superadmin'),
    (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (name.length < 2 || name.length > 60) {
        res.status(400).json({ error: 'Admin name must be 2–60 characters.' });
        return;
      }
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
        res.status(400).json({
          error: 'Username must be 3–30 characters (letters, numbers, ., _, -).',
        });
        return;
      }
      if (password.length < 4 || password.length > 64) {
        res.status(400).json({ error: 'Password must be at least 4 characters.' });
        return;
      }

      try {
        const admin = store.createAdmin({ name, username, password });
        res.status(201).json({ admin });
      } catch (err) {
        res.status(409).json({
          error: err instanceof Error ? err.message : 'Unable to create admin.',
        });
      }
    },
  );

  app.patch(
    '/api/super-admin/admins/:id',
    requireRole('superadmin'),
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const body = (req.body ?? {}) as Record<string, unknown>;
      const patch: {
        name?: string;
        username?: string;
        password?: string;
        active?: boolean;
      } = {};

      if (typeof body.name === 'string') patch.name = body.name;
      if (typeof body.username === 'string') {
        if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(body.username.trim())) {
          res.status(400).json({ error: 'Invalid admin username format.' });
          return;
        }
        patch.username = body.username;
      }
      if (typeof body.password === 'string' && body.password.length > 0) {
        if (body.password.length < 4) {
          res.status(400).json({ error: 'Password must be at least 4 characters.' });
          return;
        }
        patch.password = body.password;
      }
      if (typeof body.active === 'boolean') patch.active = body.active;

      try {
        const admin = store.updateAdmin(id, patch);
        if (!admin) {
          res.status(404).json({ error: 'Admin account not found.' });
          return;
        }
        res.json({ admin });
      } catch (err) {
        res.status(409).json({
          error: err instanceof Error ? err.message : 'Unable to update admin.',
        });
      }
    },
  );

  app.delete(
    '/api/super-admin/admins/:id',
    requireRole('superadmin'),
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const deleted = store.deleteAdmin(id);
      if (!deleted) {
        res.status(404).json({ error: 'Admin account not found.' });
        return;
      }
      res.json({ deleted: true });
    },
  );

  app.put(
    '/api/super-admin/settings',
    requireRole('superadmin'),
    (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = {};
      const stringFields = [
        'name',
        'type',
        'shortLocation',
        'address',
        'phoneDisplay',
        'priceRange',
      ] as const;
      for (const field of stringFields) {
        if (typeof body[field] === 'string' && body[field].trim()) {
          patch[field] = body[field].trim();
        }
      }
      const nullableStringFields = [
        'openingHours',
        'aboutIntroduction',
        'orderOnlineUrl',
        'officialMenuUrl',
        'verifiedMapUrl',
        'googleReviewsUrl',
        'maintenanceMessage',
        'announcementBanner',
      ] as const;
      for (const field of nullableStringFields) {
        if (body[field] === null) {
          patch[field] = null;
        } else if (typeof body[field] === 'string') {
          patch[field] = body[field].trim() || null;
        }
      }
      const booleanFields = [
        'websiteEnabled',
        'orderingEnabled',
        'bookingEnabled',
        'reviewsEnabled',
        'showPrices',
      ] as const;
      for (const field of booleanFields) {
        if (typeof body[field] === 'boolean') {
          patch[field] = body[field];
        }
      }

      const siteConfig = store.updateSiteSettings(patch);
      res.json({ siteConfig });
    },
  );

  app.post(
    '/api/super-admin/menu',
    requireRole('superadmin'),
    (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const rawId = typeof body.id === 'string' ? body.id.trim() : '';
      const price =
        typeof body.price === 'string' && body.price.trim()
          ? body.price.trim()
          : null;
      const description =
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim()
          : null;
      const featured = Boolean(body.featured);
      const available = body.available !== false;
      const illustrativeImageUrl =
        typeof body.illustrativeImageUrl === 'string' &&
        body.illustrativeImageUrl.trim()
          ? body.illustrativeImageUrl.trim()
          : null;
      const illustrativeImageAlt =
        typeof body.illustrativeImageAlt === 'string' &&
        body.illustrativeImageAlt.trim()
          ? body.illustrativeImageAlt.trim()
          : null;

      if (name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Dish name must be 2–80 characters.' });
        return;
      }

      const id =
        rawId ||
        `${name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')}-${crypto.randomBytes(2).toString('hex')}`;

      const siteConfig = store.upsertMenuItem({
        id,
        name,
        price,
        description,
        featured,
        available,
        illustrativeImageUrl,
        illustrativeImageAlt,
      });

      res.status(201).json({ siteConfig });
    },
  );

  app.delete(
    '/api/super-admin/menu/:id',
    requireRole('superadmin'),
    (req: Request, res: Response) => {
      const id = String(req.params.id ?? '');
      const siteConfig = store.deleteMenuItem(id);
      if (!siteConfig) {
        res.status(404).json({ error: 'Menu item not found.' });
        return;
      }
      res.json({ siteConfig });
    },
  );

  app.post(
    '/api/super-admin/analytics/clear-visits',
    requireRole('superadmin'),
    (_req: Request, res: Response) => {
      store.clearVisits();
      res.json({ cleared: true });
    },
  );

  app.post(
    '/api/super-admin/analytics/clear-bookings',
    requireRole('superadmin'),
    (_req: Request, res: Response) => {
      store.clearBookings();
      res.json({ cleared: true });
    },
  );

  app.post(
    '/api/super-admin/analytics/clear-orders',
    requireRole('superadmin'),
    (_req: Request, res: Response) => {
      store.clearOrders();
      res.json({ cleared: true });
    },
  );

  return app;
}

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
